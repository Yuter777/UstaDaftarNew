// Bot matnlari — qisqa, o‘zbekcha.
export const T = {
  start: 'Salom! Bu — Usta Daftar: davomat va hisob daftari.\nPastdagi tugmani bosing.',
  open: 'Daftarni ochish',
  hint: 'Daftar shu yerda ochiladi 👇',
  notifyTitle: 'Eslatmalar:',
  notifyAttendance: (on: boolean) => `${on ? '✅' : '⬜️'} 18:00 — davomat`,
  notifyPromise: (on: boolean) => `${on ? '✅' : '⬜️'} 09:00 — mijoz va’dasi`,
  noProfile: 'Avval daftarni bir marta oching.',
  saved: 'Saqlandi',
};

/** Keyinroq: guruhda "keldim / kelmadim / ketaman" orqali avtomatik davomat */
export const features = {
  groupAttendance: false,
};
