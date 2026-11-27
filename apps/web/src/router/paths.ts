/**
 * Ilova yo‘llari (URL) — bitta joyda. Havolalar faqat shu yerdan olinadi,
 * shunda yo‘l o‘zgarsa bitta faylni tahrirlash kifoya.
 */

/** Obyekt sahifasidagi tab (?tab=money). Davomat — standart, query yo‘q. */
export type SiteTab = 'money';

export const paths = {
  home: '/',
  /** Obyekt sahifalari shu prefiks bilan boshlanadi (menyuda faol belgi uchun) */
  sitePrefix: '/sites/',
  siteNew: '/sites/new',
  site: (id: string, tab?: SiteTab) => (tab ? `/sites/${id}?tab=${tab}` : `/sites/${id}`),
  siteFinish: (id: string) => `/sites/${id}/finish`,
  people: '/people',
  person: (id: string) => `/people/${id}`,
  profile: '/profile',
  archive: '/archive',
  /** Shogirdga yuboriladigan ommaviy link (faqat ko‘rish) */
  share: (token: string) => `/share/${token}`,
  login: '/login',
  /** Statik sahifa (public/privacy.html) */
  privacy: '/privacy.html',
} as const;
