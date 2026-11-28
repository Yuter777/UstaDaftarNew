-- O‘zbek krill tili (2026-11-28): profiles.lang = 'uz' | 'uz-Cyrl' | 'ru'.
-- Ilova tanlangan tilni profilga yozadi; bot va eslatmalar shu tilda yuboriladi,
-- shuning uchun eslatma nomzodlari egasining tilini ham qaytaradi.

alter table public.profiles drop constraint if exists profiles_lang_check;
alter table public.profiles
  add constraint profiles_lang_check check (lang in ('uz', 'uz-Cyrl', 'ru'));

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiles (id, telegram_id, telegram_username, full_name, lang)
  values (
    new.id,
    nullif(meta ->> 'telegram_id', '')::bigint,
    nullif(meta ->> 'telegram_username', ''),
    coalesce(nullif(meta ->> 'full_name', ''), nullif(meta ->> 'name', '')),
    case when meta ->> 'lang' in ('uz-Cyrl', 'ru') then meta ->> 'lang' else 'uz' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Qaytariladigan ustunlar o‘zgaradi — `create or replace` yetmaydi, qayta yaratamiz.
drop function if exists public.reminder_targets_attendance(date);
drop function if exists public.reminder_targets_promise(date);

create function public.reminder_targets_attendance(p_date date)
returns table (user_id uuid, telegram_id bigint, team_id uuid, site_id uuid, site_name text, lang text)
language sql
stable
security definer
set search_path = ''
as $$
  select m.user_id, p.telegram_id, s.team_id, s.id, s.name, p.lang
  from public.sites s
  join public.team_members m on m.team_id = s.team_id and m.role = 'owner'
  join public.profiles p on p.id = m.user_id and p.telegram_id is not null and p.notify_attendance
  where s.status = 'active'
    and s.start_date <= p_date
    and exists (select 1 from public.site_workers w where w.site_id = s.id and not w.is_helper)
    and not exists (select 1 from public.attendance a where a.site_id = s.id and a.date = p_date)
  order by m.user_id, s.start_date, s.id;
$$;

create function public.reminder_targets_promise(p_date date)
returns table (
  user_id uuid, telegram_id bigint, team_id uuid, site_id uuid, site_name text, debt numeric, lang text
)
language sql
stable
security definer
set search_path = ''
as $$
  select m.user_id, p.telegram_id, s.team_id, s.id, s.name,
    case when s.total_amount is null then null
         else round(s.total_amount * coalesce(s.total_rate_to_uzs, 1))
              - coalesce((select sum(x.amount_uzs) from public.payments x
                          where x.site_id = s.id and x.direction = 'in'), 0)
    end as debt,
    p.lang
  from public.sites s
  join public.team_members m on m.team_id = s.team_id and m.role = 'owner'
  join public.profiles p on p.id = m.user_id and p.telegram_id is not null and p.notify_promise
  where s.client_promise_date = p_date
  order by m.user_id, s.id;
$$;

revoke execute on function public.reminder_targets_attendance(date) from public, anon, authenticated;
revoke execute on function public.reminder_targets_promise(date) from public, anon, authenticated;
grant execute on function public.reminder_targets_attendance(date) to service_role;
grant execute on function public.reminder_targets_promise(date) to service_role;
