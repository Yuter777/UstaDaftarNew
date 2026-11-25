import { useI18n } from 'vue-i18n';
import {
  formatCompact,
  formatDayMonth,
  formatMoney,
  parseIsoDate,
  weekdayIndex,
  type Currency,
} from '@usta/core';

const WD_LONG = {
  uz: ['Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba', 'Yakshanba'],
  ru: ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'],
};
const WD_SHORT = {
  uz: ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'],
  ru: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'],
};
const MONTH = {
  uz: [
    'yanvar',
    'fevral',
    'mart',
    'aprel',
    'may',
    'iyun',
    'iyul',
    'avgust',
    'sentabr',
    'oktabr',
    'noyabr',
    'dekabr',
  ],
  ru: [
    'январь',
    'февраль',
    'март',
    'апрель',
    'май',
    'июнь',
    'июль',
    'август',
    'сентябрь',
    'октябрь',
    'ноябрь',
    'декабрь',
  ],
};
const MONTH_GEN = {
  uz: MONTH.uz,
  ru: [
    'января',
    'февраля',
    'марта',
    'апреля',
    'мая',
    'июня',
    'июля',
    'августа',
    'сентября',
    'октября',
    'ноября',
    'декабря',
  ],
};

type L = 'uz' | 'ru';

/** Raqam/sana formatlash (joriy til bo‘yicha) */
export function useFmt() {
  const { locale, t } = useI18n();
  const l = (): L => (locale.value === 'ru' ? 'ru' : 'uz');

  return {
    /** `2 150 000` yoki `$1 250.50` */
    money: (n: number, currency: Currency = 'UZS') => formatMoney(n, currency),
    /** `550 000 so‘m` */
    moneyWithUnit: (n: number) => `${formatMoney(n)} ${t('common.som')}`,
    /** `24 mln` */
    compact: (n: number) => formatCompact(n, { mln: t('common.mln'), ming: t('common.ming') }),
    dm: (iso: string) => formatDayMonth(iso),
    dmy: (iso: string) => formatDayMonth(iso, true),
    weekdayShort: (iso: string) => WD_SHORT[l()][weekdayIndex(iso)] ?? '',
    weekdayShortByIndex: (i: number) => WD_SHORT[l()][i] ?? '',
    /** "Chorshanba, 14 yanvar" */
    longDate: (iso: string) => {
      const d = parseIsoDate(iso);
      return `${WD_LONG[l()][weekdayIndex(iso)]}, ${d.getDate()} ${MONTH_GEN[l()][d.getMonth()]}`;
    },
    /** "14 yanvar" */
    dayMonthName: (iso: string) => {
      const d = parseIsoDate(iso);
      return `${d.getDate()} ${MONTH_GEN[l()][d.getMonth()]}`;
    },
    /** "yanvar 2026" */
    monthYear: (iso: string) => {
      const d = parseIsoDate(iso);
      return `${MONTH[l()][d.getMonth()]} ${d.getFullYear()}`;
    },
    monthName: (iso: string) => MONTH[l()][parseIsoDate(iso).getMonth()] ?? '',
    /** "12 – 18 yanvar" yoki "29 dekabr – 4 yanvar" */
    weekRange: (from: string, to: string) => {
      const a = parseIsoDate(from);
      const b = parseIsoDate(to);
      const m = MONTH_GEN[l()];
      if (a.getMonth() === b.getMonth())
        return `${a.getDate()} – ${b.getDate()} ${m[b.getMonth()]}`;
      return `${a.getDate()} ${m[a.getMonth()]} – ${b.getDate()} ${m[b.getMonth()]}`;
    },
    /** "14 kun", "10 kun + 2 soat", "½ kun" */
    days: (n: number, overtime = 0) => {
      const d = Number.isInteger(n) ? String(n) : String(n).replace('.', ',');
      const base = t('common.nDays', { n: d });
      return overtime > 0 ? `${base} + ${t('common.nHours', { n: overtime })}` : base;
    },
  };
}
