-- Eslatma nomzodlari: davomat belgilanmagan obyektlar va mijoz va’dasi (qarz bilan), egasining tili.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

insert into auth.users (id, email, raw_user_meta_data) values
  ('33333333-3333-3333-3333-333333333333', 'tg3@users.ustadaftar.uz', '{"telegram_id": 3003}');
create temporary table t3 on commit drop as
select id as team_id from public.teams where owner_id = '33333333-3333-3333-3333-333333333333';

insert into public.workers (id, team_id, name) select 'c0000000-0000-0000-0000-000000000001', team_id, 'Usta' from t3;
insert into public.sites (id, team_id, name, start_date, total_amount, total_currency, total_rate_to_uzs, client_promise_date)
select 'c0000000-0000-0000-0000-000000000002', team_id, 'Yunusobod', current_date - 3, 10000000, 'UZS', 1, current_date from t3;
insert into public.site_workers (site_id, worker_id, pay_type, rate)
values ('c0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', 'daily', 200000);
insert into public.payments (team_id, site_id, direction, amount)
select team_id, 'c0000000-0000-0000-0000-000000000002', 'in', 1000000 from t3;

select is(
  (select count(*)::int from public.reminder_targets_attendance(current_date)), 1,
  'davomat belgilanmagan obyekt nomzod'
);
select is(
  (select debt from public.reminder_targets_promise(current_date)), 9000000::numeric,
  'va’da: qarz = 10 mln − 1 mln'
);

select is(
  (select lang from public.reminder_targets_attendance(current_date)), 'uz',
  'nomzod egasining tili (standart: uz)'
);
update public.profiles set lang = 'uz-Cyrl' where id = '33333333-3333-3333-3333-333333333333';
select is(
  (select lang from public.reminder_targets_promise(current_date)), 'uz-Cyrl',
  'va’da nomzodi krill tilida'
);
select throws_ok(
  $$ update public.profiles set lang = 'en' where id = '33333333-3333-3333-3333-333333333333' $$,
  '23514', null, 'noma’lum til saqlanmaydi'
);

insert into public.attendance (site_id, worker_id, date, status)
values ('c0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', current_date, 'full');
select is(
  (select count(*)::int from public.reminder_targets_attendance(current_date)), 0,
  'davomat belgilangach nomzod yo‘q'
);
select is(
  (select count(*)::int from public.reminder_targets_attendance(current_date - 1)), 1,
  'kechagi kun hali belgilanmagan'
);

update public.profiles set notify_promise = false where id = '33333333-3333-3333-3333-333333333333';
select is(
  (select count(*)::int from public.reminder_targets_promise(current_date)), 0,
  'eslatma o‘chirilsa nomzod yo‘q'
);

select is(
  (select count(*)::int from cron.job where jobname in ('reminders-attendance', 'reminders-promise')), 2,
  'pg_cron: 2 ta vazifa'
);

set local role authenticated;
select throws_ok(
  $$ select * from public.reminder_targets_attendance(current_date) $$,
  '42501', null, 'oddiy foydalanuvchi nomzodlar ro‘yxatini ko‘ra olmaydi'
);
reset role;

select * from finish();
rollback;
