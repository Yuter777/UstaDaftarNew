import {
  settleSite,
  toIsoDate,
  type Attendance,
  type AttendanceChange,
  type ShareLink,
} from '@usta/core';
import { newId, newToken } from '@/lib/id';
import { telegram } from '@/lib/telegram';
import { splitByArchive } from './attendanceScope';
import { removeSite, removeWorker } from './offlineQueue';
import type { AuthProvider, Repo, Session, SharedView, TeamData } from './repo';

const DATA_KEY = 'usta-daftar:mock:v2';
/** Eski namuna ma'lumotli kalit — endi ishlatilmaydi */
const LEGACY_KEYS = ['usta-daftar:mock:v1'];
const SESSION_KEY = 'usta-daftar:mock:session';
/** Davomat tarixi alohida (TeamData’ga kirmaydi — Supabase’dagidek kerak bo‘lganda o‘qiladi) */
const CHANGES_KEY = 'usta-daftar:mock:changes:v1';

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  localStorage.setItem(key, JSON.stringify(value));
}

function sameAtt(a: Attendance, objectId: string, workerId: string, date: string): boolean {
  return a.objectId === objectId && a.workerId === workerId && a.date === date;
}

function emptyTeamData(): TeamData {
  return {
    team: { id: `team-${newId()}`, name: '' },
    workers: [],
    sites: [],
    objectWorkers: [],
    attendance: [],
    payments: [],
    links: [],
  };
}

/** Mock: hammasi localStorage’da. Bo‘sh holatdan boshlanadi (namuna ma'lumot yo‘q). */
export function createMockRepo(): Repo {
  let cache: TeamData | null = null;

  function db(): TeamData {
    if (cache) return cache;
    cache = read<TeamData>(DATA_KEY);
    if (!cache) {
      for (const k of LEGACY_KEYS) localStorage.removeItem(k);
      cache = emptyTeamData();
      write(DATA_KEY, cache);
    }
    return cache;
  }

  function commit(mut: (d: TeamData) => void): Promise<void> {
    const d = db();
    mut(d);
    write(DATA_KEY, d);
    return Promise.resolve();
  }

  function changes(): AttendanceChange[] {
    return read<AttendanceChange[]>(CHANGES_KEY) ?? [];
  }

  function dropChanges(match: (c: AttendanceChange) => boolean): void {
    write(
      CHANGES_KEY,
      changes().filter((c) => !match(c)),
    );
  }

  function upsert<T>(list: T[], item: T, match: (x: T) => boolean): void {
    const i = list.findIndex(match);
    if (i >= 0) list[i] = item;
    else list.push(item);
  }

  function makeSession(provider: AuthProvider, googleLinked = false): Session {
    const u = telegram.user;
    return {
      userId: u?.id ? `tg-${u.id}` : `user-${newId()}`,
      teamId: db().team.id,
      name: [u?.first_name, u?.last_name].filter(Boolean).join(' '),
      provider,
      telegram: u ? { username: u.username } : undefined,
      googleLinked: googleLinked || provider === 'google',
    };
  }

  return {
    async getSession() {
      const s = read<Session>(SESSION_KEY);
      if (s) return s;
      // Telegram ichida — avtomatik kirish
      if (telegram.isInside) {
        const ns = makeSession('telegram');
        write(SESSION_KEY, ns);
        return ns;
      }
      return null;
    },

    async signIn(provider) {
      const s = makeSession(provider);
      write(SESSION_KEY, s);
      return s;
    },

    async signOut() {
      localStorage.removeItem(SESSION_KEY);
    },

    async linkGoogle() {
      const cur = read<Session>(SESSION_KEY) ?? makeSession('telegram');
      const s = { ...cur, googleLinked: true };
      write(SESSION_KEY, s);
      return s;
    },

    async saveLang(lang) {
      const cur = read<Session>(SESSION_KEY);
      if (cur) write(SESSION_KEY, { ...cur, lang });
    },

    async loadTeamData() {
      // Supabase’dagidek: arxivdagi obyektlar davomati keyin (loadAttendance) olinadi
      const d = structuredClone(db());
      const { later } = splitByArchive(d.sites, toIsoDate(new Date()));
      const deferred = new Set(later);
      d.attendance = d.attendance.filter((a) => !deferred.has(a.objectId));
      return { ...d, deferredSiteIds: later };
    },

    async loadAttendance(siteIds) {
      const ids = new Set(siteIds);
      return structuredClone(db().attendance.filter((a) => ids.has(a.objectId)));
    },

    saveTeam(team) {
      return commit((d) => {
        d.team = team;
      });
    },

    saveWorker(worker) {
      return commit((d) => upsert(d.workers, worker, (x) => x.id === worker.id));
    },

    deleteWorker(id) {
      dropChanges((c) => c.workerId === id);
      return commit((d) => removeWorker(d, id));
    },

    saveSite(site) {
      return commit((d) => upsert(d.sites, site, (x) => x.id === site.id));
    },

    deleteSite(id) {
      dropChanges((c) => c.objectId === id);
      return commit((d) => removeSite(d, id));
    },

    saveObjectWorker(ow) {
      return commit((d) =>
        upsert(
          d.objectWorkers,
          ow,
          (x) => x.objectId === ow.objectId && x.workerId === ow.workerId,
        ),
      );
    },

    deleteObjectWorker(objectId, workerId) {
      return commit((d) => {
        d.objectWorkers = d.objectWorkers.filter(
          (x) => !(x.objectId === objectId && x.workerId === workerId),
        );
      });
    },

    saveAttendance(a) {
      return commit((d) =>
        upsert(d.attendance, a, (x) => sameAtt(x, a.objectId, a.workerId, a.date)),
      );
    },

    deleteAttendance(objectId, workerId, date) {
      return commit((d) => {
        d.attendance = d.attendance.filter((x) => !sameAtt(x, objectId, workerId, date));
      });
    },

    savePayment(p) {
      return commit((d) => upsert(d.payments, p, (x) => x.id === p.id));
    },

    deletePayment(id) {
      return commit((d) => {
        d.payments = d.payments.filter((x) => x.id !== id);
      });
    },

    async saveAttendanceChange(c) {
      write(CHANGES_KEY, [...changes().filter((x) => x.id !== c.id), c]);
    },

    async loadAttendanceChanges(siteId) {
      return changes()
        .filter((c) => c.objectId === siteId)
        .sort((a, b) => (a.changedAt < b.changedAt ? 1 : a.changedAt > b.changedAt ? -1 : 0));
    },

    async createShareLink(workerId) {
      const existing = db().links.find((l) => l.workerId === workerId && !l.revoked);
      if (existing) return existing;
      const link: ShareLink = {
        token: newToken(),
        workerId,
        revoked: false,
        createdAt: new Date().toISOString(),
      };
      await commit((d) => d.links.push(link));
      return link;
    },

    revokeShareLinks(workerId) {
      return commit((d) => {
        for (const l of d.links) if (l.workerId === workerId) l.revoked = true;
      });
    },

    async getSharedView(token): Promise<SharedView | null> {
      const d = db();
      const link = d.links.find((l) => l.token === token && !l.revoked);
      if (!link) return null;
      const worker = d.workers.find((w) => w.id === link.workerId);
      if (!worker) return null;
      const siteIds = new Set(
        d.objectWorkers.filter((o) => o.workerId === worker.id).map((o) => o.objectId),
      );
      const sites = d.sites
        .filter((s) => siteIds.has(s.id))
        .sort((a, b) => (a.startDate < b.startDate ? 1 : -1))
        .flatMap((site) => {
          const s = settleSite(site, d.objectWorkers, d.attendance, d.payments);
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
              attendance: d.attendance.filter(
                (a) => a.objectId === site.id && a.workerId === worker.id,
              ),
              payments: d.payments.filter(
                (p) => p.objectId === site.id && p.workerId === worker.id && p.direction === 'out',
              ),
            },
          ];
        });
      return structuredClone({
        worker: { id: worker.id, name: worker.name, roleTag: worker.roleTag },
        sites,
      });
    },
  };
}
