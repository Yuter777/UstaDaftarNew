-- Saytga bot orqali kirish (2026-11-29).
-- Sayt so‘rov ochadi → t.me/<bot>?start=login_<token> → bot «Ha, kiraman» so‘raydi →
-- sayt so‘rovni tekshirib (poll) bir martalik sessiya oladi. Telefon raqam kiritilmaydi.
-- Faqat edge function’lar (service role) ishlatadi; bazada tokenning o‘zi emas, sha256 saqlanadi.

create table if not exists public.login_requests (
  id          uuid primary key default gen_random_uuid(),
  token_hash  text not null unique,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '5 minutes',
  status      text not null default 'pending'
              check (status in ('pending', 'confirmed', 'rejected', 'used')),
  telegram_id bigint,
  user_id     uuid references auth.users (id) on delete cascade,
  user_agent  text
);
create index if not exists login_requests_created_idx on public.login_requests (created_at);
create index if not exists login_requests_user_idx on public.login_requests (user_id);

alter table public.login_requests enable row level security;
revoke all on public.login_requests from anon, authenticated;

-- Eski so‘rovlarni tozalash (har soat)
select cron.schedule(
  'login-requests-cleanup',
  '17 * * * *',
  $$delete from public.login_requests where created_at < now() - interval '1 day'$$
);
