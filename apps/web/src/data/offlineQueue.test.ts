import { describe, expect, it } from 'vitest';
import type { Attendance } from '@usta/core';
import { applyAttendanceOp, applyOp, createQueue, opRefs, type Op } from './offlineQueue';
import type { TeamData } from './repo';

class MemStorage {
  m = new Map<string, string>();
  getItem(k: string) {
    return this.m.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, v);
  }
}

class Transient extends Error {}

const att = (date: string, status: Attendance['status'] = 'full'): Op => ({
  kind: 'att',
  att: { objectId: 's1', workerId: 'w1', date, status },
});

function setup(opts: { online?: () => boolean; fail?: (op: Op) => Error | null } = {}) {
  const storage = new MemStorage();
  const sent: Op[] = [];
  const dropped: Op[] = [];
  const online = opts.online ?? (() => true);
  const q = createQueue({
    storage,
    key: 'q',
    exec: async (op) => {
      if (!online()) throw new Transient('offline');
      const err = opts.fail?.(op);
      if (err) throw err;
      sent.push(op);
    },
    isTransient: (e) => e instanceof Transient,
    onDropped: (op) => dropped.push(op),
  });
  return { q, storage, sent, dropped };
}

describe('offlineQueue', () => {
  it('sekin tarmoq: maxWaitMs dan keyin qabul qilinadi, keyingi doimiy xato onDropped’ga boradi', async () => {
    let fail: (e: Error) => void = () => undefined;
    const dropped: Op[] = [];
    const counts: number[] = [];
    const q = createQueue({
      storage: new MemStorage(),
      key: 'q',
      exec: () => new Promise((_, reject) => (fail = reject)),
      isTransient: (e) => e instanceof Transient,
      onDropped: (op) => dropped.push(op),
      onChange: (n) => counts.push(n),
      maxWaitMs: 5,
    });
    await q.enqueue(att('2026-11-01'));
    expect(q.pending()).toHaveLength(1);
    fail(new Error('RLS'));
    await q.flush();
    expect(dropped).toHaveLength(1);
    expect(counts).toEqual([1, 0]);
  });

  it('online: amal darhol yuboriladi', async () => {
    const { q, sent } = setup();
    await q.enqueue(att('2026-11-01'));
    expect(sent).toHaveLength(1);
    expect(q.pending()).toHaveLength(0);
  });

  it('offline: amal saqlanadi, enqueue xato bermaydi, keyin yuboriladi', async () => {
    let on = false;
    const { q, sent, storage } = setup({ online: () => on });
    await expect(q.enqueue(att('2026-11-01'))).resolves.toBeUndefined();
    await q.enqueue(att('2026-11-02'));
    expect(sent).toHaveLength(0);
    expect(q.pending()).toHaveLength(2);
    expect(JSON.parse(storage.getItem('q') ?? '[]')).toHaveLength(2);
    on = true;
    await q.flush();
    expect(sent.map((o) => (o.kind === 'att' ? o.att.date : ''))).toEqual([
      '2026-11-01',
      '2026-11-02',
    ]);
    expect(q.pending()).toHaveLength(0);
  });

  it('bir xil katak: oxirgi holat qoladi (birlashtiriladi)', async () => {
    let on = false;
    const { q, sent } = setup({ online: () => on });
    await q.enqueue(att('2026-11-01', 'full'));
    await q.enqueue(att('2026-11-01', 'half'));
    await q.enqueue({ kind: 'attDel', objectId: 's1', workerId: 'w1', date: '2026-11-01' });
    expect(q.pending()).toHaveLength(1);
    on = true;
    await q.flush();
    expect(sent).toEqual([{ kind: 'attDel', objectId: 's1', workerId: 'w1', date: '2026-11-01' }]);
  });

  it('doimiy xato: enqueue xato beradi va amal tashlanadi', async () => {
    const { q, sent } = setup({ fail: () => new Error('rls') });
    await expect(q.enqueue(att('2026-11-01'))).rejects.toThrow('rls');
    expect(q.pending()).toHaveLength(0);
    expect(sent).toHaveLength(0);
  });

  it('kechiktirilgan amal keyin doimiy xato bersa — onDropped', async () => {
    let on = false;
    const { q, dropped } = setup({
      online: () => on,
      fail: (op) => (op.kind === 'att' && op.att.date === '2026-11-01' ? new Error('x') : null),
    });
    await q.enqueue(att('2026-11-01'));
    await q.enqueue(att('2026-11-02'));
    on = true;
    await q.flush();
    expect(dropped).toHaveLength(1);
    expect(q.pending()).toHaveLength(0);
  });

  it('sahifa qayta ochilganda navbat localStorage’dan tiklanadi', async () => {
    const storage = new MemStorage();
    const sent: Op[] = [];
    let on = false;
    const mk = () =>
      createQueue({
        storage,
        key: 'q',
        exec: async (op) => {
          if (!on) throw new Transient();
          sent.push(op);
        },
        isTransient: (e) => e instanceof Transient,
      });
    await mk().enqueue(att('2026-11-01'));
    on = true;
    const q2 = mk();
    expect(q2.pending()).toHaveLength(1);
    await q2.flush();
    expect(sent).toHaveLength(1);
  });

  it('applyOp: kutilayotgan o‘zgarishlar ma’lumot ustiga qo‘llanadi', () => {
    const d: TeamData = {
      team: { id: 't', name: '' },
      workers: [],
      sites: [],
      objectWorkers: [],
      attendance: [{ objectId: 's1', workerId: 'w1', date: '2026-11-01', status: 'full' }],
      payments: [],
      links: [{ token: 'x', workerId: 'w1', revoked: false, createdAt: '' }],
    };
    applyOp(d, att('2026-11-01', 'half'));
    applyOp(d, att('2026-11-02'));
    applyOp(d, { kind: 'revoke', workerId: 'w1' });
    applyOp(d, { kind: 'team', team: { id: 't', name: 'Brigada' } });
    expect(d.attendance.map((a) => a.status)).toEqual(['half', 'full']);
    expect(d.links[0]?.revoked).toBe(true);
    expect(d.team.name).toBe('Brigada');
  });
});

describe('applyAttendanceOp', () => {
  it('kutilayotgan davomat amallari keyin yuklangan ro‘yxatga ham qo‘llanadi', () => {
    const a = (date: string, status: Attendance['status'] = 'full'): Attendance => ({
      objectId: 's1',
      workerId: 'w1',
      date,
      status,
    });
    let list = [a('2026-11-01'), a('2026-11-02')];
    list = applyAttendanceOp(list, { kind: 'att', att: a('2026-11-01', 'half') });
    list = applyAttendanceOp(list, {
      kind: 'attDel',
      objectId: 's1',
      workerId: 'w1',
      date: '2026-11-02',
    });
    list = applyAttendanceOp(list, { kind: 'payDel', id: 'p1' });
    expect(list).toEqual([a('2026-11-01', 'half')]);
  });
});

describe('offlineQueue: odam/obyekt o‘chirilganda', () => {
  it('unga tegishli kutilayotgan amallar tashlanadi, boshqalari qoladi', async () => {
    let on = false;
    const { q, sent } = setup({ online: () => on });
    await q.enqueue(att('2026-11-01'));
    await q.enqueue({
      kind: 'att',
      att: { objectId: 's1', workerId: 'w2', date: '2026-11-01', status: 'half' },
    });
    q.discard((op) => opRefs(op).workerId === 'w1');
    await q.enqueue({ kind: 'workerDel', id: 'w1' });
    on = true;
    await q.flush();
    expect(sent.map((o) => o.kind)).toEqual(['att', 'workerDel']);
    expect(sent[0]).toMatchObject({ att: { workerId: 'w2' } });
  });

  it('oflayn nusxaga qo‘llash: odam va uning hamma yozuvlari olib tashlanadi', () => {
    const d: TeamData = {
      team: { id: 't', name: '' },
      workers: [
        {
          id: 'w1',
          teamId: 't',
          name: 'A',
          roleTag: 'usta',
          defaultPayType: 'daily',
          defaultRate: 0,
        },
        {
          id: 'w2',
          teamId: 't',
          name: 'B',
          roleTag: 'usta',
          defaultPayType: 'daily',
          defaultRate: 0,
        },
      ],
      sites: [
        {
          id: 's1',
          teamId: 't',
          name: 'S',
          startDate: '2026-11-01',
          status: 'active',
          totalMode: 'sum',
        },
      ],
      objectWorkers: [
        { objectId: 's1', workerId: 'w1', payType: 'daily', rate: 0, isHelper: false },
        { objectId: 's1', workerId: 'w2', payType: 'daily', rate: 0, isHelper: false },
      ],
      attendance: [
        { objectId: 's1', workerId: 'w1', date: '2026-11-01', status: 'full' },
        { objectId: 's1', workerId: 'w2', date: '2026-11-01', status: 'full' },
      ],
      payments: [],
      links: [],
    };
    applyOp(d, { kind: 'workerDel', id: 'w1' });
    expect(d.workers.map((w) => w.id)).toEqual(['w2']);
    expect(d.objectWorkers).toHaveLength(1);
    expect(d.attendance).toHaveLength(1);
    applyOp(d, { kind: 'siteDel', id: 's1' });
    expect(d.sites).toHaveLength(0);
    expect(d.objectWorkers).toHaveLength(0);
    expect(d.attendance).toHaveLength(0);
  });
});
