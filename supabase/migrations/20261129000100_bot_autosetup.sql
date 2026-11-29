-- Botni avtomatik sozlash (2026-11-29).
-- Endi Supabase’ga faqat BOT_TOKEN secret qo‘shiladi; qolgani o‘zi:
--   * Vault `cron_secret` — bo‘lmasa shu yerda tasodifiy yaratiladi (qiymat hech qayerga yozilmaydi).
--     Edge function’lar CRON_SECRET secret qo‘yilmagan bo‘lsa uni `check_cron_secret` orqali tekshiradi.
--   * pg_cron har 10 daqiqada `bot/setup` ni chaqiradi: webhook joyida bo‘lmasa (yoki token
--     almashtirilib Telegram 401 olsa) webhook, buyruqlar, menyu tugmasi va tavsifni o‘rnatadi.
-- Vault `project_url` oldingi migratsiyadagi kabi qo‘lda bir marta qo‘shiladi.

do $$
begin
  if not exists (select 1 from vault.secrets where name = 'cron_secret') then
    perform vault.create_secret(
      replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
      'cron_secret'
    );
  end if;
end;
$$;

create or replace function public.check_cron_secret(p_secret text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(length(p_secret) >= 32, false) and exists (
    select 1 from vault.decrypted_secrets
    where name = 'cron_secret' and decrypted_secret = p_secret
  );
$$;
revoke execute on function public.check_cron_secret(text) from public, anon, authenticated;
grant execute on function public.check_cron_secret(text) to service_role;

-- pg_cron → bot/setup
create or replace function public.invoke_bot_setup(p_force boolean default false)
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
    raise warning 'bot setup: vault project_url / cron_secret sozlanmagan';
    return;
  end if;
  perform net.http_post(
    url := rtrim(v_url, '/') || '/functions/v1/bot/setup' || case when p_force then '?force=1' else '' end,
    body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', v_secret),
    timeout_milliseconds := 30000
  );
end;
$$;
revoke execute on function public.invoke_bot_setup(boolean) from public, anon, authenticated;

select cron.schedule('bot-setup', '*/10 * * * *', $$select public.invoke_bot_setup()$$);
