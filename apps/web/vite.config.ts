import { rmSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import vue from '@vitejs/plugin-vue';
import tailwindcss from '@tailwindcss/vite';

/**
 * Android ilova (`--mode android`): index.html dagi tashqi skript va shriftlar olib tashlanadi —
 * internetsiz ochilganda ularni kutib qolmasin (shrift ilova ichida: src/styles/native.ts).
 */
function offlineHtml(): Plugin {
  return {
    name: 'usta-offline-html',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) =>
        html
          .replace(/<script[^>]*telegram-web-app\.js[^>]*><\/script>/, '')
          .replace(
            /<link[^>]*fonts\.(?:googleapis|gstatic)\.com[^>]*?(?:onload="[^"]*"\s*)?\/>/g,
            '',
          ),
    },
    // public/ dagi bot fayllari (APK’ning o‘zi, videolar) ilova ichiga tushmasin
    closeBundle() {
      for (const dir of ['app', 'video']) {
        rmSync(fileURLToPath(new URL(`./dist-android/${dir}`, import.meta.url)), {
          recursive: true,
          force: true,
        });
      }
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [vue(), tailwindcss(), ...(mode === 'android' ? [offlineHtml()] : [])],
  build: {
    outDir: mode === 'android' ? 'dist-android' : 'dist',
    // exceljs (~930 kB) alohida chunk, faqat Excel yuklab olinganda yuklanadi
    chunkSizeWarningLimit: 1000,
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: { host: true },
}));
