import type { Repo } from './repo';
import * as auth from './supabaseAuth';

/**
 * Supabase amalga oshirish — keyingi promptda (02-backend-bot-prompt.md) to‘ldiriladi.
 */
export function createSupabaseRepo(): Repo {
  const notReady = (): never => {
    throw new Error('supabaseRepo hali tayyor emas (02-backend-bot-prompt.md)');
  };
  return {
    getSession: auth.getSession,
    signIn: auth.signIn,
    signOut: auth.signOut,
    linkGoogle: auth.linkGoogle,
    loadTeamData: notReady,
    saveTeam: notReady,
    saveWorker: notReady,
    saveSite: notReady,
    saveObjectWorker: notReady,
    deleteObjectWorker: notReady,
    saveAttendance: notReady,
    deleteAttendance: notReady,
    savePayment: notReady,
    deletePayment: notReady,
    createShareLink: notReady,
    revokeShareLinks: notReady,
    getSharedView: notReady,
  };
}
