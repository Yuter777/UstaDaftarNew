-- Usta Daftar — Row Level Security.
-- Qoida: foydalanuvchi faqat o‘zi a’zo bo‘lgan brigada ma’lumotini ko‘radi va o‘zgartiradi.
-- Anonim (anon) foydalanuvchi hech narsani ko‘rmaydi (fx_rates bundan mustasno).
-- Ommaviy link sahifasi faqat `public-report` edge function (service role) orqali.

-- ---------------------------------------------------------------------------
-- Yordamchi funksiyalar (security definer — RLS ichida rekursiyasiz ishlashi uchun)
-- ---------------------------------------------------------------------------
create or replace function public.is_team_member(p_team_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.team_members m
    where m.team_id = p_team_id and m.user_id = (select auth.uid())
  );
$$;

create or replace function public.site_team(p_site_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select s.team_id from public.sites s where s.id = p_site_id;
$$;

create or replace function public.worker_team(p_worker_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select w.team_id from public.workers w where w.id = p_worker_id;
$$;

revoke execute on function public.is_team_member(uuid) from public, anon;
revoke execute on function public.site_team(uuid) from public, anon;
revoke execute on function public.worker_team(uuid) from public, anon;
grant execute on function public.is_team_member(uuid) to authenticated, service_role;
grant execute on function public.site_team(uuid) to authenticated, service_role;
grant execute on function public.worker_team(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- RLS yoqish
-- ---------------------------------------------------------------------------
alter table public.profiles     enable row level security;
alter table public.teams        enable row level security;
alter table public.team_members enable row level security;
alter table public.workers      enable row level security;
alter table public.sites        enable row level security;
alter table public.site_workers enable row level security;
alter table public.attendance   enable row level security;
alter table public.payments     enable row level security;
alter table public.share_links  enable row level security;
alter table public.fx_rates     enable row level security;

-- Anonim foydalanuvchiga jadvallar umuman berilmaydi (RLS ustidan qo‘shimcha himoya)
revoke all on public.profiles, public.teams, public.team_members, public.workers, public.sites,
  public.site_workers, public.attendance, public.payments, public.share_links, public.sites_view
  from anon;
revoke insert, update, delete, truncate on public.fx_rates from anon, authenticated;

-- ---------------------------------------------------------------------------
-- profiles: faqat o‘zingiznikini ko‘rish/o‘zgartirish. Yaratish — trigger orqali.
-- ---------------------------------------------------------------------------
create policy profiles_select_own on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy profiles_update_own on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
-- telegram_id ni foydalanuvchi o‘zi o‘zgartira olmasin (faqat auth-telegram / service role).
-- Ustun cheklovi ishlashi uchun avval jadval darajasidagi UPDATE olinadi.
revoke insert, update, delete on public.profiles from authenticated;
grant update (full_name, phone, lang, notify_attendance, notify_promise) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- teams / team_members
-- ---------------------------------------------------------------------------
create policy teams_select on public.teams
  for select to authenticated using (public.is_team_member(id));
create policy teams_update on public.teams
  for update to authenticated using (public.is_team_member(id)) with check (public.is_team_member(id));
revoke insert, update, delete on public.teams from authenticated;
grant update (name) on public.teams to authenticated;
revoke insert, update, delete on public.team_members from authenticated;

create policy team_members_select on public.team_members
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_team_member(team_id));
-- a’zo qo‘shish/o‘chirish hozircha faqat service role (keyin "yordamchi daftarchi" uchun)

-- ---------------------------------------------------------------------------
-- workers / sites — team_id bo‘yicha
-- ---------------------------------------------------------------------------
create policy workers_all on public.workers
  for all to authenticated
  using (public.is_team_member(team_id))
  with check (public.is_team_member(team_id));

create policy sites_all on public.sites
  for all to authenticated
  using (public.is_team_member(team_id))
  with check (public.is_team_member(team_id));

-- ---------------------------------------------------------------------------
-- site_workers / attendance — site_id orqali; odam ham shu brigadaniki bo‘lishi shart
-- ---------------------------------------------------------------------------
create policy site_workers_all on public.site_workers
  for all to authenticated
  using (public.is_team_member(public.site_team(site_id)))
  with check (
    public.is_team_member(public.site_team(site_id))
    and public.worker_team(worker_id) = public.site_team(site_id)
  );

create policy attendance_all on public.attendance
  for all to authenticated
  using (public.is_team_member(public.site_team(site_id)))
  with check (
    public.is_team_member(public.site_team(site_id))
    and public.worker_team(worker_id) = public.site_team(site_id)
  );

-- ---------------------------------------------------------------------------
-- payments — team_id; obyekt va odam ham shu brigadaniki
-- ---------------------------------------------------------------------------
create policy payments_all on public.payments
  for all to authenticated
  using (public.is_team_member(team_id))
  with check (
    public.is_team_member(team_id)
    and public.site_team(site_id) = team_id
    and (worker_id is null or public.worker_team(worker_id) = team_id)
  );

-- ---------------------------------------------------------------------------
-- share_links — faqat brigada a’zosi (anon emas)
-- ---------------------------------------------------------------------------
create policy share_links_all on public.share_links
  for all to authenticated
  using (public.is_team_member(team_id))
  with check (
    public.is_team_member(team_id)
    and public.worker_team(worker_id) = team_id
    and (site_id is null or public.site_team(site_id) = team_id)
  );

-- ---------------------------------------------------------------------------
-- fx_rates — hamma o‘qiydi, faqat service role yozadi (policy yo‘q = yozish yopiq)
-- ---------------------------------------------------------------------------
create policy fx_rates_read on public.fx_rates
  for select to anon, authenticated using (true);
