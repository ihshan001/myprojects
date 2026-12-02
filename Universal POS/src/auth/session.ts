import type { GoogleIdentity } from './verify';
let session: GoogleIdentity | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
export function getSession(): GoogleIdentity | null {
  if (session && session.expiresAt <= Date.now()) clearSession();
  return session;
}
export function setSession(identity: GoogleIdentity): void {
  if (timer) clearTimeout(timer);
  session = identity;
  timer = setTimeout(clearSession, Math.min(Math.max(0, identity.expiresAt - Date.now()), 2_147_483_647));
  listeners.forEach(fn => fn());
}
export function clearSession(): void {
  if (timer) clearTimeout(timer);
  timer = undefined;
  session = null;
  listeners.forEach(fn => fn());
}
export function subscribeSession(fn: () => void): () => void { listeners.add(fn); return () => listeners.delete(fn); }
