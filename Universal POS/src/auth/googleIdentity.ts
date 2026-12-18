export type GoogleIdentityApi = {
  initialize(config: { client_id: string; nonce: string; callback: (result: { credential?: string }) => void; auto_select: boolean; error_callback?: () => void }): void;
  renderButton(parent: HTMLElement, options: { theme: string; size: string; text: string; shape: string }): void;
  disableAutoSelect(): void;
};
declare global { interface Window { google?: { accounts?: { id?: GoogleIdentityApi } } } }
let scriptPromise: Promise<GoogleIdentityApi> | null = null;
export function loadGoogleIdentity(): Promise<GoogleIdentityApi> {
  const current = window.google?.accounts?.id;
  if (current) return Promise.resolve(current);
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<GoogleIdentityApi>((resolve, reject) => {
    const script = document.createElement('script');
    let finished = false;
    const finish = (success: boolean) => {
      if (finished) return;
      finished = true; window.clearTimeout(timeout);
      const api = window.google?.accounts?.id;
      if (success && api) resolve(api);
      else { script.remove(); reject(new Error('Google sign-in could not be loaded.')); }
    };
    const timeout = window.setTimeout(() => finish(false), 12_000);
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = () => finish(true);
    script.onerror = () => finish(false);
    document.head.appendChild(script);
  }).catch(error => { scriptPromise = null; throw error; });
  return scriptPromise;
}
