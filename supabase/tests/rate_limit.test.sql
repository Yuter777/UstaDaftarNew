-- hit_rate_limit: limitdan oshganda false; anon/authenticated chaqira olmaydi.
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

select is(public.hit_rate_limit('t:1', 2, 60), true, '1-so‘rov ruxsat');
select is(public.hit_rate_limit('t:1', 2, 60), true, '2-so‘rov ruxsat');
select is(public.hit_rate_limit('t:1', 2, 60), false, '3-so‘rov rad (limit 2)');

set local role anon;
select throws_ok(
  $$ select public.hit_rate_limit('t:2', 100, 60) $$,
  '42501', null, 'anon rate limit funksiyasini chaqira olmaydi'
);
reset role;

select * from finish();
rollback;
