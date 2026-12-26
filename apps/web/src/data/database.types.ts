/**
 * Supabase DB tiplari (`supabase gen types typescript` formatida).
 * Migratsiya o‘zgarsa qayta yarating:  pnpm gen:types
 * (supabase CLI loyihaga `supabase link` qilingan bo‘lishi kerak)
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Table<Row, Required extends keyof Row> = {
  Row: Row;
  Insert: Pick<Row, Required> & Partial<Omit<Row, Required>>;
  Update: Partial<Row>;
  Relationships: [];
};

type PayType = 'daily' | 'percent' | 'monthly' | 'piece';
type Ccy = 'UZS' | 'USD';
type RateSource = 'cbu' | 'manual';

export type ProfileRow = {
  id: string;
  telegram_id: number | null;
  telegram_username: string | null;
  full_name: string | null;
  phone: string | null;
  lang: 'uz' | 'uz-Cyrl' | 'ru';
  notify_attendance: boolean;
  notify_promise: boolean;
  created_at: string;
};

export type TeamRow = {
  id: string;
  name: string;
  owner_id: string;
  created_at: string;
};

export type TeamMemberRow = {
  team_id: string;
  user_id: string;
  role: 'owner' | 'editor';
  created_at: string;
};

export type WorkerRow = {
  id: string;
  team_id: string;
  name: string;
  phone: string | null;
  role_tag: 'usta' | 'shogird';
  default_pay_type: PayType;
  default_rate: number;
  archived: boolean;
  created_at: string;
};

export type SiteRow = {
  id: string;
  team_id: string;
  name: string;
  start_date: string;
  end_date: string | null;
  status: 'active' | 'finished';
  finished_at: string | null;
  total_mode: 'sum' | 'm2';
  area_m2: number | null;
  price_per_m2: number | null;
  total_amount: number | null;
  total_currency: Ccy | null;
  total_rate_to_uzs: number | null;
  total_rate_source: RateSource | null;
  client_name: string | null;
  client_phone: string | null;
  client_promise_date: string | null;
  created_at: string;
};

export type SiteWorkerRow = {
  id: string;
  site_id: string;
  worker_id: string;
  pay_type: PayType;
  rate: number;
  percent: number | null;
  piece_amount: number | null;
  is_helper: boolean;
  created_at: string;
};

export type AttendanceRow = {
  id: string;
  site_id: string;
  worker_id: string;
  date: string;
  status: 'full' | 'half' | 'absent';
  created_at: string;
};

export type PaymentRow = {
  id: string;
  team_id: string;
  site_id: string;
  worker_id: string | null;
  direction: 'out' | 'in';
  amount: number;
  currency: Ccy;
  rate_to_uzs: number;
  rate_source: RateSource;
  amount_uzs: number;
  paid_at: string;
  created_by: string | null;
  created_at: string;
};

/** Davomat tarixi (o‘tgan kun o‘zgarishlari) */
export type AttendanceChangeRow = {
  id: string;
  team_id: string;
  site_id: string;
  worker_id: string;
  date: string;
  old_status: 'full' | 'half' | 'absent' | null;
  new_status: 'full' | 'half' | 'absent' | null;
  changed_at: string;
  changed_by: string | null;
  created_at: string;
};

export type ShareLinkRow = {
  token: string;
  team_id: string;
  worker_id: string;
  site_id: string | null;
  revoked: boolean;
  created_at: string;
};

export type FxRateRow = {
  date: string;
  ccy: string;
  rate: number;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      profiles: Table<ProfileRow, 'id'>;
      teams: Table<TeamRow, 'owner_id'>;
      team_members: Table<TeamMemberRow, 'team_id' | 'user_id'>;
      workers: Table<WorkerRow, 'team_id' | 'name'>;
      sites: Table<SiteRow, 'team_id' | 'name' | 'start_date'>;
      site_workers: Table<SiteWorkerRow, 'site_id' | 'worker_id' | 'pay_type'>;
      attendance: Table<AttendanceRow, 'site_id' | 'worker_id' | 'date' | 'status'>;
      payments: {
        Row: PaymentRow;
        Insert: Pick<PaymentRow, 'team_id' | 'site_id' | 'direction' | 'amount'> &
          Partial<Omit<PaymentRow, 'team_id' | 'site_id' | 'direction' | 'amount' | 'amount_uzs'>>;
        Update: Partial<Omit<PaymentRow, 'amount_uzs'>>;
        Relationships: [];
      };
      share_links: Table<ShareLinkRow, 'team_id' | 'worker_id'>;
      attendance_changes: Table<AttendanceChangeRow, 'team_id' | 'site_id' | 'worker_id' | 'date'>;
      fx_rates: Table<FxRateRow, 'date' | 'ccy' | 'rate'>;
    };
    Views: {
      sites_view: {
        Row: SiteRow & { is_archived: boolean };
        Relationships: [];
      };
    };
    Functions: {
      is_team_member: { Args: { p_team_id: string }; Returns: boolean };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
