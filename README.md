# Usta Daftar

Qurilish/pardoz brigadasi uchun davomat va hisob-kitob ilovasi (Telegram Mini App + veb).

## Tuzilma

```
apps/web/              Vue 3 + Vite + TS + Tailwind v4 + Pinia + vue-router + vue-i18n → Vercel
packages/core/         sof TS: tiplar + hisob-kitob (web va edge function’lar ikkalasi ishlatadi)
supabase/
  migrations/          jadvallar, RLS, rate limit, eslatmalar + pg_cron
  tests/               pgTAP testlari (RLS, rate limit, eslatmalar)
  functions/
    auth-telegram/     Telegram: Mini App initData / saytga bot orqali kirish → Supabase sessiya
    bot/               Telegram bot webhook (grammY)
    fx-rate/           Markaziy bank USD kursi (fx_rates keshi bilan)
    public-report/     /share/:token uchun ommaviy hisobot (faqat o‘qish, 30 so‘rov/daqiqa/IP)
    reminders/         pg_cron chaqiradi: 18:00 davomat, 09:00 mijoz va’dasi
scripts/               bot sozlash (buyruqlar, menyu tugmasi, webhook)
design/ docs/          dizayn rasmlari, promptlar, qo‘lda qilinadigan ishlar
```

## Buyruqlar

Node 22+ va pnpm kerak (`corepack enable pnpm`). Edge function’lar uchun Deno 2 va Supabase CLI.

```sh
pnpm install
pnpm dev              # apps/web — http://localhost:5173
pnpm test             # core + web (offline navbat) testlari
pnpm build            # core tip tekshiruvi + web build
pnpm lint / pnpm format
pnpm test:functions   # Deno: edge function testlari
pnpm test:db          # pgTAP (lokal Supabase yoqilgan bo‘lishi kerak)
pnpm gen:types        # Supabase tiplari → apps/web/src/data/database.generated.ts
pnpm bot:setup        # bot buyruqlari, menyu tugmasi, webhook (pastga qarang)
```

## Yo‘llar (URL)

Hammasi bitta joyda: `apps/web/src/router/paths.ts`.

| Yo‘l                        | Sahifa                              |
| --------------------------- | ----------------------------------- |
| `/`                         | Obyektlar                           |
| `/sites/new`                | Yangi obyekt                        |
| `/sites/:id` (`?tab=money`) | Obyekt: davomat / pul               |
| `/sites/:id/finish`         | Ish tugadi                          |
| `/people`, `/people/:id`    | Odamlar, odam sahifasi              |
| `/profile`                  | Profil                              |
| `/share/:token`             | Shogirdga yuborilgan link (ommaviy) |
| `/login`                    | Kirish                              |
| `/privacy.html`             | Maxfiylik siyosati (statik)         |

## Shriftlar (responsiv)

Shrift o‘lchamlari fluid: `text-18` = dizayndagi 18px, 430px va kengroq ekranda aynan shu,
torroq telefonda ekranga mos kichrayadi (`apps/web/src/styles/tokens.css`, `--fs-*`).
Qat’iy `text-[18px]` ishlatmang.

## Ma’lumot manbasi

`apps/web/.env.local` da `VITE_DATA_SOURCE=mock|supabase` (namuna: `apps/web/.env.example`).

### Mock rejim (backendsiz)

- Ma’lumotlar brauzer `localStorage`’ida, bo‘sh holatdan boshlanadi. Tozalash: konsolda `localStorage.clear()`.
- Telegramdan tashqarida `/login` ochiladi — istalgan tugma bilan kiriladi. USD kursi qat’iy `11 980`.

### Supabase rejim

- Telegram ichida avtomatik kirish (`initData` → `auth-telegram` → `verifyOtp`).
- Brauzerda: Telegram (bot orqali tasdiqlash, raqam kiritilmaydi) yoki Google.
- Yozishlar **optimistic** va **offline navbat** orqali: internet yo‘q bo‘lsa amal `localStorage`’da
  qoladi va internet qaytganda (yoki har 20 soniyada) yuboriladi. Oxirgi yuklangan ma’lumot ham
  saqlanadi — ilova internetsiz ham ochiladi.
- Ekranlar: telefon (<640px), planshet (≥640px), desktop (≥1024px).

## Android ilova

`apps/web` ning o‘zi, [Capacitor](https://capacitorjs.com) bilan native qobiqda (`apps/web/android`).
Hamma fayllar (shrift ham) ilova ichida — internetsiz ochiladi. Kirish faqat Telegram orqali.

- `import.meta.env.MODE === 'android'` → `isNative` (`src/lib/native.ts`); saytda plaginlar yuklanmaydi.
- Yozuvlar oflayn navbatda, ma’lumot nusxasi telefonda (`src/data/localCache.ts`): eski obyektlar davomati va davomat tarixi ham.
- Internet qaytganda navbat yuboriladi va hammasi qayta yuklanadi; qolgan yozuvlar soni tepada ko‘rinadi.
- Internet shart: birinchi kirish, shogirdga **yangi** link yaratish, yangi dollar kursi.

Kerak: JDK 21 va Android SDK (platform 37). Sozlama: `apps/web/.env.android.local`
(`VITE_DATA_SOURCE`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).

```sh
pnpm --filter @usta/web build:android          # web qism + cap sync
cd apps/web/android && ./gradlew assembleRelease   # APK: app/build/outputs/apk/release/
```

Imzo: `apps/web/android/keystore.properties` (`storeFile`, `storePassword`, `keyAlias`; git’da yo‘q).
Kalit yo‘qolsa, o‘rnatilgan ilovani yangilab bo‘lmaydi — nusxasini saqlang. Har yangi versiyada
`app/build.gradle` dagi `versionCode` oshiriladi.

Tarqatish: APK `apps/web/public/app/UstaDaftar.apk` ga qo‘yiladi, bot uni `/app` buyrug‘ida yuboradi
(`supabase/functions/bot/index.ts` → `APP_APK.version`).

## Lokal backend (ixtiyoriy, Docker kerak)

```sh
supabase start                 # Postgres + Auth + Edge runtime
supabase db reset              # migratsiyalar + seed
supabase test db               # pgTAP
supabase functions serve --env-file supabase/.env.local
```

`supabase/.env.local` (commit qilinmaydi):

```
BOT_TOKEN=...
BOT_WEBHOOK_SECRET=...
WEB_APP_URL=http://localhost:5173
ALLOWED_ORIGINS=http://localhost:5173
CRON_SECRET=...
```

## Muhit o‘zgaruvchilari

**apps/web** (Vercel → Environment Variables):

| Nomi                     | Tavsif                                                                    |
| ------------------------ | ------------------------------------------------------------------------- |
| `VITE_DATA_SOURCE`       | `supabase`                                                                |
| `VITE_SUPABASE_URL`      | `https://<ref>.supabase.co`                                               |
| `VITE_SUPABASE_ANON_KEY` | anon (publishable) kalit                                                  |
| `VITE_BOT_USERNAME`      | ixtiyoriy, standart `Usta_Daftar_Bot` (link sahifasidagi «Daftar ochish») |

**Supabase secrets** (Dashboard → Edge Functions → Secrets yoki `supabase secrets set ...`).
`SUPABASE_URL` va `SUPABASE_SERVICE_ROLE_KEY` avtomatik beriladi. **Majburiysi faqat `BOT_TOKEN`** —
qolganlari berilmasa xavfsiz standart qiymat ishlatiladi (`supabase/functions/_shared/config.ts`).

| Nomi                 | Majburiy | Berilmasa                                                                   |
| -------------------- | -------- | --------------------------------------------------------------------------- |
| `BOT_TOKEN`          | ha       | — (@BotFather tokeni)                                                       |
| `WEB_APP_URL`        | yo‘q     | `https://usta-daftar-new.vercel.app`                                        |
| `ALLOWED_ORIGINS`    | yo‘q     | faqat `WEB_APP_URL` origin’i (+ localhost); qo‘shimcha domen — vergul bilan |
| `BOT_WEBHOOK_SECRET` | yo‘q     | `BOT_TOKEN`’dan sha256 bilan hosil qilinadi                                 |
| `CRON_SECRET`        | yo‘q     | Vault’dagi `cron_secret` (migratsiya o‘zi tasodifiy yaratadi)               |

**GitHub → Settings → Secrets (Actions)**, `production` environment: `SUPABASE_ACCESS_TOKEN`,
`SUPABASE_DB_PASSWORD`, `SUPABASE_PROJECT_REF`.

> Kalitlar hech qachon kodga yoki commitga yozilmaydi — faqat `.env*` (gitignore’da) va secrets.

## Deploy

1. **Supabase loyiha** (Frankfurt), Extensions: `pg_cron`, `pg_net`. Auth: Email yoqilgan,
   "Confirm email" o‘chiq, **Allow manual linking** yoqilgan. Google provider (Client ID/Secret).
   URL Configuration: Site URL va Redirect URLs ga sayt domeni (`https://ustadaftar.uz/**`).
2. **Secret:** Dashboard → Edge Functions → Secrets → `BOT_TOKEN` (yoki
   `supabase secrets set BOT_TOKEN=...`). Boshqa domen bo‘lsa `WEB_APP_URL` ham.
3. **Migratsiya va function’lar:** GitHub → Actions → **Deploy (Supabase)** → Run workflow (`main`).
   Yoki qo‘lda: `supabase db push` va `supabase functions deploy <nom>`.
4. **Vault** (SQL Editor, bir marta) — pg_cron uchun loyiha manzili (`cron_secret`’ni
   `20261129000100_bot_autosetup` migratsiyasi o‘zi yaratadi):
   ```sql
   select vault.create_secret('https://<ref>.supabase.co', 'project_url');
   ```
5. **Vercel:** repo import, Root directory `apps/web`, env o‘zgaruvchilar (yuqorida). `vercel.json`
   SPA yo‘llarini (`/share/:token` va h.k.) `index.html` ga yo‘naltiradi.
6. **Bot — o‘zi sozlanadi.** pg_cron har 10 daqiqada `bot/setup` ni chaqiradi: webhook joyida
   bo‘lmasa (yoki token almashtirilgan bo‘lsa) webhook, buyruqlar (`/start`, `/eslatmalar`), menyu
   tugmasi (Mini App) va tavsifni o‘rnatadi. Darhol kerak bo‘lsa (SQL Editor):
   ```sql
   select public.invoke_bot_setup(true);   -- true = baribir qayta o‘rnatish
   select status_code, content from net._http_response order by id desc limit 1;
   ```
   **Saytga Telegram bilan kirish** (Telegram’dan tashqarida) — bot orqali, telefon raqamsiz:
   sayt `auth-telegram { mode: 'bot-start' }` → `t.me/<bot>?start=login_<token>` → botda
   «✅ Ha, kiraman» → sayt `bot-poll` bilan sessiya oladi (`login_requests`, 5 daqiqa, bir marta).
   Qo‘lda variant ham bor: `pnpm bot:setup` (`scripts/set-bot-commands.ts`).
7. **Tekshirish:** botga `/start` → "Daftarni ochish"; Pul yozishda `$` — cbu.uz kursi chiqishi;
   eslatmani qo‘lda sinash:
   ```sql
   select public.invoke_reminders('attendance');
   ```

## Analitika

Alohida admin panel — repo `usta-daftar-analytics` (Next.js, Vercel). Ma’lumotni
`analytics_report(p_key, p_days)` RPC’dan oladi (migratsiya `20261213000100_analytics`):

- **Kirishlar** — ilova har ochilganda `track_visit` (`apps/web/src/lib/visits.ts`): kuniga bitta
  qator har qurilma uchun (`app_visits`). Faqat yo‘l shabloni (`/sites/:id`), referrer domeni,
  manba (telegram / web / pwa), qurilma turi yoziladi.
- **Bot** — har bir yangilanishda `track_bot_user` (`bot_users`): /start manbasi, xabarlar soni,
  botni bloklaganlar (`my_chat_member`). Login tokeni saqlanmaydi.
- **Kalit** — bazada faqat sha256 (`analytics_keys`); kalitning o‘zi faqat panelning Vercel
  env’ida (`ANALYTICS_KEY`).

## Xavfsizlik

- Hamma jadvalda RLS: foydalanuvchi faqat o‘z brigadasini ko‘radi; `anon` hech narsani o‘qiy olmaydi
  (`fx_rates` bundan mustasno). Ulashilgan link faqat `public-report` orqali, faqat shu odamning
  ma’lumoti bilan.
- `telegram_id` ni foydalanuvchi o‘zgartira olmaydi (faqat service role).
- Token chiqib ketsa: BotFather → `/revoke`, Supabase → kalitni yangilash, secrets’ni qayta o‘rnatish.

## Keyinroq

- Guruhdan avtomatik davomat (`bot/texts.ts` → `features.groupAttendance = false`).
- Yordamchi daftarchi (`team_members.role = 'editor'`) — sxemada joy bor.
