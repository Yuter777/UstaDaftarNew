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
    auth-telegram/     Telegram initData / Login Widget → Supabase sessiya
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
| `/profile`, `/archive`      | Profil, arxiv                       |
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
- Brauzerda: Telegram Login Widget (popup) yoki Google.
- Yozishlar **optimistic** va **offline navbat** orqali: internet yo‘q bo‘lsa amal `localStorage`’da
  qoladi va internet qaytganda (yoki har 20 soniyada) yuboriladi. Oxirgi yuklangan ma’lumot ham
  saqlanadi — ilova internetsiz ham ochiladi.
- Ekranlar: telefon (<640px), planshet (≥640px), desktop (≥1024px).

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

| Nomi                     | Tavsif                                                                     |
| ------------------------ | -------------------------------------------------------------------------- |
| `VITE_DATA_SOURCE`       | `supabase`                                                                 |
| `VITE_SUPABASE_URL`      | `https://<ref>.supabase.co`                                                |
| `VITE_SUPABASE_ANON_KEY` | anon (publishable) kalit                                                   |
| `VITE_BOT_USERNAME`      | bot username, `@`siz                                                       |
| `VITE_BOT_ID`            | bot tokenining `:` gacha bo‘lgan raqami (maxfiy emas) — Login Widget uchun |

**Supabase secrets** (`supabase secrets set ...`). `SUPABASE_URL` va `SUPABASE_SERVICE_ROLE_KEY` avtomatik beriladi.

| Nomi                 | Tavsif                                                                      |
| -------------------- | --------------------------------------------------------------------------- |
| `BOT_TOKEN`          | @BotFather tokeni                                                           |
| `BOT_WEBHOOK_SECRET` | o‘zingiz o‘ylab topgan 32+ belgi (webhook himoyasi)                         |
| `WEB_APP_URL`        | sayt manzili, masalan `https://ustadaftar.uz`                               |
| `ALLOWED_ORIGINS`    | CORS: vergul bilan, masalan `https://ustadaftar.uz` (localhost doim ruxsat) |
| `CRON_SECRET`        | 32+ belgi; Vault’dagi `cron_secret` bilan bir xil                           |

**GitHub → Settings → Secrets (Actions)**, `production` environment: `SUPABASE_ACCESS_TOKEN`,
`SUPABASE_DB_PASSWORD`, `SUPABASE_PROJECT_REF`.

> Kalitlar hech qachon kodga yoki commitga yozilmaydi — faqat `.env*` (gitignore’da) va secrets.

## Deploy

1. **Supabase loyiha** (Frankfurt), Extensions: `pg_cron`, `pg_net`. Auth: Email yoqilgan,
   "Confirm email" o‘chiq, **Allow manual linking** yoqilgan. Google provider (Client ID/Secret).
   URL Configuration: Site URL va Redirect URLs ga sayt domeni (`https://ustadaftar.uz/**`).
2. **Secrets:**
   ```sh
   supabase link --project-ref <ref>
   supabase secrets set BOT_TOKEN=... BOT_WEBHOOK_SECRET=... WEB_APP_URL=https://... \
     ALLOWED_ORIGINS=https://... CRON_SECRET=...
   ```
3. **Migratsiya va function’lar:** GitHub → Actions → **Deploy (Supabase)** → Run workflow (`main`).
   Yoki qo‘lda: `supabase db push` va `supabase functions deploy <nom>`.
4. **Vault** (SQL Editor, bir marta) — pg_cron eslatmalari uchun:
   ```sql
   select vault.create_secret('https://<ref>.supabase.co', 'project_url');
   select vault.create_secret('<CRON_SECRET bilan bir xil>', 'cron_secret');
   ```
5. **Vercel:** repo import, Root directory `apps/web`, env o‘zgaruvchilar (yuqorida). `vercel.json`
   SPA yo‘llarini (`/share/:token` va h.k.) `index.html` ga yo‘naltiradi.
6. **Bot:**
   ```sh
   BOT_TOKEN=... WEB_APP_URL=https://ustadaftar.uz \
   WEBHOOK_URL=https://<ref>.supabase.co/functions/v1/bot BOT_WEBHOOK_SECRET=... \
   pnpm bot:setup
   ```
   Bu buyruqlar (`/start`, `/eslatmalar`), menyu tugmasi (Mini App) va webhook’ni o‘rnatadi.
   BotFather’da `/setdomain` → sayt domeni (Login Widget uchun).
7. **Tekshirish:** botga `/start` → "Daftarni ochish"; Pul yozishda `$` — cbu.uz kursi chiqishi;
   eslatmani qo‘lda sinash:
   ```sql
   select public.invoke_reminders('attendance');
   ```

## Xavfsizlik

- Hamma jadvalda RLS: foydalanuvchi faqat o‘z brigadasini ko‘radi; `anon` hech narsani o‘qiy olmaydi
  (`fx_rates` bundan mustasno). Ulashilgan link faqat `public-report` orqali, faqat shu odamning
  ma’lumoti bilan.
- `telegram_id` ni foydalanuvchi o‘zgartira olmaydi (faqat service role).
- Token chiqib ketsa: BotFather → `/revoke`, Supabase → kalitni yangilash, secrets’ni qayta o‘rnatish.

## Keyinroq

- Guruhdan avtomatik davomat (`bot/texts.ts` → `features.groupAttendance = false`).
- Yordamchi daftarchi (`team_members.role = 'editor'`) — sxemada joy bor.
