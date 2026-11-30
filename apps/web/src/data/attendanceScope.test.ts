import { describe, expect, it } from 'vitest';
import type { Attendance, Site } from '@usta/core';
import { replaceSiteAttendance, splitByArchive } from './attendanceScope';

const site = (id: string, p: Partial<Site> = {}): Site => ({
  id,
  teamId: 't',
  name: id,
  startDate: '2026-01-01',
  status: 'active',
  totalMode: 'sum',
  ...p,
});

const att = (
  objectId: string,
  date: string,
  status: Attendance['status'] = 'full',
): Attendance => ({
  objectId,
  workerId: 'w',
  date,
  status,
});

describe('splitByArchive', () => {
  it('faol va yaqinda tugagan obyektlar darhol, arxivdagilar keyin yuklanadi', () => {
    const r = splitByArchive(
      [
        site('a'),
        site('f', { status: 'finished', finishedAt: '2026-11-29T10:00:00Z' }),
        site('x', { status: 'finished', finishedAt: '2026-11-28T10:00:00Z' }),
        site('y', { status: 'finished', finishedAt: '2026-01-05T10:00:00Z' }),
      ],
      '2026-11-30',
    );
    expect(r).toEqual({ now: ['a', 'f'], later: ['x', 'y'] });
  });
});

describe('replaceSiteAttendance', () => {
  it('faqat berilgan obyektlar davomati almashtiriladi', () => {
    const cur = [att('s1', '2026-01-01'), att('s2', '2026-01-01'), att('s2', '2026-01-02', 'half')];
    const out = replaceSiteAttendance(cur, ['s2'], [att('s2', '2026-01-05')]);
    expect(out).toEqual([att('s1', '2026-01-01'), att('s2', '2026-01-05')]);
  });
});
