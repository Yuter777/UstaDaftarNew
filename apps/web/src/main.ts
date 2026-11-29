import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import { router } from './router';
import { i18n } from './i18n';
import { telegram } from './lib/telegram';
import { useSettingsStore } from './stores/settings';
import './styles/main.css';

telegram.init();

const app = createApp(App);
app.use(createPinia());
app.use(i18n);
useSettingsStore();
app.use(router);
app.mount('#app');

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
