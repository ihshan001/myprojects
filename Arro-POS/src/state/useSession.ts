/**
 * useSession — who is signed in at the counter.
 *
 * This is attribution, not security. It records which staff member rang a bill
 * so reports and the activity log can say who did what; it does not encrypt
 * anything or stop someone who picks up the phone. The app lock (PIN on launch)
 * is the actual barrier, and the in-app copy says so.
 */
import { create } from 'zustand';
import type { Staff } from '../core/types';

interface SessionState {
  staff: Staff | null;
  signIn: (staff: Staff) => void;
  signOut: () => void;
}

export const useSession = create<SessionState>((set) => ({
  staff: null,
  signIn: (staff) => set({ staff }),
  signOut: () => set({ staff: null }),
}));

/** The name to put on a sale: the signed-in cashier, or Owner when nobody signed in. */
export function currentStaffName(): string {
  return useSession.getState().staff?.name ?? 'Owner';
}
