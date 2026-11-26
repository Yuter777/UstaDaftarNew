# Usta Daftar

Qurilish/pardoz brigadasi uchun davomat va hisob-kitob ilovasi (Telegram Mini App + veb).

## Tuzilma

```
apps/web/        Vue 3 + Vite + TS + Tailwind v4 + Pinia + vue-router + vue-i18n
packages/core/   sof TS: tiplar + hisob-kitob funksiyalari (Vitest)
design/          dizayn rasmlari
docs/            promptlar va qo‘lda qilinadigan ishlar
```

## Buyruqlar

Node 20+ va pnpm kerak (`corepack enable pnpm`).

```sh
pnpm install
pnpm dev          # apps/web — http://localhost:5173
pnpm test         # packages/core testlari
pnpm build        # core tip tekshiruvi + web build
pnpm lint         # ESLint
pnpm format       # Prettier
```

Ma’lumot manbasi: `apps/web/.env.local` da `VITE_DATA_SOURCE=mock|supabase` (namuna: `apps/web/.env.example`).

## Mock rejim (backend hali yo‘q)

- Ma’lumotlar brauzer `localStorage`’ida saqlanadi (`usta-daftar:mock:v1`). Namuna ma’lumot bugungi sanaga nisbatan yaratiladi.
- Namunani qayta tiklash: brauzer konsolida `localStorage.clear()` va sahifani yangilash.
- Telegramdan tashqarida `/kirish` ochiladi — mock rejimida istalgan tugma bilan kiriladi.
- Mock rejimi bo‘sh holatdan boshlanadi (namuna ma’lumot yo‘q) — hamma narsa shu brauzerning localStorage’ida saqlanadi.
- Ekranlar: telefon (<640px), planshet (≥640px, 2 ustun), desktop (≥1024px, chap menyu + 2–3 ustun).
- USD kursi mock’da qat’iy `11 980`.
