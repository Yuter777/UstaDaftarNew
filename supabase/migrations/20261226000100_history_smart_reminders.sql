-- 2026-12-26: davomat tarixi + aqlli kunlik eslatma.
--
-- 1) attendance_changes — o‘tgan kundagi belgi o‘zgartirilganda ilova yozadi
--    (usta bilmay bosib yuborsa, «Tarix»dan ko‘rib tuzatadi). Tarixni o‘zgartirib/o‘chirib bo‘lmaydi;
--    obyekt yoki odam o‘chirilsa — uning tarixi ham cascade bilan o‘chadi.
--
-- 2) Davomat eslatmasi endi aqlli:
--    * faqat haqiqatan ishlayotgan obyektlar: faol, odami bor, bugun belgilanmagan va
--      oxirgi 14 kunda belgilangan (yoki 14 kun ichida ochilgan). Tashlab ketilgan obyekt
--      uchun har kuni eslatilmaydi;
--    * 18:00 — bugun ilovani umuman ochmaganlarga;
--    * 22:00 — ilovani ochgan, lekin davomatni hali belgilamaganlarga;
--    * kuniga ko‘pi bilan bitta eslatma (reminder_log).

-- ---------------------------------------------------------------------------
-- 1) Davomat tarixi
-- ---------------------------------------------------------------------------
create table if not exists public.attendance_changes (
  id         uuid primary key default gen_random_uuid(),
  team_id    uuid not null references public.teams (id) on delete cascade,
  site_id    uuid not null references public.sites (id) on delete cascade,
  worker_id  uuid not null references public.workers (id) on delete cascade,
  date       date not null,
  old_status text check (old_status in ('full', 'half', 'absent')),
  new_status text check (new_status in ('full', 'half', 'absent')),
  changed_at timestamptz not null default now(),
  changed_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists attendance_changes_site_idx
  on public.attendance_changes (site_id, changed_at desc);
create index if not exists attendance_changes_worker_idx
  on public.attendance_changes (worker_id);

alter table public.attendance_changes enable row level security;
revoke all on public.attendance_changes from anon;
-- Tarix faqat qo‘shiladi
revoke update, delete, truncate on public.attendance_changes from authenticated;

drop policy if exists attendance_changes_select on public.attendance_changes;
create policy attendance_changes_select on public.attendance_changes
  for select to authenticated
  using (public.is_team_member(team_id));

drop policy if exists attendance_changes_insert on public.attendance_changes;
create policy attendance_changes_insert on public.attendance_changes
  for insert to authenticated
  with check (
    public.is_team_member(team_id)
    and public.site_team(site_id) = team_id
    and public.worker_team(worker_id) = team_id
  );

-- ---------------------------------------------------------------------------
-- 2) Aqlli davomat eslatmasi
-- ---------------------------------------------------------------------------
-- Qaytariladigan ustunlar o‘zgaradi (opened_today) — qayta yaratamiz.
drop function if exists public.reminder_targets_attendance(date);

create function public.reminder_targets_attendance(p_date date)
returns table (
  user_id uuid,
  telegram_id bigint,
  team_id uuid,
  site_id uuid,
  site_name text,
  lang text,
  opened_today boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select m.user_id, p.telegram_id, s.team_id, s.id, s.name, p.lang,
    exists (
      select 1 from public.app_visits v where v.user_id = m.user_id and v.day = p_date
    ) as opened_today
  from public.sites s
  join public.team_members m on m.team_id = s.team_id and m.role = 'owner'
  join public.profiles p on p.id = m.user_id and p.telegram_id is not null and p.notify_attendance
  where s.status = 'active'
    and s.start_date <= p_date
    and exists (select 1 from public.site_workers w where w.site_id = s.id)
    and not exists (select 1 from public.attendance a where a.site_id = s.id and a.date = p_date)
    -- tashlab ketilgan obyekt emas: yaqinda ochilgan yoki oxirgi 14 kunda belgilangan
    and (
      s.start_date > p_date - 14
      or exists (
        select 1 from public.attendance a
        where a.site_id = s.id and a.date > p_date - 14 and a.date < p_date
      )
    )
  order by m.user_id, s.start_date, s.id;
$$;

revoke execute on function public.reminder_targets_attendance(date) from public, anon, authenticated;
grant execute on function public.reminder_targets_attendance(date) to service_role;

-- pg_cron → edge function: endi bosqich (stage) ham yuboriladi.
-- Eski bitta argumentli funksiya o‘chiriladi, aks holda chaqiruv ikki xil tushunilib qoladi.
drop function if exists public.invoke_reminders(text);

create or replace function public.invoke_reminders(p_kind text, p_stage text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url    text;
  v_secret text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'project_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'cron_secret';
  if v_url is null or v_secret is null then
    raise warning 'reminders: vault project_url / cron_secret sozlanmagan';
    return;
  end if;
  perform net.http_post(
    url := rtrim(v_url, '/') || '/functions/v1/reminders',
    body := jsonb_strip_nulls(jsonb_build_object('kind', p_kind, 'stage', p_stage)),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', v_secret),
    timeout_milliseconds := 30000
  );
end;
$$;
revoke execute on function public.invoke_reminders(text, text) from public, anon, authenticated;

-- 18:00 Toshkent (13:00 UTC) — ilovani ochmaganlar; 22:00 Toshkent (17:00 UTC) — ochgan, lekin belgilamaganlar
select cron.schedule(
  'reminders-attendance',
  '0 13 * * *',
  $$select public.invoke_reminders('attendance', 'evening')$$
);
select cron.schedule(
  'reminders-attendance-late',
  '0 17 * * *',
  $$select public.invoke_reminders('attendance', 'late')$$
);
