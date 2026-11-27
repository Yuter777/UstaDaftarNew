-- Sxema: kech qolish ustunlari o‘chirilgan, sites_view qayta yaratilgan va himoyalangan.
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

select is(
  (select count(*)::int from information_schema.columns
   where table_schema = 'public' and table_name = 'attendance' and column_name = 'overtime_hours'),
  0, 'attendance.overtime_hours yo‘q'
);
select is(
  (select count(*)::int from information_schema.columns
   where table_schema = 'public' and table_name = 'sites' and column_name = 'overtime_rate_per_hour'),
  0, 'sites.overtime_rate_per_hour yo‘q'
);
select is(
  (select count(*)::int from information_schema.columns
   where table_schema = 'public' and table_name = 'sites_view' and column_name = 'is_archived'),
  1, 'sites_view qayta yaratilgan (is_archived bor)'
);

set local role anon;
select throws_ok(
  $$ select count(*) from public.sites_view $$,
  '42501', null, 'anon sites_view ni o‘qiy olmaydi'
);
reset role;

select * from finish();
rollback;
