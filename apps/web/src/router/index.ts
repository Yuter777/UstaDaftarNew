import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { trackVisit } from '@/lib/visits';

declare module 'vue-router' {
  interface RouteMeta {
    /** login shart emas */
    public?: boolean;
    /** pastki menyu ko‘rinadi */
    nav?: boolean;
  }
}

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  scrollBehavior(_to, _from, saved) {
    return saved ?? { top: 0 };
  },
  routes: [
    {
      path: '/',
      name: 'objects',
      component: () => import('@/views/ObjectsView.vue'),
      meta: { nav: true },
    },
    {
      path: '/sites/new',
      name: 'site-new',
      component: () => import('@/views/NewSiteView.vue'),
    },
    {
      path: '/sites/:id',
      name: 'site',
      component: () => import('@/views/SiteView.vue'),
      props: true,
    },
    {
      path: '/sites/:id/finish',
      name: 'site-finish',
      component: () => import('@/views/FinishView.vue'),
      props: true,
    },
    {
      path: '/people',
      name: 'people',
      component: () => import('@/views/PeopleView.vue'),
      meta: { nav: true },
    },
    {
      path: '/people/:id',
      name: 'person',
      component: () => import('@/views/PersonView.vue'),
      props: true,
    },
    {
      path: '/profile',
      name: 'profile',
      component: () => import('@/views/ProfileView.vue'),
      meta: { nav: true },
    },
    {
      path: '/archive',
      name: 'archive',
      component: () => import('@/views/ArchiveView.vue'),
    },
    {
      path: '/share/:token',
      name: 'shared',
      component: () => import('@/views/SharedView.vue'),
      props: true,
      meta: { public: true },
    },
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/LoginView.vue'),
      meta: { public: true },
    },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
});

router.beforeEach(async (to) => {
  if (to.meta.public) return true;
  const auth = useAuthStore();
  await auth.init();
  if (!auth.session) return { name: 'login', query: { next: to.fullPath } };
  return true;
});

// Analitika: kirishlar soni (jim, ilova ishiga ta’sir qilmaydi)
router.afterEach((to) => {
  void trackVisit(to);
});
