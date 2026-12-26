/**
 * Android ilova (Capacitor). `vite build --mode android` da `isNative` = true;
 * saytda false — plaginlar alohida chunk’da qoladi va hech qachon yuklanmaydi.
 */
export const isNative = import.meta.env.MODE === 'android';

/** Ommaviy havolalar uchun sayt manzili (ilova ichida origin — https://localhost) */
export const publicOrigin: string = isNative
  ? (import.meta.env.VITE_PUBLIC_URL ?? 'https://usta-daftar-new.vercel.app').replace(/\/+$/, '')
  : typeof window !== 'undefined'
    ? window.location.origin
    : '';

/** https://t.me/<bot>?start=<x> → tg://resolve?domain=<bot>&start=<x> (Telegram darhol ochiladi) */
export function telegramDeepLink(url: string): string | null {
  try {
    const u = new URL(url);
    const domain = u.pathname.slice(1);
    if (u.hostname !== 't.me' || !/^\w+$/.test(domain)) return null;
    const start = u.searchParams.get('start');
    return `tg://resolve?domain=${domain}${start ? `&start=${encodeURIComponent(start)}` : ''}`;
  } catch {
    return null;
  }
}

/** Telegram ilovasini ochish; o‘rnatilmagan bo‘lsa — brauzerda t.me */
export async function openTelegramApp(url: string): Promise<void> {
  if (!isNative) return;
  const { AppLauncher } = await import('@capacitor/app-launcher');
  const deep = telegramDeepLink(url);
  if (deep) {
    const r = await AppLauncher.openUrl({ url: deep }).catch(() => ({ completed: false }));
    if (r.completed) return;
  }
  await AppLauncher.openUrl({ url });
}

/** Tizimning «Ulashish» oynasi. Foydalanuvchi yopib qo‘ysa ham xato emas. */
async function share(opts: { url?: string; text?: string; files?: string[] }): Promise<void> {
  const { Share } = await import('@capacitor/share');
  try {
    await Share.share(opts);
  } catch (e) {
    if (!/cancel/i.test(String((e as Error)?.message))) throw e;
  }
}

export const nativeShareLink = (url: string, text: string) => share({ url, text });

function toBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(s);
}

/** WebView blob yuklab ololmaydi: fayl keshga yoziladi va «Ulashish» oynasi ochiladi */
export async function nativeShareFile(name: string, buf: ArrayBuffer): Promise<void> {
  const { Filesystem, Directory } = await import('@capacitor/filesystem');
  const { uri } = await Filesystem.writeFile({
    path: name,
    data: toBase64(buf),
    directory: Directory.Cache,
  });
  await share({ files: [uri] });
}

/** Status bar belgilari rangi mavzuga mos */
export async function setSystemBars(theme: 'dark' | 'light'): Promise<void> {
  if (!isNative) return;
  const { SystemBars, SystemBarsStyle } = await import('@capacitor/core');
  await SystemBars.setStyle({
    style: theme === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light,
  }).catch(() => undefined);
}

let backHandler: (() => void) | null = null;

/** Sahifaning «orqaga» amali (TopBar o‘rnatadi) */
export function setBack(go: () => void): void {
  backHandler = go;
}
export function clearBack(go: () => void): void {
  if (backHandler === go) backHandler = null;
}

/**
 * Telefonning «orqaga» tugmasi: ochiq oyna → yopiladi, ichki sahifa → orqaga,
 * menyu sahifasi → bosh sahifa, bosh sahifa → ilova yig‘iladi.
 */
export async function initBackButton(home: { isHome(): boolean; go(): void }): Promise<void> {
  if (!isNative) return;
  const { App } = await import('@capacitor/app');
  await App.addListener('backButton', () => {
    if (document.querySelector('[role="dialog"]')) {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    } else if (backHandler) backHandler();
    else if (!home.isHome()) home.go();
    else void App.minimizeApp();
  });
}
