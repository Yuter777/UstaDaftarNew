import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import { router } from './router';
import { i18n } from './i18n';
import { initBackButton, isNative } from './lib/native';
import { telegram } from './lib/telegram';
import { paths } from './router/paths';
import { useSettingsStore } from './stores/settings';
import './styles/main.css';

telegram.init();
// Web’da shrift Google Fonts’dan; ilovada internetsiz ham bo‘lishi uchun ichida
if (isNative) void import('./styles/native');

const app = createApp(App);
app.use(createPinia());
app.use(i18n);
useSettingsStore();
app.use(router);
app.mount('#app');
void initBackButton({
  isHome: () =>
    router.currentRoute.value.path === paths.home || !!router.currentRoute.value.meta.public,
  go: () => void router.push(paths.home),
});

// Kirish (Telegram → sessiya) va birinchi sahifa tayyor bo‘lgach yuklanish ekranini olib tashlash
router
  .isReady()
  .catch(() => {})
  .finally(() => {
    const splash = document.getElementById('splash');
    if (!splash) return;
    splash.classList.add('hide');
    setTimeout(() => splash.remove(), 250);
  });
