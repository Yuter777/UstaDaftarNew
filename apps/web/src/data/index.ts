import { createMockRepo } from './mockRepo';
import type { Repo } from './repo';
import { createSupabaseRepo } from './supabaseRepo';

export const dataSource: 'mock' | 'supabase' =
  import.meta.env.VITE_DATA_SOURCE === 'supabase' ? 'supabase' : 'mock';

let instance: Repo | null = null;

export function getRepo(): Repo {
  if (!instance) instance = dataSource === 'supabase' ? createSupabaseRepo() : createMockRepo();
  return instance;
}

export type * from './repo';
