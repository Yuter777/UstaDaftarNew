import { beforeEach, describe, expect, it } from 'vitest';
import type { Attendance, Payment } from '@usta/core';
import { createLocalCache } from './localCache';
import type { TeamData } from './repo';

const m = new Map<string, string>();
const cache = createLocalCache(() => ({
  getItem: (k) => m.get(k) ?? null,
  setItem: (k, v) => void m.set(k, v),
}));

const att = (objectId: string, status: Attendance['status'] = 'full'): Attendance => ({
  objectId,
  workerId: 'w',
  date: '2026-01-05',
  status,
});
const data = (): TeamData => ({
  team: { id: 't', name: '' },
  workers: [],
  sites: [],
  objectWorkers: [],
  attendance: [],
  payments: [],
  links: [],
});

describe('telefondagi nusxa', () => {
  beforeEach(() => m.clear());

  it('yuborilgan to‘lov keyingi oflayn ochilishda ham bor', () => {
    cache.saveSnapshot('u', data());
    const payment = { id: 'p', objectId: 'a', direction: 'in' } as Payment;
    cache.applySent('u', { kind: 'pay', payment, teamId: 't' });
    expect(cache.snapshot('u')?.payments).toEqual([payment]);
  });

  it('boshqa foydalanuvchi nusxasi ko‘rinmaydi', () => {
    cache.saveSnapshot('u', data());
    cache.saveArchive('u', ['x'], [att('x')]);
    expect(cache.snapshot('boshqa')).toBeNull();
    expect(cache.archived('boshqa', ['x'])).toBeNull();
  });

  it('arxiv: nusxasi yo‘q obyekt bo‘lsa null, bo‘sh obyekt — bo‘sh ro‘yxat', () => {
    cache.saveArchive('u', ['x', 'y'], [att('x')]);
    expect(cache.archived('u', ['x', 'y'])).toEqual([att('x')]);
    expect(cache.archived('u', ['x', 'z'])).toBeNull();
    expect(cache.archiveMissing('u', ['x', 'z'])).toEqual(['z']);
  });

  it('arxivdagi davomat o‘zgarsa nusxa ham yangilanadi', () => {
    cache.saveArchive('u', ['x'], [att('x')]);
    cache.applySent('u', { kind: 'att', att: att('x', 'half') });
    expect(cache.archived('u', ['x'])).toEqual([att('x', 'half')]);
  });
});
