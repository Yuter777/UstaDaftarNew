// Bot matnlari — qisqa; o‘zbek (lotin), ўзбек (кирилл), rus.
import type { LanguageCode } from 'grammy/types';
import type { Lang } from '../_shared/lang.ts';

export interface BotTexts {
  /** /start — daftari bor foydalanuvchi */
  start: string;
  /** /start — birinchi marta kirgan odam: ilova nima qilishi, 3 qadam */
  startNew: string;
  /** /qollanma — videoning izohi */
  guideCaption: string;
  open: string;
  hint: string;
  notifyTitle: string;
  notifyAttendance: (on: boolean) => string;
  notifyPromise: (on: boolean) => string;
  noProfile: string;
  saved: string;
  /** Saytga bot orqali kirish: so‘rov (qurilma, masalan «Chrome · Windows», bo‘sh bo‘lishi mumkin) */
  loginAsk: (device: string) => string;
  loginYes: string;
  loginNo: string;
  loginDone: string;
  loginCancelled: string;
  loginExpired: string;
  /** Fikr so‘rovi: ommaviy xabar va /fikr buyrug‘i */
  feedbackAsk: string;
  /** Fikr adminga yetkazilgach foydalanuvchiga */
  feedbackThanks: string;
  /** Yangiliklar videosining izohi (ommaviy xabar) */
  news: string;
  /** Android ilova fayli bilan: /app va ommaviy xabar */
  app: string;
  /** Fayl ketmasa — yuklab olish tugmasi */
  appDownload: string;
}

const mark = (on: boolean) => (on ? '✅' : '⬜️');
/** Qatorlarni yig‘ish (false — tushirib qoldiriladi) */
const lines = (...xs: (string | false)[]) => xs.filter((x) => x !== false).join('\n');

export const TEXTS: Record<Lang, BotTexts> = {
  uz: {
    start: 'Salom! Bu — Usta Daftar: davomat va hisob daftari.\nPastdagi tugmani bosing.',
    startNew: lines(
      'Assalomu alaykum! 👋',
      'Usta Daftar — brigadangiz uchun davomat va hisob daftari.',
      '',
      '1️⃣ Obyekt oching — ish joyi va u yerdagi odamlar',
      '2️⃣ Har kuni davomat belgilang — bitta bosish bilan',
      '3️⃣ Avans va to‘lovlarni yozing — kim qancha olishi o‘zi hisoblanadi',
      '',
      'Ro‘yxatdan o‘tish shart emas — pastdagi tugmani bosing 👇',
    ),
    guideCaption: lines(
      '🎬 Usta Daftar qanday ishlaydi: obyekt → davomat → pul hisobi.',
      'Boshlash uchun pastdagi tugmani bosing 👇',
    ),
    open: 'Daftarni ochish',
    hint: 'Daftar shu yerda ochiladi 👇',
    notifyTitle: 'Eslatmalar:',
    notifyAttendance: (on) => `${mark(on)} 18:00 — davomat`,
    notifyPromise: (on) => `${mark(on)} 09:00 — mijoz va’dasi`,
    noProfile: 'Avval daftarni bir marta oching.',
    saved: 'Saqlandi',
    loginAsk: (d) =>
      lines(
        'Usta Daftar saytiga kirasizmi?',
        !!d && `Qurilma: ${d}`,
        '',
        'Saytda «Telegram orqali kirish»ni o‘zingiz bosmagan bo‘lsangiz — «Yo‘q» ni bosing.',
      ),
    loginYes: '✅ Ha, kiraman',
    loginNo: 'Yo‘q',
    loginDone: '✅ Tasdiqlandi. Saytga qayting — daftar o‘zi ochiladi.',
    loginCancelled: 'Kirish bekor qilindi.',
    loginExpired: 'Bu havola eskirgan. Saytda «Telegram orqali kirish»ni qayta bosing.',
    feedbackAsk: lines(
      'Assalomu alaykum! 👋',
      'Usta Daftar’da nima noqulay yoki tushunarsiz bo‘ldi? Nima yetishmayapti?',
      '',
      'Shu yerga yozing yoki ovozli xabar yuboring 🎤 — har bir fikrni o‘qib, ilovani o‘zingiz uchun qulayroq qilamiz.',
      '',
      'Rahmat! 🙏',
    ),
    feedbackThanks: 'Rahmat! 🙏 Fikringiz yetib keldi — albatta ko‘rib chiqamiz.',
    news: lines(
      'Usta Daftar’da yangiliklar! 🔥',
      '',
      '✏️ Odamni o‘zgartirish: ismi, usta yoki shogird, qancha oladi',
      '🗑 Odam va obyektni o‘chirish',
      '📅 Obyekt nomi va boshlangan kunini o‘zgartirish',
      '➕ Odam qo‘shganda summa yozish shart emas',
      '✅ O‘tgan kun bosilsa — avval tanlov oynasi',
      '🕘 «Tarix» — davomatdagi o‘zgarishlar',
      '🔔 Aqlli eslatma — belgilagan bo‘lsangiz, bezovta qilmaydi',
      '',
      'Daftarni ochib ko‘ring 👇',
    ),
    app: lines(
      'Usta Daftar’ning Android ilovasi tayyor! 📱',
      '',
      'Google Play’da hozircha yo‘q — u yerga joylash pullik. Shuning uchun ilovani shu yerdan, Telegram’dan yuklab oling. Ilova bepul.',
      '',
      '1️⃣ Faylni yuklab, ustiga bosing',
      '2️⃣ Telefon so‘rasa, o‘rnatishga ruxsat bering',
      '3️⃣ «Telegram orqali kirish»ni bosing — daftaringiz o‘sha-o‘sha',
      '',
      'Android 8 va undan yangi telefonlar uchun. Keyin kerak bo‘lsa: /app',
    ),
    appDownload: 'Yuklab olish',
  },
  'uz-Cyrl': {
    start: 'Салом! Бу — Usta Daftar: давомат ва ҳисоб дафтари.\nПастдаги тугмани босинг.',
    startNew: lines(
      'Ассалому алайкум! 👋',
      'Usta Daftar — бригадангиз учун давомат ва ҳисоб дафтари.',
      '',
      '1️⃣ Объект очинг — иш жойи ва у ердаги одамлар',
      '2️⃣ Ҳар куни давомат белгиланг — битта босиш билан',
      '3️⃣ Аванс ва тўловларни ёзинг — ким қанча олиши ўзи ҳисобланади',
      '',
      'Рўйхатдан ўтиш шарт эмас — пастдаги тугмани босинг 👇',
    ),
    guideCaption: lines(
      '🎬 Usta Daftar қандай ишлайди: объект → давомат → пул ҳисоби.',
      'Бошлаш учун пастдаги тугмани босинг 👇',
    ),
    open: 'Дафтарни очиш',
    hint: 'Дафтар шу ерда очилади 👇',
    notifyTitle: 'Эслатмалар:',
    notifyAttendance: (on) => `${mark(on)} 18:00 — давомат`,
    notifyPromise: (on) => `${mark(on)} 09:00 — мижоз ваъдаси`,
    noProfile: 'Аввал дафтарни бир марта очинг.',
    saved: 'Сақланди',
    loginAsk: (d) =>
      lines(
        'Usta Daftar сайтига кирасизми?',
        !!d && `Қурилма: ${d}`,
        '',
        'Сайтда «Telegram орқали кириш»ни ўзингиз босмаган бўлсангиз — «Йўқ» ни босинг.',
      ),
    loginYes: '✅ Ҳа, кираман',
    loginNo: 'Йўқ',
    loginDone: '✅ Тасдиқланди. Сайтга қайтинг — дафтар ўзи очилади.',
    loginCancelled: 'Кириш бекор қилинди.',
    loginExpired: 'Бу ҳавола эскирган. Сайтда «Telegram орқали кириш»ни қайта босинг.',
    feedbackAsk: lines(
      'Ассалому алайкум! 👋',
      'Usta Daftar’да нима ноқулай ёки тушунарсиз бўлди? Нима етишмаяпти?',
      '',
      'Шу ерга ёзинг ёки овозли хабар юборинг 🎤 — ҳар бир фикрни ўқиб, иловани ўзингиз учун қулайроқ қиламиз.',
      '',
      'Раҳмат! 🙏',
    ),
    feedbackThanks: 'Раҳмат! 🙏 Фикрингиз етиб келди — албатта кўриб чиқамиз.',
    news: lines(
      'Usta Daftar’да янгиликлар! 🔥',
      '',
      '✏️ Одамни ўзгартириш: исми, уста ёки шогирд, қанча олади',
      '🗑 Одам ва объектни ўчириш',
      '📅 Объект номи ва бошланган кунини ўзгартириш',
      '➕ Одам қўшганда сумма ёзиш шарт эмас',
      '✅ Ўтган кун босилса — аввал танлов ойнаси',
      '🕘 «Тарих» — давоматдаги ўзгаришлар',
      '🔔 Ақлли эслатма — белгилаган бўлсангиз, безовта қилмайди',
      '',
      'Дафтарни очиб кўринг 👇',
    ),
    app: lines(
      'Usta Daftar’нинг Android иловаси тайёр! 📱',
      '',
      'Google Play’да ҳозирча йўқ — у ерга жойлаш пуллик. Шунинг учун иловани шу ердан, Telegram’дан юклаб олинг. Илова бепул.',
      '',
      '1️⃣ Файлни юклаб, устига босинг',
      '2️⃣ Телефон сўраса, ўрнатишга рухсат беринг',
      '3️⃣ «Telegram орқали кириш»ни босинг — дафтарингиз ўша-ўша',
      '',
      'Android 8 ва ундан янги телефонлар учун. Кейин керак бўлса: /app',
    ),
    appDownload: 'Юклаб олиш',
  },
  ru: {
    start: 'Здравствуйте! Это Usta Daftar — табель и расчёты для мастеров.\nНажмите кнопку ниже.',
    startNew: lines(
      'Здравствуйте! 👋',
      'Usta Daftar — табель и расчёты для вашей бригады.',
      '',
      '1️⃣ Откройте объект — место работы и люди на нём',
      '2️⃣ Отмечайте табель каждый день — одним нажатием',
      '3️⃣ Записывайте авансы и оплаты — кому сколько, посчитается само',
      '',
      'Регистрация не нужна — нажмите кнопку ниже 👇',
    ),
    guideCaption: lines(
      '🎬 Как работает Usta Daftar: объект → табель → расчёт денег (видео на узбекском).',
      'Чтобы начать, нажмите кнопку ниже 👇',
    ),
    open: 'Открыть дафтар',
    hint: 'Дафтар открывается здесь 👇',
    notifyTitle: 'Напоминания:',
    notifyAttendance: (on) => `${mark(on)} 18:00 — табель`,
    notifyPromise: (on) => `${mark(on)} 09:00 — обещание клиента`,
    noProfile: 'Сначала откройте дафтар один раз.',
    saved: 'Сохранено',
    loginAsk: (d) =>
      lines(
        'Войти на сайт Usta Daftar?',
        !!d && `Устройство: ${d}`,
        '',
        'Если вы не нажимали «Войти через Telegram» на сайте — нажмите «Нет».',
      ),
    loginYes: '✅ Да, войти',
    loginNo: 'Нет',
    loginDone: '✅ Подтверждено. Вернитесь на сайт — дафтар откроется сам.',
    loginCancelled: 'Вход отменён.',
    loginExpired: 'Ссылка устарела. Нажмите «Войти через Telegram» на сайте ещё раз.',
    feedbackAsk: lines(
      'Здравствуйте! 👋',
      'Что в Usta Daftar неудобно или непонятно? Чего не хватает?',
      '',
      'Напишите сюда или отправьте голосовое 🎤 — читаем каждый отзыв и делаем приложение удобнее для вас.',
      '',
      'Спасибо! 🙏',
    ),
    feedbackThanks: 'Спасибо! 🙏 Ваш отзыв получен — обязательно посмотрим.',
    news: lines(
      'Новое в Usta Daftar! 🔥',
      '',
      '✏️ Можно менять работника: имя, уста или шогирд, сколько получает',
      '🗑 Удаление работника и объекта',
      '📅 Можно менять название объекта и дату начала',
      '➕ При добавлении работника сумму можно не указывать',
      '✅ Прошлый день — сначала окно выбора, случайно не нажмёте',
      '🕘 «История» — изменения в табеле',
      '🔔 Умное напоминание — если уже отметили, не беспокоит',
      '',
      'Откройте дафтар 👇',
    ),
    app: lines(
      'Готово приложение Usta Daftar для Android! 📱',
      '',
      'В Google Play его пока нет — размещение там платное. Поэтому скачайте приложение прямо здесь, в Telegram. Оно бесплатное.',
      '',
      '1️⃣ Скачайте файл и нажмите на него',
      '2️⃣ Если телефон спросит — разрешите установку',
      '3️⃣ Нажмите «Войти через Telegram» — откроется ваш же дафтар',
      '',
      'Для Android 8 и новее. Понадобится позже: /app',
    ),
    appDownload: 'Скачать',
  },
};

/**
 * Bot profili (`/bot/setup` o‘rnatadi): buyruqlar, tavsif, menyu tugmasi.
 * Birinchisi — standart (til kodisiz); Telegram `language_code` krillni ajratmaydi, shuning uchun
 * o‘zbekcha faqat lotinda.
 */
export const SETUP: {
  languageCode?: LanguageCode;
  commands: { command: string; description: string }[];
  shortDescription: string;
  description: string;
  menuButton: string;
}[] = [
  {
    commands: [
      { command: 'start', description: 'Daftarni ochish' },
      { command: 'qollanma', description: 'Qanday ishlatish — video' },
      { command: 'app', description: 'Android ilovani yuklab olish' },
      { command: 'eslatmalar', description: 'Eslatmalarni yoqish / o‘chirish' },
      { command: 'fikr', description: 'Fikr yoki taklif yozish' },
    ],
    shortDescription: 'Ustalar uchun davomat va hisob daftari',
    description:
      'Usta Daftar — qurilish va pardoz brigadasi uchun davomat va hisob-kitob.\n' +
      'Obyektlar, odamlar, kunlik davomat, avans va to‘lovlar — hammasi bitta daftarda.\n\n' +
      '«Boshlash» tugmasini bosing.',
    menuButton: 'Daftar',
  },
  {
    languageCode: 'ru',
    commands: [
      { command: 'start', description: 'Открыть дафтар' },
      { command: 'qollanma', description: 'Как пользоваться — видео' },
      { command: 'app', description: 'Скачать приложение для Android' },
      { command: 'eslatmalar', description: 'Напоминания' },
      { command: 'fikr', description: 'Отзыв или предложение' },
    ],
    shortDescription: 'Табель и расчёты для мастеров',
    description:
      'Usta Daftar — табель и расчёты для строительной и отделочной бригады.\n' +
      'Объекты, люди, ежедневный табель, авансы и оплаты — всё в одном дафтаре.\n\n' +
      'Нажмите «Запустить».',
    menuButton: 'Daftar',
  },
];

/** Keyinroq: guruhda "keldim / kelmadim / ketaman" orqali avtomatik davomat */
export const features = {
  groupAttendance: false,
};
