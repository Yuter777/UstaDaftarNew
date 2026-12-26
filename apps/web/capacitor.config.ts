import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'uz.ustadaftar.app',
  appName: 'Usta Daftar',
  webDir: 'dist-android',
  // Origin `https://localhost` — edge function’lar CORS’i localhost’ga ruxsat beradi.
  // O‘zgartirmang: localStorage shu origin’ga bog‘langan (yuborilmagan yozuvlar yo‘qoladi).
  server: { androidScheme: 'https', hostname: 'localhost' },
  android: { backgroundColor: '#141311' },
  plugins: {
    SystemBars: { insetsHandling: 'css', initialViewportFitValueHint: 'cover', style: 'DARK' },
  },
};

export default config;
