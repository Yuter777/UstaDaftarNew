import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import type { Attendance, Payment, Site } from '@usta/core';
import type { TeamData } from '@/data/repo';

const repo = vi.hoisted(() => ({
  loadTeamData: vi.fn(),
  cachedTeamData: vi.fn(),
  loadAttendance: vi.fn(),
  savePayment: vi.fn(),
  saveAttendance: vi.fn(),
  saveAttendanceChange: vi.fn(),
  deleteWorker: vi.fn(),
}));
vi.mock('@/data', () => ({ getRepo: () => repo }));

import { useDataStore } from './data';

const site = (id: string, p: Partial<Site> = {}): Site => ({
  id,
  teamId: 't',
  name: id,
  startDate: '2026-01-01',
  status: 'active',
  totalMode: 'sum',
  ...p,
});

const att = (objectId: string, date: string): Attendance => ({
  objectId,
  workerId: 'w',
  date,
  status: 'full',
});

function teamData(): TeamData {
  return {
    team: { id: 't', name: '' },
    workers: [],
    sites: [site('a'), site('x', { status: 'finished', finishedAt: '2026-01-10T00:00:00Z' })],
    objectWorkers: [],
    attendance: [att('a', '2026-11-29')],
    payments: [],
    links: [],
    deferredSiteIds: ['x'],
  };
}

describe('data store: eski obyekt davomati kerak bo‘lganda yuklanadi', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.resetAllMocks();
    repo.loadTeamData.mockResolvedValue(teamData());
  });

  it('eski tugagan obyekt so‘ralganda bir marta yuklanadi', async () => {
    repo.loadAttendance.mockResolvedValue([att('x', '2026-01-05')]);
    const d = useDataStore();
    await d.load();
    expect(d.hasAttendance('a')).toBe(true);
    expect(d.hasAttendance('x')).toBe(false);

    const res = await Promise.all([d.ensureAttendance(['x']), d.ensureAttendance(['x', 'a'])]);

    expect(res).toEqual([true, true]);
    expect(repo.loadAttendance).toHaveBeenCalledTimes(1);
    expect(repo.loadAttendance).toHaveBeenCalledWith(['x']);
    expect(d.hasAttendance('x')).toBe(true);
    expect(d.attendanceOf('x')).toEqual([att('x', '2026-01-05')]);
    expect(d.attendanceOf('a')).toEqual([att('a', '2026-11-29')]);
  });

  it('internet yo‘q — false qaytadi, keyin qayta urinsa yuklanadi', async () => {
    repo.loadAttendance
      .mockRejectedValueOnce(new TypeError('fetch'))
      .mockResolvedValueOnce([att('x', '2026-01-05')]);
    const d = useDataStore();
    await d.load();

    expect(await d.ensureAttendance(['x'])).toBe(false);
    expect(d.hasAttendance('x')).toBe(false);

    expect(await d.ensureAttendance(['x'])).toBe(true);
    expect(d.hasAttendance('x')).toBe(true);
  });

  it('eski oflayn nusxada (deferredSiteIds yo‘q) hammasi yuklangan hisoblanadi', async () => {
    const old = teamData();
    delete old.deferredSiteIds;
    repo.loadTeamData.mockResolvedValue(old);
    const d = useDataStore();
    await d.load();
    expect(d.hasAttendance('x')).toBe(true);
    expect(await d.ensureAttendance(['x'])).toBe(true);
    expect(repo.loadAttendance).not.toHaveBeenCalled();
  });
});

describe('data store: tugagan obyektlar', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.resetAllMocks();
  });

  it('qancha vaqt o‘tsa ham «Tugagan»da turadi, oxirgisi tepada', async () => {
    const d0 = teamData();
    d0.sites.push(site('y', { status: 'finished', finishedAt: new Date().toISOString() }));
    repo.loadTeamData.mockResolvedValue(d0);
    const d = useDataStore();
    await d.load();
    expect(d.finishedSites.map((s) => s.id)).toEqual(['y', 'x']);
    expect(d.activeSites.map((s) => s.id)).toEqual(['a']);
  });

  it('eski obyekt qayta ochilgan, nusxada davomati yo‘q — darhol yuklanadi', async () => {
    const d0 = teamData();
    d0.sites = [site('a'), site('x')];
    repo.loadTeamData.mockResolvedValue(d0);
    repo.loadAttendance.mockResolvedValue([att('x', '2026-01-05')]);
    const d = useDataStore();
    await d.load();
    await vi.waitFor(() => expect(d.hasAttendance('x')).toBe(true));
    expect(d.attendanceOf('x')).toEqual([att('x', '2026-01-05')]);
  });
});

const clientPay: Payment = {
  id: 'p1',
  objectId: 'a',
  direction: 'in',
  money: { amount: 1_000_000, currency: 'UZS', rateToUzs: 1, rateSource: 'cbu' },
  paidAt: '2026-12-20',
};

describe('data store: to‘lovni o‘zgartirish', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.resetAllMocks();
    repo.loadTeamData.mockResolvedValue({ ...teamData(), payments: [clientPay] });
  });

  it('summa va sana almashadi, id o‘sha qoladi', async () => {
    repo.savePayment.mockResolvedValue(undefined);
    const d = useDataStore();
    await d.load();
    const next = {
      ...clientPay,
      money: { ...clientPay.money, amount: 1_500_000 },
      paidAt: '2026-12-21',
    };

    expect(await d.updatePayment(next)).toBe(true);

    expect(d.payments).toHaveLength(1);
    expect(d.payments[0]).toEqual(next);
    expect(repo.savePayment).toHaveBeenCalledWith(next);
  });

  it('saqlanmasa — eski qiymat qaytadi', async () => {
    repo.savePayment.mockRejectedValue(new Error('offline'));
    const d = useDataStore();
    await d.load();

    const ok = await d.updatePayment({ ...clientPay, money: { ...clientPay.money, amount: 5 } });

    expect(ok).toBe(false);
    expect(d.payments[0]).toEqual(clientPay);
  });
});

describe('data store: davomat tarixi va odamni o‘chirish', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.resetAllMocks();
    repo.loadTeamData.mockResolvedValue(teamData());
    repo.saveAttendance.mockResolvedValue(undefined);
    repo.saveAttendanceChange.mockResolvedValue(undefined);
    repo.deleteWorker.mockResolvedValue(undefined);
  });

  it('o‘tgan kun o‘zgarsa tarixga yoziladi, bugungi belgi yozilmaydi', async () => {
    const d = useDataStore();
    await d.load();
    d.today = '2026-12-26';

    await d.setAttendance('a', 'w', '2026-12-26', 'full');
    expect(d.changesOf('a')).toHaveLength(0);

    await d.setAttendance('a', 'w', '2026-11-29', 'half');
    const [c] = d.changesOf('a');
    expect(c).toMatchObject({ workerId: 'w', date: '2026-11-29', from: 'full', to: 'half' });
    expect(repo.saveAttendanceChange).toHaveBeenCalledTimes(1);

    // o‘sha belgining o‘zi qayta tanlansa — yozilmaydi
    await d.setAttendance('a', 'w', '2026-11-29', 'half');
    expect(d.changesOf('a')).toHaveLength(1);
  });

  it('odam o‘chirilsa — davomati ham ketadi; saqlanmasa hammasi qaytadi', async () => {
    const d = useDataStore();
    await d.load();
    repo.deleteWorker.mockRejectedValueOnce(new Error('offline'));
    expect(await d.deleteWorker('w')).toBe(false);
    expect(d.attendance).toHaveLength(1);

    expect(await d.deleteWorker('w')).toBe(true);
    expect(d.attendance).toHaveLength(0);
    expect(repo.deleteWorker).toHaveBeenCalledWith('w');
  });
});

describe('data store: telefondagi nusxa va fonda yangilash', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.resetAllMocks();
  });

  it('nusxa darhol ko‘rsatiladi, keyin serverniki bilan almashadi', async () => {
    const cached = { ...teamData(), attendance: [] };
    repo.cachedTeamData.mockReturnValue(cached);
    let answer: (d: TeamData) => void = () => undefined;
    repo.loadTeamData.mockReturnValue(new Promise((r) => (answer = r)));
    const d = useDataStore();
    await d.load();
    expect(d.status).toBe('ready');
    expect(d.attendance).toHaveLength(0);
    answer(teamData());
    await vi.waitFor(() => expect(d.attendance).toHaveLength(1));
  });

  it('refresh ochilgan eski obyekt davomatini saqlaydi; reset dan keyin eski javob qo‘llanmaydi', async () => {
    repo.loadTeamData.mockImplementation(async () => teamData());
    repo.loadAttendance.mockResolvedValue([att('x', '2026-01-05')]);
    const d = useDataStore();
    await d.load();
    await d.ensureAttendance(['x']);
    await d.refresh();
    expect(d.hasAttendance('x')).toBe(true);
    expect(d.attendance).toHaveLength(2);

    const p = d.refresh();
    d.reset();
    await p;
    expect(d.team).toBeNull();
    expect(d.sites).toHaveLength(0);
  });
});
