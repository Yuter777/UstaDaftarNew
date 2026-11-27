// Ulashilgan link hisobotini yig‘ish. Hisob `packages/core` bilan (web bilan bir xil).
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  settleSite,
  type Attendance,
  type ObjectWorker,
  type Payment,
  type RoleTag,
  type SettleRow,
  type Site,
} from '../../../packages/core/src/index.ts';

export const TOKEN_RE = /^[A-Za-z0-9_-]{22,64}$/;

/** apps/web/src/data/repo.ts dagi SharedView bilan bir xil shakl */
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

export function clientIp(req: Request): string {
  const xf = req.headers.get('x-forwarded-for');
  return (xf?.split(',')[0] ?? req.headers.get('x-real-ip') ?? 'unknown').trim();
}

/** IP xom holda saqlanmasin */
export async function hashKey(s: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(d).slice(0, 12), (b) => b.toString(16).padStart(2, '0')).join(
    '',
  );
}

// deno-lint-ignore no-explicit-any
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

const n = (v: unknown) => Number(v ?? 0);
const u = <T>(v: T | null | undefined) => (v === null ? undefined : v);

export const toSite = (r: Row): Site => ({
  id: r.id,
  teamId: r.team_id,
  name: r.name,
  startDate: r.start_date,
  endDate: u(r.end_date),
  status: r.status,
  finishedAt: u(r.finished_at),
  totalMode: r.total_mode,
  areaM2: r.area_m2 === null ? undefined : n(r.area_m2),
  pricePerM2: r.price_per_m2 === null ? undefined : n(r.price_per_m2),
  total:
    r.total_amount === null
      ? undefined
      : {
          amount: n(r.total_amount),
          currency: r.total_currency ?? 'UZS',
          rateToUzs: n(r.total_rate_to_uzs ?? 1),
          rateSource: r.total_rate_source ?? 'cbu',
        },
  overtimeRatePerHour: n(r.overtime_rate_per_hour),
});

export const toOw = (r: Row): ObjectWorker => ({
  objectId: r.site_id,
  workerId: r.worker_id,
  payType: r.pay_type,
  rate: n(r.rate),
  percent: r.percent === null ? undefined : n(r.percent),
  pieceAmount: r.piece_amount === null ? undefined : n(r.piece_amount),
  isHelper: r.is_helper,
});

export const toAtt = (r: Row): Attendance => ({
  objectId: r.site_id,
  workerId: r.worker_id,
  date: r.date,
  status: r.status,
  overtimeHours: n(r.overtime_hours),
});

export const toPay = (r: Row): Payment => ({
  id: r.id,
  objectId: r.site_id,
  workerId: u(r.worker_id),
  direction: r.direction,
  money: {
    amount: n(r.amount),
    currency: r.currency,
    rateToUzs: n(r.rate_to_uzs),
    rateSource: r.rate_source,
  },
  paidAt: r.paid_at,
});

/** Sof qism (test qilinadi): bitta odam uchun hisobot */
export function assembleView(
  worker: { id: string; name: string; role_tag: RoleTag },
  sites: Site[],
  ows: ObjectWorker[],
  att: Attendance[],
  pays: Payment[],
): SharedView {
  const shared = [...sites]
    .sort((a, b) => (a.startDate < b.startDate ? 1 : -1))
    .flatMap((site): SharedSite[] => {
      const s = settleSite(site, ows, att, pays);
      const row = s.rows.find((r) => r.workerId === worker.id);
      if (!row) return [];
      return [
        {
          id: site.id,
          name: site.name,
          startDate: site.startDate,
          endDate: site.endDate,
          status: site.status,
          row,
          attendance: att.filter((a) => a.objectId === site.id && a.workerId === worker.id),
          payments: pays.filter(
            (p) => p.objectId === site.id && p.workerId === worker.id && p.direction === 'out',
          ),
        },
      ];
    });
  return { worker: { id: worker.id, name: worker.name, roleTag: worker.role_tag }, sites: shared };
}

function ok<T>(r: { data: T | null; error: unknown }): T {
  if (r.error) throw r.error;
  return r.data as T;
}

/** PostgREST bir so‘rovda ko‘pi bilan 1000 qator beradi */
async function allBySites(db: SupabaseClient, table: string, siteIds: string[]): Promise<Row[]> {
  const out: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const rows = ok(
      await db
        .from(table)
        .select('*')
        .in('site_id', siteIds)
        .order('id')
        .range(from, from + 999),
    ) as Row[];
    out.push(...rows);
    if (rows.length < 1000) return out;
  }
}

export async function buildSharedView(
  db: SupabaseClient,
  token: string,
): Promise<SharedView | null> {
  const link = ok(
    await db
      .from('share_links')
      .select('worker_id, site_id, team_id')
      .eq('token', token)
      .eq('revoked', false)
      .maybeSingle(),
  ) as Row | null;
  if (!link) return null;

  const worker = ok(
    await db
      .from('workers')
      .select('id, name, role_tag, team_id')
      .eq('id', link.worker_id)
      .maybeSingle(),
  ) as Row | null;
  if (!worker || worker.team_id !== link.team_id) return null;

  // Odam qatnashgan obyektlar (link bitta obyektga cheklangan bo‘lishi mumkin)
  let swq = db.from('site_workers').select('site_id').eq('worker_id', worker.id);
  if (link.site_id) swq = swq.eq('site_id', link.site_id);
  const siteIds = [...new Set((ok(await swq) as Row[]).map((r) => r.site_id as string))];
  if (!siteIds.length) return assembleView(worker as never, [], [], [], []);

  // Hisob uchun obyektning hamma odamlari kerak (foiz ulushi), lekin javobga faqat shu odam chiqadi
  const [sites, ows, att, pays] = await Promise.all([
    db.from('sites').select('*').in('id', siteIds).eq('team_id', link.team_id),
    allBySites(db, 'site_workers', siteIds),
    allBySites(db, 'attendance', siteIds),
    allBySites(db, 'payments', siteIds),
  ]);
  return assembleView(
    worker as { id: string; name: string; role_tag: RoleTag },
    (ok(sites) as Row[]).map(toSite),
    ows.map(toOw),
    att.map(toAtt),
    pays.map(toPay),
  );
}
