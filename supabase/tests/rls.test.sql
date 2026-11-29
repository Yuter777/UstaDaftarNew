-- RLS testlari: begona brigada ma’lumotini ko‘rish/o‘zgartirish mumkin emasligini tekshiradi.
-- Ishga tushirish: `supabase test db` (lokal stack yoqilgan bo‘lishi kerak).
begin;
create extension if not exists pgtap with schema extensions;
select plan(26);

-- ---------- tayyorgarlik (superuser sifatida) ----------
insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'tg1@users.ustadaftar.uz', '{"telegram_id": 1001, "full_name": "Aziz"}'),
  ('22222222-2222-2222-2222-222222222222', 'tg2@users.ustadaftar.uz', '{"telegram_id": 1002, "full_name": "Bobur"}');

-- Trigger: profil + brigada + owner a’zolik avtomatik yaratildi
select is((select count(*)::int from public.profiles), 2, 'trigger: 2 ta profil yaratildi');
select is((select count(*)::int from public.teams), 2, 'trigger: 2 ta brigada yaratildi');
select is(
  (select telegram_id from public.profiles where id = '11111111-1111-1111-1111-111111111111'),
  1001::bigint, 'trigger: telegram_id metadata’dan olindi'
);
select is(
  (select role from public.team_members where user_id = '11111111-1111-1111-1111-111111111111'),
  'owner', 'trigger: owner a’zolik'
);

create temporary table ids on commit drop as
select
  (select id from public.teams where owner_id = '11111111-1111-1111-1111-111111111111') as team_a,
  (select id from public.teams where owner_id = '22222222-2222-2222-2222-222222222222') as team_b;
grant select on ids to authenticated, anon;

-- B brigadasi ma’lumotlari
insert into public.workers (id, team_id, name)
select 'b0000000-0000-0000-0000-000000000001', team_b, 'Begona usta' from ids;
insert into public.sites (id, team_id, name, start_date)
select 'b0000000-0000-0000-0000-000000000002', team_b, 'Begona obyekt', current_date from ids;
insert into public.site_workers (site_id, worker_id, pay_type, rate)
values ('b0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000001', 'daily', 200000);
insert into public.attendance (site_id, worker_id, date, status)
values ('b0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000001', current_date, 'full');
insert into public.payments (team_id, site_id, worker_id, direction, amount)
select team_b, 'b0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000001', 'out', 100000 from ids;
insert into public.share_links (team_id, worker_id)
select team_b, 'b0000000-0000-0000-0000-000000000001' from ids;
insert into public.fx_rates (date, ccy, rate) values (current_date, 'USD', 11980);

select ok(
  (select char_length(token) = 22 from public.share_links limit 1),
  'share token 22 belgili'
);

-- ---------- A foydalanuvchi sifatida ----------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

select is((select count(*)::int from public.teams), 1, 'A faqat o‘z brigadasini ko‘radi');
select is((select count(*)::int from public.profiles), 1, 'A faqat o‘z profilini ko‘radi');
select is((select count(*)::int from public.workers), 0, 'A begona odamlarni ko‘rmaydi');
select is((select count(*)::int from public.sites), 0, 'A begona obyektlarni ko‘rmaydi');
select is((select count(*)::int from public.site_workers), 0, 'A begona site_workers ko‘rmaydi');
select is((select count(*)::int from public.attendance), 0, 'A begona davomatni ko‘rmaydi');
select is((select count(*)::int from public.payments), 0, 'A begona to‘lovlarni ko‘rmaydi');
select is((select count(*)::int from public.share_links), 0, 'A begona linklarni ko‘rmaydi');
select is((select count(*)::int from public.fx_rates), 1, 'fx_rates hammaga ochiq');

-- O‘z brigadasiga yozish mumkin
insert into public.workers (id, team_id, name)
select 'a0000000-0000-0000-0000-000000000001', team_a, 'Ahmad' from ids;
insert into public.sites (id, team_id, name, start_date)
select 'a0000000-0000-0000-0000-000000000002', team_a, 'Yunusobod', current_date from ids;
select is((select count(*)::int from public.workers), 1, 'A o‘z brigadasiga odam qo‘sha oladi');

-- Begona brigadaga yozib bo‘lmaydi
select throws_ok(
  $$ insert into public.workers (team_id, name) select team_b, 'X' from ids $$,
  '42501', null, 'A begona brigadaga odam qo‘sha olmaydi'
);
-- Begona odamni o‘z obyektiga biriktirib bo‘lmaydi
select throws_ok(
  $$ insert into public.site_workers (site_id, worker_id, pay_type)
     values ('a0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000001', 'daily') $$,
  '42501', null, 'A begona odamni o‘z obyektiga qo‘sha olmaydi'
);
-- Begona obyektga to‘lov yozib bo‘lmaydi
select throws_ok(
  $$ insert into public.payments (team_id, site_id, direction, amount)
     select team_a, 'b0000000-0000-0000-0000-000000000002', 'in', 1 from ids $$,
  '42501', null, 'A begona obyektga to‘lov yoza olmaydi'
);
-- Begona ma’lumotni o‘zgartirish/o‘chirish jim o‘tadi (0 qator)
update public.sites set name = 'buzildi' where id = 'b0000000-0000-0000-0000-000000000002';
delete from public.attendance where site_id = 'b0000000-0000-0000-0000-000000000002';
-- fx_rates ga yozib bo‘lmaydi
select throws_ok(
  $$ insert into public.fx_rates (date, ccy, rate) values (current_date - 1, 'USD', 1) $$,
  '42501', null, 'authenticated fx_rates ga yoza olmaydi'
);
-- telegram_id ni o‘zgartirib bo‘lmaydi
select throws_ok(
  $$ update public.profiles set telegram_id = 999 $$,
  '42501', null, 'telegram_id ni foydalanuvchi o‘zgartira olmaydi'
);

-- login_requests — faqat service role (bot orqali kirish so‘rovlari)
select throws_ok(
  $$ select count(*) from public.login_requests $$,
  '42501', null, 'authenticated login_requests ni o‘qiy olmaydi'
);

-- ---------- anon sifatida ----------
reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok(
  $$ select count(*) from public.share_links $$,
  '42501', null, 'anon share_links ni o‘qiy olmaydi'
);
select throws_ok(
  $$ select count(*) from public.workers $$,
  '42501', null, 'anon workers ni o‘qiy olmaydi'
);
select throws_ok(
  $$ select count(*) from public.login_requests $$,
  '42501', null, 'anon login_requests ni o‘qiy olmaydi'
);

-- ---------- superuser: B ma’lumotlari buzilmaganini tekshirish ----------
reset role;
select is(
  (select name from public.sites where id = 'b0000000-0000-0000-0000-000000000002'),
  'Begona obyekt', 'A begona obyektni o‘zgartira olmadi'
);
select is(
  (select count(*)::int from public.attendance where site_id = 'b0000000-0000-0000-0000-000000000002'),
  1, 'A begona davomatni o‘chira olmadi'
);

select * from finish();
rollback;
