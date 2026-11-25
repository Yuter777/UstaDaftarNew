# Usta Daftar — Frontend (Claude Code uchun prompt)

> Bu faylni repoga `docs/01-frontend-prompt.md` qilib qo‘ying va Claude Code'ga yozing:
> **"docs/01-frontend-prompt.md ni o‘qi va 1-bosqichdan boshla. Har bosqich oxirida to‘xtab, nima qilganingni qisqa yoz."**
> Dizayn rasmlari `design/` papkasida (01-obyektlar.png … 09-profil.png) — ularni ham o‘qisin.

---

## 0. Loyiha haqida (kontekst)

**Usta Daftar** — qurilish/pardoz ustalari brigadasi uchun juda oddiy davomat va hisob-kitob ilovasi.

- Ilovani **bitta odam** yuritadi: brigadir yoki usta ("daftar yurituvchi").
- U obyekt ochadi, unga odamlarni biriktiradi, har kuni davomat belgilaydi, kimga qancha pul berganini yozadi.
- Shogird va ustalar ilovaga **kirmaydi**. Ularga **link** yuboriladi (Telegram lichka yoki guruhga), link ochilganda faqat o‘sha odamning kunlari, hisobi va olgan pullari ko‘rinadi (faqat ko‘rish).
- Ilova **Telegram Mini App** sifatida ochiladi, lekin oddiy brauzerda ham ishlaydi (bir xil veb-sayt).
- Foydalanuvchilar — ustalar: ko‘p o‘qishni, ko‘p yozishni yoqtirmaydi. **Tugmalar katta, matn kam, hamma narsa 1–2 bosishda.**

### Asosiy qoidalar (buzilmasin)
1. Matn kam. Har bir ekranda bitta asosiy harakat (katta to‘q sariq tugma).
2. Touch target ≥ 44px, asosiy tugmalar 54–58px balandlikda.
3. Raqamlar bo‘sh joy bilan: `2 150 000` (minglik ajratuvchi — oddiy bo‘sh joy).
4. Til: o‘zbek (lotin) asosiy, rus tili ikkinchi. Barcha matnlar `vue-i18n` orqali. O‘zbekcha apostroflar: `o‘`, `g‘` (U+2018), tutuq belgisi `’` (U+2019).
5. Mobil birinchi (390px). Desktopda markazda `max-width: 480px` ustun.

---

## 1. Texnologiyalar

- **Monorepo** (pnpm workspaces). Bu prompt faqat `apps/web` va `packages/core` uchun.
  ```
  usta-daftar/
    apps/web/            ← Vue ilova (shu prompt)
    packages/core/       ← sof TS: hisob-kitob funksiyalari + tiplar (shu prompt)
    supabase/            ← keyingi prompt (02-backend-bot-prompt.md)
    design/              ← dizayn rasmlari
    docs/
  ```
- `apps/web`: **Vue 3 + Vite + TypeScript (strict) + Tailwind CSS v4 + Pinia + vue-router + vue-i18n**.
- Testlar: **Vitest** (`packages/core` uchun majburiy).
- Telegram: `https://telegram.org/js/telegram-web-app.js` skripti, `window.Telegram.WebApp` ustidan kichik wrapper (`src/lib/telegram.ts`): `ready()`, `expand()`, `setHeaderColor('#F4F2EE')`, `BackButton`, `HapticFeedback.impactOccurred('light')` davomat bosilganda. Telegramdan tashqarida wrapper jim ishlasin (xato bermasin).
- Excel: **exceljs** (brauzerda fayl yasash).
- Ikonkalar: `lucide-vue-next` (stroke 2–2.5). Emoji ishlatilmaydi.
- Shrift: **Inter** (400–800), Google Fonts.

### Ma’lumot qatlami (muhim!)
Backend hali yo‘q. Shuning uchun:
- `src/data/repo.ts` — **interfeys** (`Repo`): barcha o‘qish/yozish metodlari.
- `src/data/mockRepo.ts` — **mock** amalga oshirish: localStorage’da saqlaydi, boshlang‘ich namuna ma’lumot bilan (pastdagi "Namuna ma’lumot").
- `src/data/supabaseRepo.ts` — hozircha bo‘sh, keyingi promptda to‘ldiriladi.
- Qaysi biri ishlashi `VITE_DATA_SOURCE=mock|supabase` bilan tanlanadi.
- Komponentlar hech qachon to‘g‘ridan-to‘g‘ri localStorage yoki Supabase’ga murojaat qilmaydi — faqat Pinia store → Repo.

---

## 2. Dizayn tizimi (tokenlar)

`apps/web/src/styles/tokens.css` da CSS o‘zgaruvchilar + Tailwind `@theme`:

| Token | Qiymat | Ishlatilishi |
|---|---|---|
| `--bg` | `#F4F2EE` | sahifa foni |
| `--surface` | `#FFFFFF` | kartochkalar |
| `--border` | `#E7E2DA` | karta chegarasi |
| `--border-strong` | `#D6D0C6` | input, ikkinchi darajali tugma |
| `--text` | `#1C1A17` | asosiy matn, qora tugmalar, "Usta" tegi foni |
| `--muted` | `#57534E` | yordamchi matn (oq fonda 7:1) |
| `--accent` | `#C2410C` | asosiy tugma (to‘q sariq), bugungi kun |
| `--accent-soft` | `#FFF7ED` / `#FFEDD5` | tanlangan variant foni |
| `--accent-text` | `#9A3412` | accent-soft ustidagi matn |
| `--ok` | `#15803D` | "keldi" katagi (oq ✓) |
| `--ok-soft` / `--ok-text` | `#DCFCE7` / `#166534` | "Bugun 4/5" belgisi |
| `--half-bg` / `--half-text` / `--half-border` | `#FEF3C7` / `#92400E` / `#F59E0B` | "yarim kun" |
| `--absent-bg` / `--absent-text` | `#D6D3D1` / `#292524` | "kelmadi" |
| `--dark-card` / `--highlight` | `#1C1A17` / `#FDBA74` | qora xulosa kartasi, unda qoladigan summa |

- Radius: input/kichik tugma 10–12px, karta 16–20px, bottom sheet 26px (faqat tepasi).
- Teglar: **Usta** = qora fon, oq matn; **Shogird** = `#E7E2DA` fon, qora matn. Boshqa teg yo‘q.
- Soyalar deyarli yo‘q (faqat suzuvchi "+ Yangi obyekt" tugmasida).
- Gradient, emoji, chap tomonda rangli chiziqli kartalar — **yo‘q**.

### Umumiy komponentlar (`src/components/ui/`)
`BigButton` (primary to‘q sariq / dark qora / dashed), `Segmented` (2–3 variant, kulrang fon ichida oq tanlangan), `Chip` (tanlanadigan dumaloq), `Tag` (Usta/Shogird), `MoneyText` (formatlash + valyuta), `BottomSheet` (qorong‘i fon, pastdan chiqadi, yopish tugmasi), `TopBar` (orqaga + sarlavha + kichik pastki matn), `BottomNav` (3 ta: Obyektlar, Odamlar, Profil), `EmptyState`.

---

## 3. Ekranlar (dizayn rasmlariga qarang)

Marshrutlar:
```
/                      Obyektlar (bosh sahifa)
/obyekt/yangi          Yangi obyekt
/obyekt/:id            Obyekt → tab: Davomat | Pul   (?tab=pul)
/obyekt/:id/tugatish   Ish tugadi
/odamlar               Odamlar
/profil                Profil
/arxiv                 Arxiv (tugagan obyektlar)
/h/:token              Ulashilgan link (ommaviy, login shart emas, BottomNav yo‘q)
/kirish                Kirish (Telegramdan tashqarida ochilganda)
```

### 3.1 Obyektlar `/`
- Yuqorida: sana ("Chorshanba, 14 yanvar"), sarlavha "Obyektlar", o‘ngda avatar.
- Segmented: **Faol · N** | **Tugagan · N** (tugagan = holati `finished`, 2 kundan oshmagan).
- Kartochka: nomi, "02.01 dan · 12 kun", o‘ngda holat belgisi: `Bugun 4/5` (yashil) yoki `Belgilanmagan` (sariq). Pastda 3–5 ta avatar (bosh harf; Usta — qora, Shogird — kulrang) va **Davomat →** to‘q sariq tugma. Kartaning hammasi bosiladi.
- Mijoz qarzi bo‘lsa, kartada kichik qator: `Mijoz qarzi 9 mln` (accent-text).
- O‘ng pastda suzuvchi qora tugma **+ Yangi obyekt**.
- BottomNav.

### 3.2 Yangi obyekt `/obyekt/yangi`
- Maydonlar: **Obyekt nomi**, **Ish boshlangan kun** (bugun default, sana tanlagich).
- **Kim boradi?** — brigadadagi hamma odamlar ro‘yxati. Har qatorda: katta checkbox, ism, teg (Usta/Shogird), o‘ngda **to‘lov turi chipi** ("Foiz · 50%", "Kunlik · 150 000").
- Chip bosilganda BottomSheet: "**Temur qanday ishlaydi?**" — katta variantlar: **Kunlik** (summa/kun), **Foiz** (obyekt summasidan %). Pastroqda kichikroq: **Oylik**, **Ishbay**. Tanlangach summa yoki % kiritiladi (raqamli klaviatura).
- Default: odamning oxirgi ishlatilgan turi/stavkasi avtomatik qo‘yiladi.
- **+ Yangi odam** (dashed tugma): ism + Usta/Shogird (2 ta katta tugma) + to‘lov turi. Saqlangach ro‘yxatga tanlangan holda qo‘shiladi.
- Ixtiyoriy, yig‘ilgan bo‘lim: "Mijoz" — ism, telefon.
- Pastda: **Obyektni ochish** → `/obyekt/:id`.
- Validatsiya: kamida 1 kishi; foizlar yig‘indisi 100% dan oshsa ogohlantirish (bloklamaydi).

### 3.3 Obyekt → Davomat
- TopBar: obyekt nomi + "02.01.2026 dan boshlangan".
- Segmented: **Davomat** | **Pul**.
- Hafta almashtirgich: `‹ 12 – 18 yanvar ›` va o‘ngda `Hafta | Oy`.
- **Hafta ko‘rinishi**: chapda ism (88px) + teg, o‘ngda 7 ta katak (34×44px, gap 4). Ustun sarlavhasi: `Du 12`… bugungi kun to‘q sariq fonda.
  - Katakka bosish: `bo‘sh → ✓ keldi → ½ yarim kun → ✕ kelmadi → bo‘sh`. Har bosishda haptic. Darhol saqlanadi (optimistic).
  - Kelajak kunlar bosilmaydi (xira). Obyekt boshlanishidan oldingi kunlar ham.
  - Kech qolgan soat bo‘lsa katak burchagida qora kichik belgi `+2`.
- **Oy ko‘rinishi**: 7 ustunli kalendar, har kun ichida kichik nuqtalar/raqam (kelganlar soni). Kun bosilsa — o‘sha kunning ro‘yxati BottomSheet’da (katta ✓ ½ ✕ tugmalar bilan).
- Ekran **hech qachon buzilmasin**: ish qancha davom etishini bilmaymiz — faqat hafta/oy almashtiriladi, gorizontal scroll yo‘q.
- **Bugun kech qolganlar** kartasi: har bir odam uchun chip, bosilganda `+` → `1 soat` → `2 soat` → `3 soat` → `0`.
- **Odam qo‘shish (yordamga, 1 kunga)** — dashed tugma. Boshqa obyektdagi yoki yangi odamni tanlash, **teg: Usta yoki Shogird**, **kunlik summa** kiritiladi. U jadvalda oddiy qator bo‘lib chiqadi (faqat ishlagan kunlari bilan). Alohida "yordamchi" tegi **yo‘q** (ichkarida `isHelper=true` saqlanadi).
- Pastda: **Ish tugadi** (qora, katta) + Excel ikonkasi (davomat jadvalini yuklab olish).

### 3.4 Obyekt → Pul
- Tepada qora karta: **Mijozdan olindi** `15 000 000 / 24 mln`, `Qarz 9 000 000` (highlight), progress chiziq, o‘ng burchakda **Va’da: 20.01** belgisi (agar mijoz va’da bergan sana kiritilgan bo‘lsa). Karta bosilsa → Pul yozish, "Mijozdan oldim" rejimida. Uzoq bosilsa yoki ⋯ → "Va’da sanasini qo‘yish" (sana tanlash).
- Obyekt summasi hali kiritilmagan bo‘lsa karta o‘rnida: "Obyekt summasi kiritilmagan" + kichik "Kiritish" tugmasi.
- **Kunlik/oylik/ishbay ishlaydiganlar** kartalari: ism + teg, `10 kun + 2 soat · 150 000 / kun`, `Hisob 1 550 000 · Oldi 1 000 000`, o‘ngda katta **Qoladi 550 000** (to‘q sariq) yoki `To‘landi ✓` (yashil). O‘ng chetda Telegram "yuborish" ikonkasi → ulashish linki.
- **Foizga ishlaydiganlar** sarlavhasi ostida: `50% · ish tugagach hisoblanadi`, o‘ngda **Oldi 3 000 000**. Agar dollarda olgan bo‘lsa pastda kichik qator: `$200 (1$ = 11 980) + 604 000`.
- Pastda katta tugma **+ Pul yozish**.

### 3.5 Pul yozish (BottomSheet, iloji boricha sodda)
1. Yuqorida Segmented: **Ishchiga berdim** | **Mijozdan oldim** + yopish ✕.
2. "Ishchiga berdim": obyektdagi odamlar chiplar ko‘rinishida (bitta tanlanadi; Pul ekranidagi kartadan ochilsa o‘sha odam oldindan tanlangan).
   "Mijozdan oldim": `Mijoz qarzi 9 000 000` qatori.
3. Katta summa maydoni (to‘q sariq ramka, 30px raqam) + ichida valyuta almashtirgich **so‘m | $**.
4. Tez tugmalar: so‘mda `+100 ming` `+500 ming` `+1 mln`, dollarda `+$50` `+$100` `+$500`, va `C` (tozalash).
5. Dollar tanlansa qator: **1 $ = 11 980 so‘m** · "Markaziy bank, bugun · = 1 198 000 so‘m" + **O‘zgartirish** tugmasi (kursni qo‘lda kiritish; kiritilgandan keyin "Qo‘lda kiritildi" deb yoziladi). Kurs qiymati shu to‘lov yozuvida saqlanadi (keyin kurs o‘zgarsa ham eski hisob buzilmaydi).
6. Pastda kichik qator: `Temurga qoladi 550 000 → 50 000` (yoki `Qarz qoladi …`).
7. **Saqlash** (katta). Sana default bugun; kichik "Bugun" yozuviga bosib o‘zgartirsa bo‘ladi. Ixtiyoriy izoh maydoni yo‘q (keyinroq).
- "Avans/oylik" turini tanlash **yo‘q** — hammasi oddiy "berildi" yozuvi.
- Yozuvni o‘chirish/tahrirlash: Pul ekranida odam kartasi bosilsa — uning to‘lovlar tarixi (sana, summa, valyuta), har birida chapga surib o‘chirish.

### 3.6 Ish tugadi `/obyekt/:id/tugatish`
- **Ish vaqti**: `02.01 → 18.01.2026` — tugash sanasi = **oxirgi davomat belgilangan kun** (avtomatik), bosib o‘zgartirsa bo‘ladi. O‘ngda `14 kun`.
- **Obyekt summasi**: Segmented `m² × narx` | `Umumiy summa`, valyuta `so‘m | $` (dollarda bo‘lsa kurs qatori, 3.5 dagi kabi). m² rejimida: `200` × `120 000` → **Jami 24 000 000**.
- Pastida: `Mijoz to‘ladi 15 mln · Qarz 9 000 000`.
- **1. Kunlik ishlaganlar** (kunlik + oylik + ishbay + yordamga kelganlar): har biri qator, oxirida `Ayriladi − 3 910 000`. Ishbay odam uchun summa shu yerda qo‘lda kiritiladi.
- **2. Qolgani foizga** (to‘q sariq ramka): `20 090 000`, har bir foizchi: `Ahmad · 50% → 10 045 000`.
- Foizchi yo‘q bo‘lsa 2-blok ko‘rinmaydi va "Brigadaga qoladi: …" ko‘rsatiladi.
- **Tasdiqlash** → obyekt `finished`, pastida "2 kundan keyin arxivga o‘tadi". Tasdiqlangandan keyin ham 2 kun ichida "Qayta ochish" mumkin.

### 3.7 Odamlar `/odamlar`
- Sarlavha + **+ Odam**. Filtr chiplar: `Hammasi · 7`, `Usta · 4`, `Shogird · 3`.
- Qator: avatar, ism + teg, qaysi obyektda (yoki "Bugun bo‘sh"), o‘ngda `Qoladi 550 000` (barcha faol obyektlar bo‘yicha jami), Telegram yuborish ikonkasi.
- Qator bosilsa: odam sahifasi — ism/teg/telefon tahrirlash, obyektlar bo‘yicha hisob, to‘lovlar tarixi, "Linkni yuborish", "Linkni bekor qilish".

### 3.8 Ulashilgan link `/h/:token` (ommaviy)
- Login so‘ramaydi. Yuqorida `USTA DAFTAR` va "Faqat ko‘rish uchun".
- Ism + teg, `Yunusobod, 4-kvartal · yanvar 2026` (oy almashtirgich).
- Qora karta: **Sizga qoladi 550 000 so‘m**, ostida 3 ustun: Ishladi / Hisoblandi / Oldi.
- **Qachon kelgan** — oy kalendari: yashil = keldi, kulrang = kelmadi, yarim = sariq, `+2` = kech qoldi, bugungi kun ramkada.
- **Olgan pullari** ro‘yxati: `05.01 · 500 000` (dollar bo‘lsa `$100`).
- Bir odamning bir nechta obyekti bo‘lsa — tepada obyekt chiplari.
- Ulashish: Telegram ichida `WebApp.openTelegramLink('https://t.me/share/url?url=...&text=...')`, tashqarida `navigator.share`, bo‘lmasa nusxa olish.

### 3.9 Profil `/profil`
- Qora karta: brigada nomi, "7 kishi · 3 faol obyekt".
- **Kirish**: Telegram (ulangan ✓, telefon/username), Google (**Ulash** tugmasi → keyingi promptda ishlaydi, hozir mock).
- **Excel yuklab olish**: "Oylik hisobot" (oy tanlanadi), "Obyekt smetasi" (obyekt tanlanadi).
- **Arxiv** → `/arxiv`. **Til**: O‘zbekcha / Русский.
- "Guruhdan avto-davomat" — `Tez orada` belgisi bilan (bosilmaydi).

### 3.10 Kirish `/kirish`
- Faqat Telegramdan tashqarida ochilganda: logo, "Telegram orqali kirish" (katta), "Google orqali kirish". Hozircha mock: bosilganda namuna foydalanuvchi bilan kiradi.

---

## 4. Hisob-kitob logikasi (`packages/core`) — eng muhim qism

Sof TypeScript, hech qanday UI/DB bog‘liqligi yo‘q, **har bir funksiyaga Vitest testi** (pastdagi namunaviy raqamlar test bo‘lib yozilsin).

### Tiplar
```ts
type RoleTag = 'usta' | 'shogird';
type PayType = 'daily' | 'percent' | 'monthly' | 'piece';
type Currency = 'UZS' | 'USD';
type DayStatus = 'full' | 'half' | 'absent';

interface Money { amount: number; currency: Currency; rateToUzs: number; rateSource: 'cbu' | 'manual' }
// UZS uchun rateToUzs = 1. Hamma hisob UZS'ga o‘girib qilinadi: amount * rateToUzs.

interface Worker { id; teamId; name; roleTag: RoleTag; phone?; defaultPayType: PayType; defaultRate: number }
interface ObjectWorker { objectId; workerId; payType: PayType; rate: number /* daily: so‘m/kun, monthly: so‘m/oy */; percent?: number; pieceAmount?: number; isHelper: boolean }
interface Attendance { objectId; workerId; date: string /* YYYY-MM-DD */; status: DayStatus; overtimeHours: number /* 0..6 */ }
interface Payment { id; objectId; workerId?: string; direction: 'out' | 'in' /* out = ishchiga, in = mijozdan */; money: Money; paidAt: string }
interface Site /* obyekt */ { id; teamId; name; startDate; endDate?; status: 'active'|'finished'; finishedAt?; totalMode: 'sum'|'m2'; areaM2?; pricePerM2?; total?: Money; overtimeRatePerHour: number; clientName?; clientPhone?; clientPromiseDate? }
```

### Qoidalar
1. **Ishlagan kun**: `full = 1`, `half = 0.5`, `absent = 0`.
2. **Kech qolish**: `overtimeHours × site.overtimeRatePerHour` (default: kunlik stavka / 8, obyektda o‘zgartirsa bo‘ladi).
3. **Kunlik**: `days × rate + overtime`.
4. **Oylik**: `rate / 26 × days + overtime` (26 — oydagi ish kuni, `WORK_DAYS_PER_MONTH` konstanta).
5. **Ishbay**: `pieceAmount` (ish tugaganda qo‘lda kiritiladi; ungacha 0 va "ish tugagach").
6. **Foiz**: faqat obyekt summasi bor bo‘lganda:
   `pool = totalUzs − Σ(kunlik + oylik + ishbay hisoblari)`; har bir foizchi `pool × percent / 100`. Foizlar yig‘indisi ≠ 100 bo‘lsa natija baribir hisoblanadi, `warnings` ga yoziladi; qolgan qism "brigadaga qoladi".
   Ish tugamaguncha foizchilar uchun `earned = null` ("ish tugagach").
7. **Olgan**: `Σ payment.out.money → UZS` (har yozuvning o‘z kursi bilan).
8. **Qoladi**: `earned − paid` (manfiy bo‘lsa "ortiqcha berilgan" deb ko‘rsatiladi).
9. **Mijoz qarzi**: `totalUzs − Σ payment.in → UZS`.
10. **Tugash sanasi (default)**: obyektdagi eng oxirgi `full|half` davomat sanasi.
11. **Arxiv**: `status = 'finished'` va `finishedAt` dan 2 kun o‘tgan → arxivda ko‘rinadi.
12. Yaxlitlash: so‘m butun songa (`Math.round`), dollar 2 xonagacha.

### Asosiy funksiyalar
`workedDays()`, `overtimeTotal()`, `earnedFor(objectWorker, attendance[], site)`, `settleSite(site, objectWorkers[], attendance[], payments[]) → { rows: [...], pool, unallocated, clientPaid, clientDebt, warnings }`, `balanceForWorker(workerId, sites…)`, `defaultEndDate()`, `toUzs(money)`, `formatMoney(n, currency)` (`2 150 000`, `$1 250.50`).

### Test uchun namunaviy holat (natijalar aynan shunday chiqishi kerak)
Obyekt "Yunusobod, 4-kvartal", 02.01–18.01.2026, m² rejimi: 200 × 120 000 = **24 000 000**. Kech qolish soatiga 25 000.
- Temur (shogird, kunlik 150 000): 14 kun + 2 soat → **2 150 000**
- Jasur (shogird, kunlik 120 000): 13 kun → **1 560 000**
- Bekzod (usta, yordamga, kunlik 200 000): 1 kun → **200 000**
- Ayriladi **3 910 000**, pool **20 090 000**
- Ahmad (usta, 50%) → **10 045 000**; Sobit (usta, 50%) → **10 045 000**
- To‘lovlar: Ahmad $200 (kurs 11 980) + 604 000 = **3 000 000**; Sobit 2 000 000; Temur 1 000 000; Jasur 800 000; Bekzod 200 000
- Qoladi: Ahmad **7 045 000**, Sobit **8 045 000**, Temur **1 150 000**, Jasur **760 000**, Bekzod **0**
- Mijozdan olindi 15 000 000 → qarz **9 000 000**

---

## 5. Valyuta kursi
- `src/lib/fx.ts`: `getUsdRate(date?) → { rate, date, source: 'cbu' }`.
- Mock rejimda qat’iy `11 980` qaytaradi. Supabase rejimida `fx-rate` edge function’dan oladi (keyingi prompt; brauzerdan to‘g‘ridan-to‘g‘ri cbu.uz'ga so‘rov **yubormang** — CORS).
- Kurs kuniga bir marta keshlanadi (Pinia + localStorage).

## 6. Excel
`src/lib/excel.ts` (exceljs):
- **Obyekt smetasi**: varaqlar — `Davomat` (qatorlar = odamlar, ustunlar = sanalar, ✓/½/✕, oxirida jami kun va kech soat), `Hisob` (ism, teg, turi, stavka, kun, hisob, olgan, qoladi), `To‘lovlar` (sana, kim, summa, valyuta, kurs, so‘mda), `Mijoz` (summa, olingan, qarz).
- **Oylik hisobot**: tanlangan oy bo‘yicha hamma obyektlar.
- Sarlavha qatori qalin, raqam formati `# ##0`, ustun kengligi avtomatik. Fayl nomi: `UstaDaftar_<obyekt>_<sana>.xlsx`.

## 7. Namuna ma’lumot (mockRepo seed)
Brigada "Mening brigadam". Odamlar: Ahmad (usta), Sobit (usta), Dilshod (usta), Bekzod (usta), Temur (shogird), Jasur (shogird), Odil (shogird). Obyektlar: "Yunusobod, 4-kvartal" (02.01 dan, yuqoridagi to‘lovlar bilan), "Chilonzor, hovli uy" (10.01 dan), "Sergeli, ofis" (13.01 dan). Bugungi sana sifatida tizim sanasini ishlating, seed sanalarini shunga nisbatan siljiting.

---

## 8. Ish bosqichlari (har bosqichdan keyin TO‘XTA va hisobot ber)
1. Monorepo, pnpm workspaces, `apps/web` (Vite+Vue+TS+Tailwind v4+Pinia+router+i18n), `packages/core` (Vitest). ESLint + Prettier. `pnpm dev`, `pnpm test`, `pnpm build` ishlasin.
2. `packages/core`: tiplar + hisob funksiyalari + **4-bo‘limdagi namunaviy testlar o‘tsin**.
3. Tokenlar, UI komponentlar, Telegram wrapper, Repo interfeysi + mockRepo + seed.
4. Obyektlar, Yangi obyekt.
5. Davomat (hafta + oy), kech qolish, odam qo‘shish.
6. Pul, Pul yozish (valyuta, kurs), to‘lovlar tarixi.
7. Ish tugadi, arxiv.
8. Odamlar, odam sahifasi, ulashilgan link `/h/:token` (mock token).
9. Profil, Excel, til almashtirish (uz/ru), kirish sahifasi.
10. Sayqal: bo‘sh holatlar, yuklanish skeletlari, xato xabarlari (qisqa: "Internet yo‘q. Qayta urinib ko‘ring"), 360px va 430px kenglikda tekshirish, Lighthouse mobil ≥ 90.

### Har bosqichda
- Har bir ekranni `design/` dagi rasm bilan solishtir.
- Matnni ko‘paytirma: dizayndagidan ko‘p yozuv qo‘shma.
- Yangi kutubxona qo‘shishdan oldin sababini yoz.
- Har bosqich oxirida commit: `feat(web): ...` ko‘rinishida.
