/** Qurilma aniq oflayn (true bo‘lsa so‘rov yuborishning foydasi yo‘q) */
export function isOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

/** ms ichida tugamasa — `fallback` (asl so‘rov fonda davom etadi) */
export function withTimeout<T, F>(p: Promise<T>, ms: number, fallback: F): Promise<T | F> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    p.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

const REQUEST_TIMEOUT = 30_000;

/** Yomon tarmoqda so‘rov osilib qolib, oflayn navbatni to‘xtatib qo‘ymasin */
export const fetchWithTimeout: typeof fetch = async (input, init) => {
  if (init?.signal) return fetch(input, init);
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), REQUEST_TIMEOUT);
  try {
    return await fetch(input, { ...init, signal: ctl.signal });
  } finally {
    clearTimeout(timer);
  }
};
