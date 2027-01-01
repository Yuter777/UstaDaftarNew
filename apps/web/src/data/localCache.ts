/**
 * Telefondagi nusxa (localStorage) — ilova internetsiz ochilishi uchun:
 *   snapshot — eski tugagan obyektlar davomatidan tashqari hamma ma’lumot; yuborilgan har bir amal bilan yangilanadi
 *   archive  — eski tugagan obyektlar davomati
 *   changes  — davomat tarixi
 * Hammasi foydalanuvchiga bog‘langan: boshqa akkaunt ma’lumoti ko‘rinmaydi.
 */
import type { Attendance, AttendanceChange } from '@usta/core';
import { applyOp, type Op } from './offlineQueue';
import type { TeamData } from './repo';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

const KEYS = {
  snapshot: 'usta-daftar:snapshot:v1',
  archive: 'usta-daftar:archive:v1',
  changes: 'usta-daftar:changes:v1',
} as const;

export function createLocalCache(storage: () => Store) {
  function read<T>(key: string, userId: string): T | null {
    try {
      const raw = storage().getItem(key);
      if (!raw) return null;
      const s = JSON.parse(raw) as { userId: string; data: T };
      return s.userId === userId ? s.data : null;
    } catch {
      return null;
    }
  }

  function write(key: string, userId: string, data: unknown): void {
    try {
      storage().setItem(key, JSON.stringify({ userId, data }));
    } catch {
      // joy yetmasa — oflayn nusxasiz ishlaymiz
    }
  }

  const archive = (userId: string) => read<Record<string, Attendance[]>>(KEYS.archive, userId);
  const changes = (userId: string) =>
    read<Record<string, AttendanceChange[]>>(KEYS.changes, userId);

  return {
    snapshot: (userId: string) => read<TeamData>(KEYS.snapshot, userId),
    saveSnapshot: (userId: string, d: TeamData) => write(KEYS.snapshot, userId, d),

    /** Server qabul qilgan amal nusxaga ham yoziladi — keyingi oflayn ochilishda yo‘qolib qolmasin */
    applySent(userId: string, op: Op): void {
      if (op.kind === 'attChange') return;
      const d = read<TeamData>(KEYS.snapshot, userId);
      if (d) {
        applyOp(d, op);
        write(KEYS.snapshot, userId, d);
      }
      if (op.kind !== 'att' && op.kind !== 'attDel') return;
      const a = archive(userId);
      const siteId = op.kind === 'att' ? op.att.objectId : op.objectId;
      if (!a?.[siteId]) return;
      const tmp = { attendance: a[siteId] } as TeamData;
      applyOp(tmp, op);
      a[siteId] = tmp.attendance;
      write(KEYS.archive, userId, a);
    },

    saveArchive(userId: string, siteIds: readonly string[], rows: readonly Attendance[]): void {
      const a = archive(userId) ?? {};
      for (const id of siteIds) a[id] = rows.filter((r) => r.objectId === id);
      write(KEYS.archive, userId, a);
    },
    /** null — kamida bitta obyekt nusxasi yo‘q */
    archived(userId: string, siteIds: readonly string[]): Attendance[] | null {
      const a = archive(userId);
      if (!a || !siteIds.every((id) => a[id])) return null;
      return siteIds.flatMap((id) => a[id]!);
    },
    archiveMissing(userId: string, siteIds: readonly string[]): string[] {
      const a = archive(userId) ?? {};
      return siteIds.filter((id) => !a[id]);
    },

    saveChanges(userId: string, bySite: Record<string, AttendanceChange[]>): void {
      write(KEYS.changes, userId, { ...changes(userId), ...bySite });
    },
    changes: (userId: string, siteId: string) => changes(userId)?.[siteId] ?? null,
  };
}
