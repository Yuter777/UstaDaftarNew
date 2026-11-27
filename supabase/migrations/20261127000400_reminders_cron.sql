-- Eslatmalar: log (kuniga bir marta), nomzodlarni tanlash, pg_cron jadvali.
--
-- pg_cron edge function’ni pg_net orqali chaqiradi. URL va maxfiy kalit Vault’da saqlanadi
-- (migratsiyada kalit yo‘q). Bir marta SQL Editor’da bajaring:
--   select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');
--   select vault.create_secret('<CRON_SECRET bilan bir xil>', 'cron_secret');

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

create table public.reminder_log (
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind    text not null check (kind in ('attendance', 'promise')),
  date    date not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, kind, date)
);
alter table public.reminder_log enable row level security;
revoke all on public.reminder_log from anon, authenticated;

-- Bugun davomati belgilanmagan faol obyektlar (asosiy odami bor) × eslatmani yoqqan egalar
create or replace function public.reminder_targets_attendance(p_date date)
returns table (user_id uuid, telegram_id bigint, team_id uuid, site_id uuid, site_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select m.user_id, p.telegram_id, s.team_id, s.id, s.name
  from public.sites s
  join public.team_members m on m.team_id = s.team_id and m.role = 'owner'
  join public.profiles p on p.id = m.user_id and p.telegram_id is not null and p.notify_attendance
  where s.status = 'active'
    and s.start_date <= p_date
    and exists (select 1 from public.site_workers w where w.site_id = s.id and not w.is_helper)
    and not exists (select 1 from public.attendance a where a.site_id = s.id and a.date = p_date)
  order by m.user_id, s.start_date, s.id;
$$;

-- Mijoz bugun pul berishga va’da qilgan obyektlar (qarz bilan) × eslatmani yoqqan egalar
create or replace function public.reminder_targets_promise(p_date date)
returns table (user_id uuid, telegram_id bigint, team_id uuid, site_id uuid, site_name text, debt numeric)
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
    end as debt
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

-- pg_cron → edge function
create or replace function public.invoke_reminders(p_kind text)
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
    body := jsonb_build_object('kind', p_kind),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', v_secret),
    timeout_milliseconds := 30000
  );
end;
$$;
revoke execute on function public.invoke_reminders(text) from public, anon, authenticated;

-- 18:00 Toshkent = 13:00 UTC; 09:00 Toshkent = 04:00 UTC
select cron.schedule('reminders-attendance', '0 13 * * *', $$select public.invoke_reminders('attendance')$$);
select cron.schedule('reminders-promise', '0 4 * * *', $$select public.invoke_reminders('promise')$$);
