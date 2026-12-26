export type RoleTag = 'usta' | 'shogird';
export type PayType = 'daily' | 'percent' | 'monthly' | 'piece';
export type Currency = 'UZS' | 'USD';
export type DayStatus = 'full' | 'half' | 'absent';
export type RateSource = 'cbu' | 'manual';

/** UZS uchun rateToUzs = 1. Hamma hisob UZS'ga o‘girib qilinadi: amount * rateToUzs. */
export interface Money {
  amount: number;
  currency: Currency;
  rateToUzs: number;
  rateSource: RateSource;
}

export interface Team {
  id: string;
  name: string;
}

export interface Worker {
  id: string;
  teamId: string;
  name: string;
  roleTag: RoleTag;
  phone?: string;
  defaultPayType: PayType;
  /** daily: so‘m/kun, monthly: so‘m/oy, percent: %, piece: 0 */
  defaultRate: number;
}

export interface ObjectWorker {
  objectId: string;
  workerId: string;
  payType: PayType;
  /** daily: so‘m/kun, monthly: so‘m/oy */
  rate: number;
  percent?: number;
  pieceAmount?: number;
  isHelper: boolean;
}

export interface Attendance {
  objectId: string;
  workerId: string;
  /** YYYY-MM-DD */
  date: string;
  status: DayStatus;
}

/**
 * Davomat tarixi: o‘tgan kundagi belgi o‘zgartirilganda yoziladi
 * (usta bilmay bosib yuborsa ham keyin ko‘rib, tuzatishi mumkin).
 */
export interface AttendanceChange {
  id: string;
  objectId: string;
  workerId: string;
  /** Qaysi kunning belgisi o‘zgardi (YYYY-MM-DD) */
  date: string;
  from: DayStatus | null;
  to: DayStatus | null;
  /** Qachon o‘zgartirildi (ISO) */
  changedAt: string;
}

export interface Payment {
  id: string;
  objectId: string;
  workerId?: string;
  /** out = ishchiga, in = mijozdan */
  direction: 'out' | 'in';
  money: Money;
  /** YYYY-MM-DD */
  paidAt: string;
}

export type SiteStatus = 'active' | 'finished';

/** Obyekt */
export interface Site {
  id: string;
  teamId: string;
  name: string;
  startDate: string;
  endDate?: string;
  status: SiteStatus;
  /** ISO datetime */
  finishedAt?: string;
  totalMode: 'sum' | 'm2';
  areaM2?: number;
  pricePerM2?: number;
  total?: Money;
  clientName?: string;
  clientPhone?: string;
  clientPromiseDate?: string;
}

export interface ShareLink {
  token: string;
  workerId: string;
  revoked: boolean;
  createdAt: string;
}
