/**
 * Trafikni tejash: arxivdagi obyektlar davomati ilova ochilganda yuklanmaydi.
 * Bosh ekranlar (obyektlar, odamlar balansi) faqat arxivlanmagan obyektlardan hisoblanadi,
 * arxivdagi davomat faqat shu obyekt / odam sahifasi / Excel ochilganda kerak bo‘ladi.
 */
import { isArchived, type Attendance, type Site } from '@usta/core';

/** now — ochilishda yuklanadi; later — kerak bo‘lganda (`Repo.loadAttendance`) */
export function splitByArchive(
  sites: readonly Site[],
  today: string,
): { now: string[]; later: string[] } {
  const now: string[] = [];
  const later: string[] = [];
  for (const s of sites) (isArchived(s, today) ? later : now).push(s.id);
  return { now, later };
}

/** Shu obyektlar davomatini yangisi bilan almashtirish; boshqa obyektlarniki o‘zgarmaydi */
export function replaceSiteAttendance(
  current: readonly Attendance[],
  siteIds: Iterable<string>,
  rows: readonly Attendance[],
): Attendance[] {
  const ids = new Set(siteIds);
  return [...current.filter((a) => !ids.has(a.objectId)), ...rows];
}
