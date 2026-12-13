-- Analitika (2026-12-13): alohida admin panel (repo `usta-daftar-analytics`) uchun.
--
--   * app_visits   — saytga / Mini App’ga kirishlar: kuniga bitta qator har qurilma uchun.
--                    Ilova `track_visit` RPC’ni har ochilishda chaqiradi (anonim ham).
--   * bot_users    — botga yozgan Telegram foydalanuvchilar (bot edge function → track_bot_user).
--   * analytics_report(p_key, p_days) — panel uchun yig‘ma JSON. Kalitning o‘zi bazada yo‘q,
--                    faqat sha256 xeshi (analytics_keys). Kalit faqat panelning server tomonida.
--
-- Kalitni almashtirish (SQL Editor):
--   delete from public.analytics_keys;
--   insert into public.analytics_keys (key_hash, label)
--   values (encode(extensions.digest('<yangi kalit>', 'sha256'), 'hex'), 'panel');

-- ---------------------------------------------------------------------------
-- Kirishlar
-- ---------------------------------------------------------------------------
create table if not exists public.app_visits (
  day        date not null,                 -- Toshkent vaqti bo‘yicha kun
  visitor_id uuid not null,                 -- qurilma (localStorage) identifikatori
  user_id    uuid references auth.users (id) on delete set null,
  source     text not null default 'web' check (source in ('web', 'telegram', 'pwa')),
  device     text not null default 'mobile' check (device in ('mobile', 'tablet', 'desktop')),
  path       text,                          -- birinchi ochilgan sahifa shabloni (/sites/:id)
  referrer   text,                          -- faqat domen
  lang       text,
  hits       integer not null default 1,    -- shu kuni necha marta ochildi
  first_at   timestamptz not null default now(),
  last_at    timestamptz not null default now(),
  primary key (day, visitor_id)
);
create index if not exists app_visits_user_idx on public.app_visits (user_id) where user_id is not null;
alter table public.app_visits enable row level security;
revoke all on public.app_visits from anon, authenticated;

create or replace function public.track_visit(
  p_visitor  uuid,
  p_source   text default 'web',
  p_device   text default 'mobile',
  p_path     text default null,
  p_referrer text default null,
  p_lang     text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_headers json := nullif(current_setting('request.headers', true), '')::json;
  v_ip      text := coalesce(
    nullif(v_headers ->> 'cf-connecting-ip', ''),
    nullif(trim(split_part(coalesce(v_headers ->> 'x-forwarded-for', ''), ',', 1)), ''),
    'na'
  );
begin
  if p_visitor is null then
    return;
  end if;
  -- Spamdan himoya: bitta IP’dan soatiga 2000 tagacha (mobil operatorlarda ko‘p odam bitta IP’da)
  if not public.hit_rate_limit('visit:' || v_ip, 2000, 3600) then
    return;
  end if;

  insert into public.app_visits as v (day, visitor_id, user_id, source, device, path, referrer, lang)
  values (
    (now() at time zone 'Asia/Tashkent')::date,
    p_visitor,
    auth.uid(),
    case when p_source in ('web', 'telegram', 'pwa') then p_source else 'web' end,
    case when p_device in ('mobile', 'tablet', 'desktop') then p_device else 'mobile' end,
    left(nullif(p_path, ''), 120),
    left(nullif(p_referrer, ''), 120),
    left(nullif(p_lang, ''), 10)
  )
  on conflict (day, visitor_id) do update set
    hits    = v.hits + 1,
    last_at = now(),
    user_id = coalesce(excluded.user_id, v.user_id),
    source  = case when excluded.source = 'telegram' then 'telegram' else v.source end,
    lang    = coalesce(excluded.lang, v.lang);
end;
$$;
revoke execute on function public.track_visit(uuid, text, text, text, text, text) from public;
grant execute on function public.track_visit(uuid, text, text, text, text, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Bot foydalanuvchilari
-- ---------------------------------------------------------------------------
create table if not exists public.bot_users (
  telegram_id   bigint primary key,
  username      text,
  first_name    text,
  language_code text,
  start_param   text,                       -- birinchi /start parametri (manba); login tokeni saqlanmaydi
  starts        integer not null default 0,
  messages      integer not null default 0,
  blocked       boolean not null default false,
  first_seen    timestamptz not null default now(),
  last_seen     timestamptz not null default now()
);
create index if not exists bot_users_first_seen_idx on public.bot_users (first_seen);
alter table public.bot_users enable row level security;
revoke all on public.bot_users from anon, authenticated;

-- p_event: start | message | blocked | unblocked
create or replace function public.track_bot_user(
  p_telegram_id   bigint,
  p_username      text,
  p_first_name    text,
  p_language_code text,
  p_event         text,
  p_start_param   text default null
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.bot_users as b
    (telegram_id, username, first_name, language_code, start_param, starts, messages, blocked)
  values (
    p_telegram_id,
    left(nullif(p_username, ''), 64),
    left(nullif(p_first_name, ''), 128),
    left(nullif(p_language_code, ''), 10),
    case
      when p_event <> 'start' or nullif(p_start_param, '') is null then null
      when p_start_param like 'login\_%' then 'login'
      else left(p_start_param, 64)
    end,
    case when p_event = 'start' then 1 else 0 end,
    case when p_event in ('start', 'message') then 1 else 0 end,
    p_event = 'blocked'
  )
  on conflict (telegram_id) do update set
    username      = coalesce(excluded.username, b.username),
    first_name    = coalesce(excluded.first_name, b.first_name),
    language_code = coalesce(excluded.language_code, b.language_code),
    start_param   = coalesce(b.start_param, excluded.start_param),
    starts        = b.starts + excluded.starts,
    messages      = b.messages + excluded.messages,
    blocked       = case
                      when p_event = 'blocked' then true
                      when p_event in ('unblocked', 'start', 'message') then false
                      else b.blocked
                    end,
    last_seen     = now();
$$;
revoke execute on function public.track_bot_user(bigint, text, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.track_bot_user(bigint, text, text, text, text, text) to service_role;

-- ---------------------------------------------------------------------------
-- Panel kaliti (faqat sha256 xeshi)
-- ---------------------------------------------------------------------------
create table if not exists public.analytics_keys (
  key_hash   text primary key check (key_hash ~ '^[0-9a-f]{64}$'),
  label      text not null default '',
  created_at timestamptz not null default now()
);
alter table public.analytics_keys enable row level security;
revoke all on public.analytics_keys from anon, authenticated;

insert into public.analytics_keys (key_hash, label)
values ('cb512edc51fd5e698e25b291218b4941988db8cc2895cb13a835ef62b608df11', 'usta-daftar-analytics (Vercel)')
on conflict (key_hash) do nothing;

-- ---------------------------------------------------------------------------
-- Hisobot
-- ---------------------------------------------------------------------------
create or replace function public.analytics_report(p_key text, p_days integer default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  tz        constant text := 'Asia/Tashkent';
  v_days    integer := least(greatest(coalesce(p_days, 30), 1), 365);
  v_today   date := (now() at time zone tz)::date;
  v_from    date;
  v_from_ts timestamptz;
  v_res     jsonb;
begin
  if p_key is null or length(p_key) < 32 or not exists (
    select 1 from public.analytics_keys
    where key_hash = encode(extensions.digest(convert_to(p_key, 'UTF8'), 'sha256'), 'hex')
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  v_from    := v_today - (v_days - 1);
  v_from_ts := v_from::timestamp at time zone tz;

  with
  owners as (
    select t.id as team_id, t.owner_id as user_id from public.teams t
  ),
  -- Har qanday faollik izi: sessiya yangilanishi, kirish, ilovani ochish, yozuvlar
  act as (
    select case when r.user_id ~ '^[0-9a-f-]{36}$' then r.user_id::uuid end as user_id, r.created_at as ts
      from auth.refresh_tokens r
    union all select s.user_id, s.created_at from auth.sessions s
    union all select s.user_id, s.updated_at from auth.sessions s where s.updated_at is not null
    union all select v.user_id, v.first_at from public.app_visits v where v.user_id is not null
    union all select v.user_id, v.last_at from public.app_visits v where v.user_id is not null
    union all select o.user_id, a.created_at
      from public.attendance a
      join public.sites s on s.id = a.site_id
      join owners o on o.team_id = s.team_id
    union all select o.user_id, p.created_at from public.payments p join owners o on o.team_id = p.team_id
    union all select o.user_id, s.created_at from public.sites s join owners o on o.team_id = s.team_id
    union all select o.user_id, w.created_at from public.workers w join owners o on o.team_id = w.team_id
  ),
  act_days as (
    select distinct a.user_id, (a.ts at time zone tz)::date as d
    from act a
    join auth.users u on u.id = a.user_id
  ),
  last_act as (
    select a.user_id, max(a.ts) as last_at from act a where a.user_id is not null group by a.user_id
  ),
  n_act as (
    select user_id, count(*) as days from act_days group by user_id
  ),
  -- Brigada (foydalanuvchi) bo‘yicha yozuvlar
  tstats as (
    select o.user_id,
      sum((select count(*) from public.sites s where s.team_id = o.team_id)) as sites,
      sum((select count(*) from public.sites s where s.team_id = o.team_id and s.status = 'active')) as sites_active,
      sum((select count(*) from public.workers w where w.team_id = o.team_id)) as workers,
      sum((select count(*) from public.attendance a join public.sites s on s.id = a.site_id
           where s.team_id = o.team_id)) as attendance,
      max((select max(a.created_at) from public.attendance a join public.sites s on s.id = a.site_id
           where s.team_id = o.team_id)) as last_attendance_at,
      sum((select count(*) from public.payments p where p.team_id = o.team_id)) as payments,
      sum((select count(*) from public.share_links l where l.team_id = o.team_id)) as share_links
    from owners o
    group by o.user_id
  ),
  users_x as (
    select
      u.id,
      u.created_at,
      p.full_name,
      p.telegram_username,
      p.telegram_id,
      p.phone,
      p.lang,
      p.telegram_id is not null as via_telegram,
      exists (select 1 from auth.identities i where i.user_id = u.id and i.provider = 'google') as via_google,
      coalesce(la.last_at, u.last_sign_in_at, u.created_at) as last_active_at,
      coalesce(na.days, 0) as active_days,
      coalesce(ts.sites, 0) as sites,
      coalesce(ts.sites_active, 0) as sites_active,
      coalesce(ts.workers, 0) as workers,
      coalesce(ts.attendance, 0) as attendance,
      ts.last_attendance_at,
      coalesce(ts.payments, 0) as payments,
      coalesce(ts.share_links, 0) as share_links,
      (select count(*) from public.app_visits v where v.user_id = u.id) as visit_days
    from auth.users u
    left join public.profiles p on p.id = u.id
    left join last_act la on la.user_id = u.id
    left join n_act na on na.user_id = u.id
    left join tstats ts on ts.user_id = u.id
  ),
  days as (
    select g::date as d from generate_series(v_from, v_today, interval '1 day') g
  ),
  d_signups as (
    select (created_at at time zone tz)::date as d, count(*) as n
    from auth.users where created_at >= v_from_ts group by 1
  ),
  d_active as (
    select d, count(*) as n from act_days where d >= v_from group by d
  ),
  d_visits as (
    select day as d,
      count(*) as visitors,
      count(*) filter (where user_id is null) as anon,
      sum(hits) as opens
    from public.app_visits where day >= v_from group by day
  ),
  d_att as (
    select (created_at at time zone tz)::date as d, count(*) as n
    from public.attendance where created_at >= v_from_ts group by 1
  ),
  d_bot as (
    select (first_seen at time zone tz)::date as d, count(*) as n
    from public.bot_users where first_seen >= v_from_ts group by 1
  ),
  daily as (
    select
      days.d,
      coalesce(su.n, 0) as signups,
      coalesce(ac.n, 0) as active,
      coalesce(vi.visitors, 0) as visitors,
      coalesce(vi.anon, 0) as visitors_anon,
      coalesce(vi.opens, 0) as opens,
      coalesce(att.n, 0) as attendance,
      coalesce(bo.n, 0) as bot_new
    from days
    left join d_signups su on su.d = days.d
    left join d_active ac on ac.d = days.d
    left join d_visits vi on vi.d = days.d
    left join d_att att on att.d = days.d
    left join d_bot bo on bo.d = days.d
  ),
  hours as (
    select extract(hour from (a.ts at time zone tz))::int as h, count(*) as n
    from act a
    where a.ts >= v_from_ts and a.user_id is not null
    group by 1
  )
  select jsonb_build_object(
    'generated_at', now(),
    'tz', tz,
    'days', v_days,
    'from', v_from,
    'to', v_today,
    'tracking', jsonb_build_object(
      'visits_since', (select min(first_at) from public.app_visits),
      'bot_since', (select min(first_seen) from public.bot_users)
    ),
    'totals', jsonb_build_object(
      'users', (select count(*) from users_x),
      'users_telegram', (select count(*) from users_x where via_telegram),
      'users_google', (select count(*) from users_x where via_google),
      'new_today', (select count(*) from users_x where (created_at at time zone tz)::date = v_today),
      'new_7d', (select count(*) from users_x where (created_at at time zone tz)::date > v_today - 7),
      'new_30d', (select count(*) from users_x where (created_at at time zone tz)::date > v_today - 30),
      'new_period', (select count(*) from users_x where created_at >= v_from_ts),
      'active_today', (select count(distinct user_id) from act_days where d = v_today),
      'active_7d', (select count(distinct user_id) from act_days where d > v_today - 7),
      'active_30d', (select count(distinct user_id) from act_days where d > v_today - 30),
      'active_period', (select count(distinct user_id) from act_days where d >= v_from),
      'returning', (select count(*) from users_x where active_days >= 2),
      'visitors_today', (select count(*) from public.app_visits where day = v_today),
      'visitors_7d', (select count(distinct visitor_id) from public.app_visits where day > v_today - 7),
      'visitors_30d', (select count(distinct visitor_id) from public.app_visits where day > v_today - 30),
      'visitors_period', (select count(distinct visitor_id) from public.app_visits where day >= v_from),
      'visitors_anon_period', (
        select count(distinct visitor_id) from public.app_visits v
        where v.day >= v_from and not exists (
          select 1 from public.app_visits v2 where v2.visitor_id = v.visitor_id and v2.user_id is not null
        )
      ),
      'opens_period', (select coalesce(sum(hits), 0) from public.app_visits where day >= v_from),
      'bot_users', (select count(*) from public.bot_users),
      'bot_new_period', (select count(*) from public.bot_users where first_seen >= v_from_ts),
      'bot_blocked', (select count(*) from public.bot_users where blocked),
      'bot_without_account', (
        select count(*) from public.bot_users b
        where not exists (select 1 from public.profiles p where p.telegram_id = b.telegram_id)
      ),
      'teams', (select count(*) from public.teams),
      'sites', (select count(*) from public.sites),
      'sites_active', (select count(*) from public.sites where status = 'active'),
      'sites_finished', (select count(*) from public.sites where status = 'finished'),
      'sites_period', (select count(*) from public.sites where created_at >= v_from_ts),
      'workers', (select count(*) from public.workers),
      'workers_usta', (select count(*) from public.workers where role_tag = 'usta'),
      'workers_shogird', (select count(*) from public.workers where role_tag = 'shogird'),
      'workers_period', (select count(*) from public.workers where created_at >= v_from_ts),
      'attendance', (select count(*) from public.attendance),
      'attendance_period', (select count(*) from public.attendance where created_at >= v_from_ts),
      'payments', (select count(*) from public.payments),
      'payments_period', (select count(*) from public.payments where created_at >= v_from_ts),
      'payments_in_uzs', (select coalesce(sum(amount_uzs), 0) from public.payments where direction = 'in'),
      'payments_out_uzs', (select coalesce(sum(amount_uzs), 0) from public.payments where direction = 'out'),
      'share_links', (select count(*) from public.share_links where not revoked)
    ),
    'funnel', jsonb_build_array(
      jsonb_build_object('key', 'signed_up', 'n', (select count(*) from users_x)),
      jsonb_build_object('key', 'created_site', 'n', (select count(*) from users_x where sites > 0)),
      jsonb_build_object('key', 'added_worker', 'n', (select count(*) from users_x where workers > 0)),
      jsonb_build_object('key', 'marked_attendance', 'n', (select count(*) from users_x where attendance > 0)),
      jsonb_build_object('key', 'recorded_payment', 'n', (select count(*) from users_x where payments > 0)),
      jsonb_build_object('key', 'returned', 'n', (select count(*) from users_x where active_days >= 2))
    ),
    'daily', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'd', d, 'signups', signups, 'active', active, 'visitors', visitors,
        'visitors_anon', visitors_anon, 'opens', opens, 'attendance', attendance, 'bot_new', bot_new
      ) order by d), '[]'::jsonb)
      from daily
    ),
    'hours', (
      select coalesce(jsonb_agg(jsonb_build_object('h', g.h, 'n', coalesce(hours.n, 0)) order by g.h), '[]'::jsonb)
      from generate_series(0, 23) as g(h)
      left join hours on hours.h = g.h
    ),
    'breakdowns', jsonb_build_object(
      'login', (
        select coalesce(jsonb_agg(jsonb_build_object('key', k, 'n', n) order by n desc, k), '[]'::jsonb)
        from (
          select case
                   when via_telegram and via_google then 'telegram_google'
                   when via_telegram then 'telegram'
                   when via_google then 'google'
                   else 'other'
                 end as k, count(*) as n
          from users_x group by 1
        ) x
      ),
      'lang', (
        select coalesce(jsonb_agg(jsonb_build_object('key', k, 'n', n) order by n desc, k), '[]'::jsonb)
        from (select coalesce(lang, 'uz') as k, count(*) as n from users_x group by 1) x
      ),
      'source', (
        select coalesce(jsonb_agg(jsonb_build_object('key', k, 'n', n) order by n desc, k), '[]'::jsonb)
        from (
          select source as k, count(distinct visitor_id) as n
          from public.app_visits where day >= v_from group by 1
        ) x
      ),
      'device', (
        select coalesce(jsonb_agg(jsonb_build_object('key', k, 'n', n) order by n desc, k), '[]'::jsonb)
        from (
          select device as k, count(distinct visitor_id) as n
          from public.app_visits where day >= v_from group by 1
        ) x
      ),
      'pay_type', (
        select coalesce(jsonb_agg(jsonb_build_object('key', k, 'n', n) order by n desc, k), '[]'::jsonb)
        from (select pay_type as k, count(*) as n from public.site_workers group by 1) x
      ),
      'total_mode', (
        select coalesce(jsonb_agg(jsonb_build_object('key', k, 'n', n) order by n desc, k), '[]'::jsonb)
        from (select total_mode as k, count(*) as n from public.sites group by 1) x
      ),
      'bot_start', (
        select coalesce(jsonb_agg(jsonb_build_object('key', k, 'n', n) order by n desc, k), '[]'::jsonb)
        from (
          select coalesce(start_param, 'direct') as k, count(*) as n
          from public.bot_users group by 1 order by 2 desc limit 12
        ) x
      )
    ),
    'users', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', id,
        'name', full_name,
        'username', telegram_username,
        'telegram_id', telegram_id,
        'phone', phone,
        'lang', lang,
        'telegram', via_telegram,
        'google', via_google,
        'created_at', created_at,
        'last_active_at', last_active_at,
        'active_days', active_days,
        'visit_days', visit_days,
        'sites', sites,
        'sites_active', sites_active,
        'workers', workers,
        'attendance', attendance,
        'last_attendance_at', last_attendance_at,
        'payments', payments,
        'share_links', share_links
      ) order by last_active_at desc nulls last), '[]'::jsonb)
      from (select * from users_x order by last_active_at desc nulls last limit 1000) ux
    ),
    'bot_users', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'telegram_id', b.telegram_id,
        'username', b.username,
        'first_name', b.first_name,
        'language_code', b.language_code,
        'start_param', b.start_param,
        'starts', b.starts,
        'messages', b.messages,
        'blocked', b.blocked,
        'first_seen', b.first_seen,
        'last_seen', b.last_seen,
        'has_account', exists (select 1 from public.profiles p where p.telegram_id = b.telegram_id)
      ) order by b.last_seen desc), '[]'::jsonb)
      from (select * from public.bot_users order by last_seen desc limit 500) b
    )
  )
  into v_res;

  return v_res;
end;
$$;
revoke execute on function public.analytics_report(text, integer) from public;
grant execute on function public.analytics_report(text, integer) to anon, authenticated;
