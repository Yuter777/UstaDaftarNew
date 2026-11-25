# Usta Daftar — Backend (Supabase) va Telegram bot (Claude Code uchun prompt)

> Frontend (01-prompt) tugagandan keyin ishlating. Repoga `docs/02-backend-bot-prompt.md` qilib qo‘ying va Claude Code'ga yozing:
> **"docs/02-backend-bot-prompt.md ni o‘qi. 1-bosqichdan boshla, har bosqichdan keyin to‘xta."**
> Kalitlar (BOT_TOKEN, SERVICE_ROLE_KEY va h.k.) hech qachon kodga yoki commitga yozilmasin — faqat `.env` / `supabase secrets`.

---

## 0. Arxitektura

Bitta GitHub repo (monorepo), lekin **ilova va bot alohida joylashtiriladi**:

```
usta-daftar/
  apps/web/                 Vue ilova → Vercel
  packages/core/            hisob-kitob (web va edge function ikkalasi ishlatadi)
  supabase/
    migrations/             SQL: jadvallar, RLS, view, pg_cron
    functions/
      auth-telegram/        Telegram initData / Login Widget tekshirish → sessiya
      bot/                  Telegram bot webhook (grammY, Deno)
      fx-rate/              Markaziy bank USD kursi (kesh bilan)
      public-report/        /h/:token uchun ommaviy hisobot (faqat o‘qish)
      reminders/            pg_cron chaqiradi: davomat va mijoz va’dasi eslatmalari
    seed.sql
```

- Alohida server yo‘q: bot ham Supabase Edge Function (webhook).
- `packages/core` ni edge function’lar nisbiy import bilan ishlatadi (`../../../packages/core/src/index.ts`) — Deno uchun `.ts` kengaytmali importlar bo‘lsin.

---

## 1. Ma’lumotlar bazasi (`supabase/migrations`)

Hamma jadvalda `id uuid default gen_random_uuid()`, `created_at timestamptz default now()`. Pul `numeric(14,2)`.

```
profiles        (id uuid = auth.users.id, telegram_id bigint unique, telegram_username, full_name, phone, lang 'uz'|'ru', created_at)
teams           (id, name, owner_id → profiles)
team_members    (team_id, user_id, role 'owner'|'editor')     -- hozir faqat owner, keyin yordamchi daftarchi uchun
workers         (id, team_id, name, phone, role_tag 'usta'|'shogird', default_pay_type, default_rate, archived bool)
sites           (id, team_id, name, start_date, end_date, status 'active'|'finished', finished_at,
                 total_mode 'sum'|'m2', area_m2, price_per_m2, total_amount, total_currency 'UZS'|'USD', total_rate_to_uzs,
                 overtime_rate_per_hour, client_name, client_phone, client_promise_date)
site_workers    (id, site_id, worker_id, pay_type 'daily'|'percent'|'monthly'|'piece', rate, percent, piece_amount, is_helper bool,
                 unique(site_id, worker_id))
attendance      (id, site_id, worker_id, date, status 'full'|'half'|'absent', overtime_hours smallint default 0 check 0..6,
                 unique(site_id, worker_id, date))
payments        (id, team_id, site_id, worker_id null, direction 'out'|'in', amount, currency, rate_to_uzs, rate_source 'cbu'|'manual',
                 amount_uzs numeric generated always as (round(amount * rate_to_uzs)) stored, paid_at date, created_by)
share_links     (token text primary key  -- 22 belgili tasodifiy, taxmin qilib bo‘lmaydigan
                 , team_id, worker_id, site_id null, revoked bool default false, created_at)
fx_rates        (date, ccy, rate, primary key(date, ccy))
```

- `direction='in'` bo‘lsa `worker_id` null bo‘lishi shart (check).
- Indekslar: `attendance(site_id, date)`, `payments(site_id)`, `payments(worker_id)`.
- View `sites_view`: `is_archived = status='finished' and finished_at < now() - interval '2 days'`.

### RLS
- Hamma jadvalda RLS yoqilgan.
- Yordamchi funksiya `is_team_member(team_id)` (security definer, `search_path` qat’iy).
- `teams/workers/sites/site_workers/attendance/payments/share_links`: select/insert/update/delete faqat `is_team_member(team_id)` (bog‘liq jadvallarda `site_id` orqali).
- `fx_rates`: hamma o‘qiy oladi, faqat service role yozadi.
- `share_links` anonim foydalanuvchiga **ochiq emas** — ommaviy sahifa faqat `public-report` funksiyasi orqali.
- Yangi profil yaratilganda trigger: avtomatik `teams` ("Mening brigadam") + `team_members(owner)`.

---

## 2. Kirish (auth)

### 2.1 Telegram Mini App ichida
1. Frontend `window.Telegram.WebApp.initData` ni `auth-telegram` ga yuboradi.
2. Funksiya Telegram qoidasi bo‘yicha `hash` ni tekshiradi (HMAC-SHA256, kalit = `HMAC("WebAppData", BOT_TOKEN)`), `auth_date` 24 soatdan eski bo‘lmasin.
3. `profiles.telegram_id` bo‘yicha foydalanuvchi topiladi yoki yaratiladi: `auth.admin.createUser({ email: 'tg<ID>@users.ustadaftar.uz', email_confirm: true, user_metadata: {...} })`.
4. `auth.admin.generateLink({ type: 'magiclink', email })` → `hashed_token` frontendga qaytadi.
5. Frontend `supabase.auth.verifyOtp({ token_hash, type: 'magiclink' })` bilan sessiya oladi.

### 2.2 Oddiy brauzerda
- **Telegram Login Widget** (boshqa hash algoritmi: kalit = `SHA256(BOT_TOKEN)`) → o‘sha `auth-telegram` (`mode: 'widget'`).
- **Google**: `supabase.auth.signInWithOAuth({ provider: 'google' })`.

### 2.3 Profilda "Google ulash"
- `supabase.auth.linkIdentity({ provider: 'google' })` — Supabase’da "Manual linking" yoqilgan bo‘lishi kerak (qo‘lda qilinadigan ishlar ro‘yxatiga qarang).
- Ulangandan keyin Google bilan kirsa ham o‘sha brigada ochiladi.

---

## 3. Edge function’lar

### `fx-rate`
- `GET ?date=YYYY-MM-DD` (ixtiyoriy). Avval `fx_rates` dan qidiradi; yo‘q bo‘lsa `https://cbu.uz/uz/arkhiv-kursov-valyut/json/USD/<date>/` (sana bo‘lmasa `.../json/USD/`) ni oladi, javobdagi `Rate` (string, masalan `"11974.02"`) va `Date` maydonlarini o‘qiydi, saqlaydi, qaytaradi: `{ rate, date, source: 'cbu' }`.
- cbu.uz ishlamasa: oxirgi saqlangan kursni `stale: true` bilan qaytaradi. Frontend bunda "Kurs eski — qo‘lda tekshiring" deb ko‘rsatadi.
- CORS sarlavhalari: faqat o‘z domenimiz + `localhost`.

### `public-report`
- `GET ?token=...` → token tekshiriladi (`revoked=false`), service role bilan shu odamning davomati, hisobi (`packages/core` `settleSite`), to‘lovlari qaytariladi. **Faqat kerakli maydonlar** (boshqa odamlarning ismi va puli chiqmasin).
- Rate limit: bitta IP dan daqiqasiga 30 so‘rov.

### `bot` (grammY, webhook)
- Webhook `X-Telegram-Bot-Api-Secret-Token` bilan himoyalangan.
- `/start`: qisqa salom (1–2 qator) + **"Daftarni ochish"** tugmasi (`web_app: { url: WEB_APP_URL }`). Rol tanlash **yo‘q**.
- `/start inv_<token>` kerak emas (shogirdlar botga kirmaydi).
- Menyu tugmasi (menu button) ham Mini App’ni ochadi — sozlash skripti `scripts/set-bot-commands.ts`.
- Bot faqat eslatma va ulashish uchun: matnlar qisqa, o‘zbekcha.
- **Keyinroq (hozir qilinmaydi, faqat joy qoldiring):** guruhda "keldim / kelmadim / ketaman" xabarlarini o‘qib davomatni avtomatik belgilash. Kodda `features.groupAttendance = false` bayrog‘i.

### `reminders` (pg_cron)
- Har kuni **18:00 Toshkent** (13:00 UTC): bugun davomati belgilanmagan faol obyekti bor egalarga: "Bugun Yunusobod, 4-kvartal davomati belgilanmagan" + "Ochish" tugmasi.
- Har kuni **09:00 Toshkent**: `client_promise_date = bugun` bo‘lgan obyektlar: "Bugun mijoz pul berishga va’da qilgan: Yunusobod — qarz 9 000 000".
- Har ikkisi bir kunda bir marta, o‘chirib qo‘yish mumkin (`profiles.notify_*` bool).

---

## 4. Frontend’ni ulash
- `apps/web/src/data/supabaseRepo.ts` ni to‘liq yoz (Repo interfeysi o‘zgarmaydi).
- Davomat bosishlari uchun optimistic update + navbat (internet uzilsa localStorage’da saqlab, qayta ulanganda yuborish). Bu ustalar uchun muhim: obyektlarda internet yomon.
- Supabase TS tiplarini `supabase gen types` bilan yarat va `packages/core` tiplariga map qil.
- `VITE_DATA_SOURCE=supabase` bilan hamma ekranlar mock’dagidek ishlasin.

---

## 5. Bosqichlar (har biridan keyin TO‘XTA)
1. `supabase init`, migratsiyalar (jadvallar, indekslar, view, trigger), RLS + RLS testlari (pgTAP yoki SQL skript: begona brigada ma’lumotini o‘qiy olmasligini tekshirish).
2. `auth-telegram` (Mini App + Login Widget), frontendda kirish oqimi.
3. `supabaseRepo` — obyektlar, odamlar, davomat (offline navbat bilan).
4. To‘lovlar, `fx-rate`, ish tugatish, arxiv.
5. `share_links` + `public-report` + `/h/:token`.
6. `bot` (webhook, /start, menyu tugmasi) + `reminders` + pg_cron.
7. Google kirish va `linkIdentity`.
8. GitHub Actions: `pnpm test` + `pnpm build` har PR’da; `supabase db push` va `supabase functions deploy` faqat `main` ga qo‘lda ishga tushiriladigan workflow orqali.
9. `README.md`: lokal ishga tushirish, env o‘zgaruvchilar ro‘yxati, deploy qadamlari.

### Env o‘zgaruvchilar
```
# apps/web/.env
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
VITE_DATA_SOURCE=supabase
VITE_BOT_USERNAME=

# supabase secrets
BOT_TOKEN=
BOT_WEBHOOK_SECRET=
WEB_APP_URL=
ALLOWED_ORIGINS=
```
