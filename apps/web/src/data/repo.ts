import type {
  Attendance,
  AttendanceChange,
  ObjectWorker,
  Payment,
  RoleTag,
  SettleRow,
  ShareLink,
  Site,
  Team,
  Worker,
} from '@usta/core';
import type { Locale } from '@/i18n';

export type AuthProvider = 'telegram' | 'google';

export interface SignInOptions {
  /**
   * Saytda Telegram bilan kirish botda tasdiqlanadi: havola tayyor bo‘lganda chaqiriladi
   * (sahifa «Telegram’ni ochish» tugmasi va kutish holatini ko‘rsatadi).
   */
  onBotLink?: (url: string, resumed: boolean) => void;
  /** Kutishni bekor qilish */
  signal?: AbortSignal;
}

export interface Session {
  userId: string;
  teamId: string;
  name: string;
  provider: AuthProvider;
  telegram?: { username?: string; phone?: string };
  googleLinked: boolean;
  /** Profildagi til (bot va eslatmalar shu tilda) */
  lang?: Locale;
}

export interface TeamData {
  team: Team;
  workers: Worker[];
  sites: Site[];
  objectWorkers: ObjectWorker[];
  attendance: Attendance[];
  payments: Payment[];
  links: ShareLink[];
  /**
   * Davomati hali yuklanmagan obyektlar (eski tugaganlar; trafikni tejash uchun).
   * Kerak bo‘lganda `Repo.loadAttendance` bilan olinadi. Yo‘q bo‘lsa — hammasi yuklangan.
   */
  deferredSiteIds?: string[];
}

/** Ulashilgan link (faqat ko‘rish) — faqat shu odamga tegishli maydonlar */
export interface SharedSite {
  id: string;
  name: string;
  startDate: string;
  endDate?: string;
  status: Site['status'];
  row: SettleRow;
  attendance: Attendance[];
  payments: Payment[];
}

export interface SharedView {
  worker: { id: string; name: string; roleTag: RoleTag };
  sites: SharedSite[];
}

/**
 * Ma'lumot qatlami interfeysi. Komponentlar unga to‘g‘ridan-to‘g‘ri murojaat qilmaydi —
 * faqat Pinia store orqali.
 */
export interface Repo {
  // --- kirish ---
  getSession(): Promise<Session | null>;
  signIn(provider: AuthProvider, opts?: SignInOptions): Promise<Session>;
  signOut(): Promise<void>;
  linkGoogle(): Promise<Session>;
  /** Profil tilini saqlash */
  saveLang(lang: Locale): Promise<void>;

  // --- o‘qish ---
  /** Eski tugagan obyektlar davomatisiz (`TeamData.deferredSiteIds`) */
  loadTeamData(): Promise<TeamData>;
  /** Android: telefondagi nusxa darhol ko‘rsatiladi, yangisi fonda yuklanadi. Yo‘q bo‘lsa — null */
  cachedTeamData?(): TeamData | null;
  /** Hali serverga yuborilmagan o‘zgarishlarni yuborib ko‘rish; qolganlari soni */
  flushPending?(): Promise<number>;
  /** Berilgan obyektlarning butun davomati (kutilayotgan oflayn o‘zgarishlar bilan) */
  loadAttendance(siteIds: readonly string[]): Promise<Attendance[]>;

  // --- yozish (upsert) ---
  saveTeam(team: Team): Promise<void>;
  saveWorker(worker: Worker): Promise<void>;
  /** Odamni butunlay o‘chirish (uning davomati, to‘lovlari, obyektlardagi o‘rni ham) */
  deleteWorker(id: string): Promise<void>;
  saveSite(site: Site): Promise<void>;
  /** Obyektni butunlay o‘chirish (davomati, to‘lovlari ham) */
  deleteSite(id: string): Promise<void>;
  saveObjectWorker(ow: ObjectWorker): Promise<void>;
  deleteObjectWorker(objectId: string, workerId: string): Promise<void>;
  saveAttendance(a: Attendance): Promise<void>;
  deleteAttendance(objectId: string, workerId: string, date: string): Promise<void>;
  savePayment(p: Payment): Promise<void>;
  deletePayment(id: string): Promise<void>;

  // --- davomat tarixi ---
  saveAttendanceChange(c: AttendanceChange): Promise<void>;
  /** Obyektning davomat tarixi (yangisi birinchi), kutilayotgan oflayn yozuvlar bilan */
  loadAttendanceChanges(siteId: string): Promise<AttendanceChange[]>;

  // --- ulashish ---
  createShareLink(workerId: string): Promise<ShareLink>;
  revokeShareLinks(workerId: string): Promise<void>;
  /** Ommaviy: login shart emas */
  getSharedView(token: string): Promise<SharedView | null>;
}
