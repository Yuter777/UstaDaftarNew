import { beforeEach, describe, expect, it, vi } from 'vitest';

const net = vi.hoisted(() => ({ offline: false }));
const getSession = vi.hoisted(() => vi.fn());
vi.mock('@/lib/net', async (orig) => ({
  ...(await orig<typeof import('@/lib/net')>()),
  isOffline: () => net.offline,
}));
vi.mock('@/lib/supabase', () => ({
  AUTH_STORAGE_KEY: 'auth',
  supabase: () => ({ auth: { getSession } }),
}));

import { currentUser } from './supabaseAuth';

const m = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => m.get(k) ?? null,
  setItem: (k: string, v: string) => m.set(k, v),
  removeItem: (k: string) => m.delete(k),
});
const none = { data: { session: null }, error: new Error('refresh') };

describe('currentUser: token eskirganda', () => {
  beforeEach(() => {
    m.clear();
    getSession.mockReset();
    net.offline = false;
    m.set('auth', JSON.stringify({ refresh_token: 'r', expires_at: 1, user: { id: 'u' } }));
  });

  it('oflayn — foydalanuvchi chiqib ketmaydi, tarmoqqa urinilmaydi', async () => {
    net.offline = true;
    expect((await currentUser())?.id).toBe('u');
    expect(getSession).not.toHaveBeenCalled();
  });

  it('yangilash vaqtincha muvaffaqiyatsiz — sessiya xotirada, foydalanuvchi qoladi', async () => {
    getSession.mockResolvedValue(none);
    expect((await currentUser())?.id).toBe('u');
  });

  it('sessiya bekor qilingan (Supabase xotiradan o‘chirdi) — null', async () => {
    getSession.mockImplementation(async () => {
      m.delete('auth');
      return none;
    });
    expect(await currentUser()).toBeNull();
  });

  it('tarmoq javob bermasa 5 soniyadan keyin saqlangan foydalanuvchi', async () => {
    vi.useFakeTimers();
    getSession.mockReturnValue(new Promise(() => undefined));
    const p = currentUser();
    await vi.advanceTimersByTimeAsync(5000);
    expect((await p)?.id).toBe('u');
    vi.useRealTimers();
  });
});
