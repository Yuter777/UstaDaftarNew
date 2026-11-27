-- Usta Daftar — asosiy sxema: jadvallar, indekslar, view, triggerlar.
-- Pul: numeric(14,2). Kurs: numeric(14,4). Hamma vaqt: timestamptz.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- profiles — auth.users bilan 1:1
-- ---------------------------------------------------------------------------
create table public.profiles (
  id                uuid primary key references auth.users (id) on delete cascade,
  telegram_id       bigint unique,
  telegram_username text,
  full_name         text,
  phone             text,
  lang              text not null default 'uz' check (lang in ('uz', 'ru')),
  -- eslatmalar (bot orqali o‘chirib qo‘yish mumkin)
  notify_attendance boolean not null default true,
  notify_promise    boolean not null default true,
  created_at        timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- teams — brigada (daftar). Hozir 1 foydalanuvchi = 1 brigada.
-- ---------------------------------------------------------------------------
create table public.teams (
  id         uuid primary key default gen_random_uuid(),
  name       text not null default '',
  owner_id   uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.team_members (
  team_id    uuid not null references public.teams (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  role       text not null default 'owner' check (role in ('owner', 'editor')),
  created_at timestamptz not null default now(),
  primary key (team_id, user_id)
);
create index team_members_user_idx on public.team_members (user_id);

-- ---------------------------------------------------------------------------
-- workers — odamlar (usta / shogird)
-- ---------------------------------------------------------------------------
create table public.workers (
  id               uuid primary key default gen_random_uuid(),
  team_id          uuid not null references public.teams (id) on delete cascade,
  name             text not null,
  phone            text,
  role_tag         text not null default 'usta' check (role_tag in ('usta', 'shogird')),
  default_pay_type text not null default 'daily'
                   check (default_pay_type in ('daily', 'percent', 'monthly', 'piece')),
  default_rate     numeric(14, 2) not null default 0,
  archived         boolean not null default false,
  created_at       timestamptz not null default now()
);
create index workers_team_idx on public.workers (team_id);

-- ---------------------------------------------------------------------------
-- sites — obyektlar
-- ---------------------------------------------------------------------------
create table public.sites (
  id                     uuid primary key default gen_random_uuid(),
  team_id                uuid not null references public.teams (id) on delete cascade,
  name                   text not null,
  start_date             date not null,
  end_date               date,
  status                 text not null default 'active' check (status in ('active', 'finished')),
  finished_at            timestamptz,
  total_mode             text not null default 'sum' check (total_mode in ('sum', 'm2')),
  area_m2                numeric(12, 2),
  price_per_m2           numeric(14, 2),
  total_amount           numeric(14, 2),
  total_currency         text check (total_currency in ('UZS', 'USD')),
  total_rate_to_uzs      numeric(14, 4),
  total_rate_source      text check (total_rate_source in ('cbu', 'manual')),
  overtime_rate_per_hour numeric(14, 2) not null default 0,
  client_name            text,
  client_phone           text,
  client_promise_date    date,
  created_at             timestamptz not null default now()
);
create index sites_team_idx on public.sites (team_id);
create index sites_promise_idx on public.sites (client_promise_date) where client_promise_date is not null;

-- ---------------------------------------------------------------------------
-- site_workers — obyektga biriktirilgan odamlar va to‘lov turi
-- ---------------------------------------------------------------------------
create table public.site_workers (
  id           uuid primary key default gen_random_uuid(),
  site_id      uuid not null references public.sites (id) on delete cascade,
  worker_id    uuid not null references public.workers (id) on delete cascade,
  pay_type     text not null check (pay_type in ('daily', 'percent', 'monthly', 'piece')),
  rate         numeric(14, 2) not null default 0,
  percent      numeric(6, 2),
  piece_amount numeric(14, 2),
  is_helper    boolean not null default false,
  created_at   timestamptz not null default now(),
  unique (site_id, worker_id)
);
create index site_workers_worker_idx on public.site_workers (worker_id);

-- ---------------------------------------------------------------------------
-- attendance — davomat
-- ---------------------------------------------------------------------------
create table public.attendance (
  id             uuid primary key default gen_random_uuid(),
  site_id        uuid not null references public.sites (id) on delete cascade,
  worker_id      uuid not null references public.workers (id) on delete cascade,
  date           date not null,
  status         text not null check (status in ('full', 'half', 'absent')),
  overtime_hours smallint not null default 0 check (overtime_hours between 0 and 6),
  created_at     timestamptz not null default now(),
  unique (site_id, worker_id, date)
);
create index attendance_site_date_idx on public.attendance (site_id, date);
create index attendance_worker_idx on public.attendance (worker_id);

-- ---------------------------------------------------------------------------
-- payments — to‘lovlar (out = ishchiga, in = mijozdan)
-- ---------------------------------------------------------------------------
create table public.payments (
  id          uuid primary key default gen_random_uuid(),
  team_id     uuid not null references public.teams (id) on delete cascade,
  site_id     uuid not null references public.sites (id) on delete cascade,
  worker_id   uuid references public.workers (id) on delete cascade,
  direction   text not null check (direction in ('out', 'in')),
  amount      numeric(14, 2) not null check (amount >= 0),
  currency    text not null default 'UZS' check (currency in ('UZS', 'USD')),
  rate_to_uzs numeric(14, 4) not null default 1 check (rate_to_uzs > 0),
  rate_source text not null default 'cbu' check (rate_source in ('cbu', 'manual')),
  amount_uzs  numeric(16, 2) generated always as (round(amount * rate_to_uzs)) stored,
  paid_at     date not null default current_date,
  created_by  uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  constraint payments_in_has_no_worker check (direction = 'out' or worker_id is null)
);
create index payments_site_idx on public.payments (site_id);
create index payments_worker_idx on public.payments (worker_id);
create index payments_team_idx on public.payments (team_id);

-- ---------------------------------------------------------------------------
-- share_links — shogirdga yuboriladigan link (faqat ko‘rish)
-- token: 16 tasodifiy bayt → 22 belgili base64url (taxmin qilib bo‘lmaydi)
-- ---------------------------------------------------------------------------
create or replace function public.new_share_token()
returns text
language sql
volatile
set search_path = ''
as $$
  select translate(rtrim(encode(extensions.gen_random_bytes(16), 'base64'), '='), '+/', '-_');
$$;

create table public.share_links (
  token      text primary key default public.new_share_token()
             check (char_length(token) >= 22),
  team_id    uuid not null references public.teams (id) on delete cascade,
  worker_id  uuid not null references public.workers (id) on delete cascade,
  site_id    uuid references public.sites (id) on delete cascade,
  revoked    boolean not null default false,
  created_at timestamptz not null default now()
);
create index share_links_worker_idx on public.share_links (worker_id);
create index share_links_team_idx on public.share_links (team_id);

-- ---------------------------------------------------------------------------
-- fx_rates — Markaziy bank kurslari keshi
-- ---------------------------------------------------------------------------
create table public.fx_rates (
  date       date not null,
  ccy        text not null,
  rate       numeric(14, 4) not null check (rate > 0),
  created_at timestamptz not null default now(),
  primary key (date, ccy)
);

-- ---------------------------------------------------------------------------
-- View: arxiv belgisi (tugaganiga 2 kundan oshgan)
-- ---------------------------------------------------------------------------
create view public.sites_view
with (security_invoker = true)
as
select
  s.*,
  (s.status = 'finished' and s.finished_at < now() - interval '2 days') as is_archived
from public.sites s;

-- ---------------------------------------------------------------------------
-- Triggerlar: yangi auth foydalanuvchi → profil → brigada + owner a’zolik
-- ---------------------------------------------------------------------------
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
    case when meta ->> 'lang' = 'ru' then 'ru' else 'uz' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

create or replace function public.handle_new_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  t_id uuid;
begin
  insert into public.teams (name, owner_id) values ('Mening brigadam', new.id) returning id into t_id;
  insert into public.team_members (team_id, user_id, role) values (t_id, new.id, 'owner');
  return new;
end;
$$;

create trigger on_profile_created
  after insert on public.profiles
  for each row execute function public.handle_new_profile();

-- Trigger funksiyalarini to‘g‘ridan-to‘g‘ri chaqirib bo‘lmasin
revoke execute on function public.handle_new_auth_user() from public, anon, authenticated;
revoke execute on function public.handle_new_profile() from public, anon, authenticated;
