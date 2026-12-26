import type { SupabaseClient } from '@supabase/supabase-js';
import { toIsoDate, type Attendance, type AttendanceChange } from '@usta/core';
import { supabase } from '@/lib/supabase';
import { splitByArchive } from './attendanceScope';
import type { AttendanceChangeRow, AttendanceRow, Database } from './database.types';
import {
  attendanceChangeFromRow,
  attendanceChangeToRow,
  attendanceFromRow,
  attendanceToRow,
  linkFromRow,
  objectWorkerFromRow,
  objectWorkerToRow,
  paymentFromRow,
  paymentToRow,
  siteFromRow,
  siteToRow,
  teamFromRow,
  workerFromRow,
  workerToRow,
} from './mappers';
import {
  applyAttendanceOp,
  applyOp,
  createQueue,
  opRefs,
  type OfflineQueue,
  type Op,
} from './offlineQueue';
import type { Repo, SharedView, TeamData } from './repo';
import * as auth from './supabaseAuth';

const QUEUE_KEY = 'usta-daftar:queue:v1';
const SNAPSHOT_KEY = 'usta-daftar:snapshot:v1';
const PAGE = 1000;

/** Server/tarmoq xatosi: status 0 = tarmoq yo‘q */
export class DbError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'DbError';
  }
}

export function isTransient(e: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  if (e instanceof DbError) {
    const s = e.status;
    return s === 0 || s === 401 || s === 408 || s === 429 || s >= 500;
  }
  // fetch TypeError va boshqa kutilmagan xatolar — tarmoq deb hisoblaymiz
  return e instanceof TypeError;
}

type Res = { error: { code?: string; message: string } | null; status: number };

function check(r: Res): void {
  if (r.error) throw new DbError(r.status, r.error.code ?? '', r.error.message);
}

/** Jadval hali yaratilmagan (migratsiya qo‘llanmagan) — tarix ixtiyoriy, ilova ishlayveradi */
const MISSING_TABLE = new Set(['42P01', 'PGRST205']);
/** Shu id bilan yozuv allaqachon bor (oldingi urinish yetib borgan) */
const DUPLICATE = '23505';

function db(): SupabaseClient<Database> {
  return supabase() as unknown as SupabaseClient<Database>;
}

/** PostgREST bir so‘rovda ko‘pi bilan 1000 qator beradi — sahifalab o‘qiymiz */
async function paged<T>(
  page: (from: number, to: number) => PromiseLike<Res & { data: unknown }>,
): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const r = await page(from, from + PAGE - 1);
    check(r);
    const rows = (r.data ?? []) as T[];
    out.push(...rows);
    if (rows.length < PAGE) return out;
  }
}

function fetchAll<T>(table: keyof Database['public']['Tables'], orderBy: string): Promise<T[]> {
  return paged<T>((from, to) => db().from(table).select('*').order(orderBy).range(from, to));
}

/** Davomatdan faqat kerakli ustunlar (id, created_at kerak emas — trafik ~2 baravar kam) */
const ATT_COLUMNS = 'site_id,worker_id,date,status';
type AttRow = Pick<AttendanceRow, 'site_id' | 'worker_id' | 'date' | 'status'>;
/** `in.(...)` URL’i juda uzun bo‘lib ketmasin */
const SITES_PER_REQUEST = 100;

async function fetchAttendance(siteIds: readonly string[]): Promise<Attendance[]> {
  const out: Attendance[] = [];
  for (let i = 0; i < siteIds.length; i += SITES_PER_REQUEST) {
    const ids = siteIds.slice(i, i + SITES_PER_REQUEST);
    const rows = await paged<AttRow>((from, to) =>
      db()
        .from('attendance')
        .select(ATT_COLUMNS)
        .in('site_id', ids)
        // (site_id, worker_id, date) unique indeksi bilan bir xil tartib — barqaror sahifalash
        .order('site_id')
        .order('worker_id')
        .order('date')
        .range(from, to),
    );
    out.push(...rows.map(attendanceFromRow));
  }
  return out;
}

async function exec(op: Op): Promise<void> {
  const d = db();
  switch (op.kind) {
    case 'team':
      return check(await d.from('teams').update({ name: op.team.name }).eq('id', op.team.id));
    case 'worker':
      return check(await d.from('workers').upsert(workerToRow(op.worker)));
    case 'workerDel':
      return check(await d.from('workers').delete().eq('id', op.id));
    case 'site':
      return check(await d.from('sites').upsert(siteToRow(op.site)));
    case 'siteDel':
      return check(await d.from('sites').delete().eq('id', op.id));
    case 'ow':
      return check(
        await d
          .from('site_workers')
          .upsert(objectWorkerToRow(op.ow), { onConflict: 'site_id,worker_id' }),
      );
    case 'owDel':
      return check(
        await d
          .from('site_workers')
          .delete()
          .eq('site_id', op.objectId)
          .eq('worker_id', op.workerId),
      );
    case 'att':
      return check(
        await d
          .from('attendance')
          .upsert(attendanceToRow(op.att), { onConflict: 'site_id,worker_id,date' }),
      );
    case 'attDel':
      return check(
        await d
          .from('attendance')
          .delete()
          .eq('site_id', op.objectId)
          .eq('worker_id', op.workerId)
          .eq('date', op.date),
      );
    case 'pay':
      return check(await d.from('payments').upsert(paymentToRow(op.payment, op.teamId)));
    case 'payDel':
      return check(await d.from('payments').delete().eq('id', op.id));
    case 'revoke':
      return check(
        await d
          .from('share_links')
          .update({ revoked: true })
          .eq('worker_id', op.workerId)
          .eq('revoked', false),
      );
    case 'attChange': {
      const r = await d
        .from('attendance_changes')
        .insert(attendanceChangeToRow(op.change, op.teamId));
      const code = r.error?.code ?? '';
      if (MISSING_TABLE.has(code) || code === DUPLICATE) return;
      return check(r);
    }
  }
}

function readSnapshot(userId: string): TeamData | null {
  try {
    const raw = localStorage.getItem(SNAPSHOT_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as { userId: string; data: TeamData };
    return s.userId === userId ? s.data : null;
  } catch {
    return null;
  }
}

function writeSnapshot(userId: string, data: TeamData): void {
  try {
    localStorage.setItem(SNAPSHOT_KEY, JSON.stringify({ userId, data }));
  } catch {
    // joy yetmasa — oflayn nusxasiz ishlaymiz
  }
}

async function fetchTeamData(teamId: string): Promise<TeamData> {
  const [teamRes, workers, siteRows, ows, pays, links] = await Promise.all([
    db().from('teams').select('*').eq('id', teamId).single(),
    fetchAll<Database['public']['Tables']['workers']['Row']>('workers', 'created_at'),
    fetchAll<Database['public']['Tables']['sites']['Row']>('sites', 'created_at'),
    fetchAll<Database['public']['Tables']['site_workers']['Row']>('site_workers', 'created_at'),
    fetchAll<Database['public']['Tables']['payments']['Row']>('payments', 'created_at'),
    fetchAll<Database['public']['Tables']['share_links']['Row']>('share_links', 'created_at'),
  ]);
  check(teamRes);
  // RLS faqat o‘z brigadani beradi; bir nechta brigada bo‘lsa (keyin) — team_id bo‘yicha
  const sites = siteRows.filter((s) => s.team_id === teamId).map(siteFromRow);
  const siteIds = new Set(sites.map((s) => s.id));
  // Davomat — eng katta jadval: arxivdagi obyektlarniki kerak bo‘lganda olinadi
  const { now, later } = splitByArchive(sites, toIsoDate(new Date()));
  return {
    team: teamFromRow(teamRes.data!),
    workers: workers.filter((w) => w.team_id === teamId && !w.archived).map(workerFromRow),
    sites,
    objectWorkers: ows.filter((o) => siteIds.has(o.site_id)).map(objectWorkerFromRow),
    attendance: await fetchAttendance(now),
    payments: pays.filter((p) => p.team_id === teamId).map(paymentFromRow),
    links: links.filter((l) => l.team_id === teamId).map(linkFromRow),
    deferredSiteIds: later,
  };
}

const byNewest = (a: AttendanceChange, b: AttendanceChange) =>
  a.changedAt < b.changedAt ? 1 : a.changedAt > b.changedAt ? -1 : 0;

export function createSupabaseRepo(): Repo {
  let queue: OfflineQueue | null = null;

  function q(): OfflineQueue {
    if (queue) return queue;
    queue = createQueue({
      storage: localStorage,
      key: QUEUE_KEY,
      exec,
      isTransient,
      onDropped: (op, e) => {
        console.warn('sync: amal tashlandi', op, e);
        window.dispatchEvent(new CustomEvent('usta:sync-dropped'));
      },
    });
    // Internet qaytganda / ilovaga qaytilganda / har 20 soniyada qayta yuborish
    const retry = () => {
      if (queue?.pending().length) void queue.flush();
    };
    window.addEventListener('online', retry);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') retry();
    });
    setInterval(retry, 20_000);
    return queue;
  }

  const put = (op: Op) => q().enqueue(op);

  return {
    getSession: auth.getSession,
    signIn: auth.signIn,
    signOut: auth.signOut,
    linkGoogle: auth.linkGoogle,
    saveLang: auth.saveLang,

    async loadTeamData() {
      const { data } = await supabase().auth.getSession();
      const userId = data.session?.user.id;
      if (!userId) throw new Error('not signed in');
      const teamId = await auth.currentTeamId().catch(() => readSnapshot(userId)?.team.id);
      if (!teamId) throw new Error('team');

      // Avval kutilayotgan o‘zgarishlarni yuborib ko‘ramiz
      await q().flush();
      let result: TeamData;
      try {
        result = await fetchTeamData(teamId);
        writeSnapshot(userId, result);
      } catch (e) {
        const snap = readSnapshot(userId);
        if (!snap || !isTransient(e)) throw e;
        result = snap; // oflayn: oxirgi nusxa
      }
      for (const op of q().pending()) applyOp(result, op);
      return result;
    },

    async loadAttendance(siteIds) {
      let rows = await fetchAttendance(siteIds);
      for (const op of q().pending()) rows = applyAttendanceOp(rows, op);
      const ids = new Set(siteIds);
      return rows.filter((a) => ids.has(a.objectId));
    },

    saveTeam: (team) => put({ kind: 'team', team }),
    saveWorker: (worker) => put({ kind: 'worker', worker }),
    deleteWorker(id) {
      // Bazada hammasi cascade bilan o‘chadi — unga tegishli kutilayotgan amallar endi kerak emas
      q().discard((op) => op.kind !== 'workerDel' && opRefs(op).workerId === id);
      return put({ kind: 'workerDel', id });
    },
    saveSite: (site) => put({ kind: 'site', site }),
    deleteSite(id) {
      q().discard((op) => op.kind !== 'siteDel' && opRefs(op).siteId === id);
      return put({ kind: 'siteDel', id });
    },
    saveObjectWorker: (ow) => put({ kind: 'ow', ow }),
    deleteObjectWorker: (objectId, workerId) => put({ kind: 'owDel', objectId, workerId }),
    saveAttendance: (att) => put({ kind: 'att', att }),
    deleteAttendance: (objectId, workerId, date) =>
      put({ kind: 'attDel', objectId, workerId, date }),
    async savePayment(payment) {
      const teamId = await auth.currentTeamId();
      return put({ kind: 'pay', payment, teamId });
    },
    deletePayment: (id) => put({ kind: 'payDel', id }),

    async saveAttendanceChange(change) {
      const teamId = await auth.currentTeamId();
      return put({ kind: 'attChange', change, teamId });
    },

    async loadAttendanceChanges(siteId) {
      const pending = q()
        .pending()
        .flatMap((op) =>
          op.kind === 'attChange' && op.change.objectId === siteId ? [op.change] : [],
        );
      const r = await db()
        .from('attendance_changes')
        .select('*')
        .eq('site_id', siteId)
        .order('changed_at', { ascending: false })
        .limit(300);
      if (r.error && MISSING_TABLE.has(r.error.code ?? '')) return pending;
      check(r);
      const rows = ((r.data ?? []) as AttendanceChangeRow[]).map(attendanceChangeFromRow);
      const seen = new Set(rows.map((c) => c.id));
      return [...pending.filter((c) => !seen.has(c.id)), ...rows].sort(byNewest);
    },

    async createShareLink(workerId) {
      // Token serverda yaratiladi — internet kerak. Avval navbat (odam hali yuborilmagan bo‘lishi mumkin).
      await q().flush();
      const teamId = await auth.currentTeamId();
      const existing = await db()
        .from('share_links')
        .select('*')
        .eq('worker_id', workerId)
        .eq('revoked', false)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      check(existing);
      if (existing.data) return linkFromRow(existing.data);
      const r = await db()
        .from('share_links')
        .insert({ team_id: teamId, worker_id: workerId })
        .select('*')
        .single();
      check(r);
      return linkFromRow(r.data!);
    },

    revokeShareLinks: (workerId) => put({ kind: 'revoke', workerId }),

    async getSharedView(token: string): Promise<SharedView | null> {
      // Ommaviy: login shart emas — `public-report` edge function (service role, faqat o‘qish)
      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/public-report?token=${encodeURIComponent(token)}`;
      const res = await fetch(url, {
        headers: { apikey: import.meta.env.VITE_SUPABASE_ANON_KEY ?? '' },
      });
      if (res.status === 404) return null;
      if (!res.ok) throw new DbError(res.status, '', 'public-report');
      return (await res.json()) as SharedView;
    },
  };
}
