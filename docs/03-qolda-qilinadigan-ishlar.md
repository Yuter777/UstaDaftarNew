# Usta Daftar — o‘zingiz qo‘lda qiladigan ishlar

Bularni Claude Code qila olmaydi (akkaunt, parol, to‘lov yoki tasdiqlash kerak). Tartib bilan bajaring, belgilab boring.

---

## A. Boshlashdan oldin (1-promptgacha)

- [ ] **GitHub repo** oching: `usta-daftar` (private). Kompyuterga clone qiling.
- [ ] Kompyuterda bor bo‘lsin: **Node.js 20+**, **pnpm** (`npm i -g pnpm`), **Git**, **Claude Code**.
- [ ] Repoda `docs/` papka oching va 3 ta faylni tashlang: `01-frontend-prompt.md`, `02-backend-bot-prompt.md`, shu fayl.
- [ ] **Dizayn rasmlari**: dizayn kanvasidan 9 ta ekranni rasm qilib eksport qiling va repoga `design/` papkaga shunday nomlab qo‘ying:
  `01-obyektlar.png`, `02-yangi-obyekt.png`, `03-davomat.png`, `04-pul.png`, `05-pul-yozish.png`, `06-ish-tugadi.png`, `07-odamlar.png`, `08-link.png`, `09-profil.png`.
  (Claude Code rasmlarni o‘qiy oladi, lekin kanvas linkini ocha olmaydi.)
- [ ] Claude Code'ni repo papkasida oching va 1-promptni bering.

## B. Frontend tayyor bo‘lgach — tekshirish (siz o‘zingiz)

- [ ] Telefoningizda `pnpm dev --host` bilan oching (kompyuter va telefon bitta Wi-Fi'da).
- [ ] 4-bo‘limdagi namunaviy raqamlar ekranda to‘g‘ri chiqyaptimi (Ahmad qoladi 7 045 000 va h.k.).
- [ ] Qo‘lqop kiyib yoki bitta barmoq bilan davomat belgilab ko‘ring — katakchalar qulaymi?
- [ ] 1–2 ta tanish ustaga ko‘rsating: **hech narsa tushuntirmasdan** obyekt ochib, davomat belgilay oladimi? Qayerda to‘xtab qoldi — yozib oling.

## C. Telegram bot (2-promptdan oldin)

- [ ] Telegramda **@BotFather** → `/newbot` → nom: `Usta Daftar`, username: masalan `UstaDaftarBot`. **Tokenni** saqlang (hech kimga bermang, repoga yozmang).
- [ ] `/setdescription`, `/setabouttext`: 1 qator o‘zbekcha ("Ustalar uchun davomat va hisob daftari").
- [ ] `/setuserpic`: logotip (512×512).
- [ ] Sayt manzili tayyor bo‘lgach (E bo‘lim): `/setmenubutton` → Mini App URL; `/setdomain` → shu domen (Telegram Login Widget uchun).
- [ ] Xohlasangiz `/newapp` bilan Mini App’ni rasmiy ro‘yxatdan o‘tkazing (t.me/UstaDaftarBot/app ko‘rinishidagi link beradi).

## D. Supabase

- [ ] supabase.com'da yangi loyiha: nomi `usta-daftar`, region — **Frankfurt (eu-central-1)** (O‘zbekistonga yaqin). Database parolini saqlang.
- [ ] Project Settings → API'dan oling: **Project URL**, **anon key**, **service_role key** (service_role faqat serverda!).
- [ ] Kompyuterga **Supabase CLI** o‘rnating, `supabase login`, `supabase link --project-ref <ref>`.
- [ ] Database → Extensions: **pg_cron** va **pg_net** ni yoqing.
- [ ] Authentication → Providers: **Email** yoqilgan qolsin (ichki ishlatiladi), "Confirm email" o‘chiq.
- [ ] Authentication → Settings: **Allow manual linking** ni yoqing (Google ulash uchun).
- [ ] Secrets: `supabase secrets set BOT_TOKEN=... BOT_WEBHOOK_SECRET=<o‘zingiz o‘ylab toping, 32+ belgi> WEB_APP_URL=https://... ALLOWED_ORIGINS=https://...`

## E. Sayt (Vercel) va domen

- [ ] vercel.com → GitHub bilan kiring → repo'ni import qiling. **Root directory: `apps/web`**, framework: Vite.
- [ ] Environment Variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_DATA_SOURCE=supabase`, `VITE_BOT_USERNAME`.
- [ ] Domen (ixtiyoriy, lekin tavsiya): masalan `ustadaftar.uz` — .uz domenni akkreditlangan registrator orqali oling, keyin Vercel → Domains'ga ulang.
- [ ] Domen tayyor bo‘lgach: BotFather'da `/setmenubutton` va `/setdomain` (C bo‘lim), Supabase → Authentication → URL Configuration: **Site URL** va **Redirect URLs** ga domenni qo‘shing.

## F. Google bilan kirish

- [ ] console.cloud.google.com → yangi loyiha → **OAuth consent screen** (External, ilova nomi, logotip, email).
- [ ] Credentials → **OAuth client ID** (Web application). Authorized redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`.
- [ ] Client ID va Secret'ni Supabase → Authentication → Providers → **Google** ga kiriting.
- [ ] Saytda **Maxfiylik siyosati** sahifasi bo‘lishi kerak (Google so‘raydi) — Claude Code'dan oddiy sahifa yasab berishni so‘rang, matnini o‘zingiz tekshiring.

## G. Bot webhook va ishga tushirish

- [ ] `supabase functions deploy` dan keyin webhook o‘rnating (Claude Code aniq buyruqni beradi):
  `https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://<ref>.supabase.co/functions/v1/bot&secret_token=<BOT_WEBHOOK_SECRET>`
- [ ] Botga `/start` yozing → "Daftarni ochish" → ilova Telegram ichida ochilishi kerak.
- [ ] Eslatmalarni sinash: bugungi davomatni belgilamay qoldiring, 18:00 da xabar keladimi?
- [ ] Dollar kursi: Pul yozishda `$` tanlang — Markaziy bank kursi chiqyaptimi (cbu.uz dagi bilan solishtiring)?

## H. Birinchi foydalanuvchilar (eng muhim qism)

- [ ] 5–10 ta tanish usta/brigadirni toping. Har biriga **o‘zingiz borib** telefoniga ochib bering, birinchi obyektini birga kiriting.
- [ ] 1 hafta har kuni so‘rang: "Bugun belgiladingizmi? Nima noqulay bo‘ldi?" Javoblarni bitta joyga yozib boring.
- [ ] Shogirdlarga yuborilgan link ochilyaptimi, tushunarlimi — 2–3 ta shogirddan so‘rang.
- [ ] Har hafta oxirida eng ko‘p takrorlangan 3 ta shikoyatni Claude Code'ga vazifa qilib bering.

## I. Keyinroq (hozir shart emas)

- [ ] Pullik tarif paydo bo‘lganda: **Click / Payme** ulash uchun YaTT yoki MChJ, bank hisob raqami kerak bo‘ladi.
- [ ] IT Park rezidentligi haqida ma’lumot yig‘ish.
- [ ] Telegram guruhdan avtomatik davomat (bot guruhga admin qilib qo‘shiladi) — alohida prompt bilan.

---

### Xavfsizlik eslatmasi
- `BOT_TOKEN`, `service_role key`, Google Client Secret — **hech qachon** GitHub'ga, chatga yoki skrinshotga tushmasin.
- Agar token tasodifan chiqib ketsa: BotFather → `/revoke`, Supabase → keyni qayta yarating.
