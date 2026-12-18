import { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { LockKeyhole, LogOut } from 'lucide-react';
import { readGoogleClientId } from './config';
import { loadGoogleIdentity } from './googleIdentity';
import { clearSession, getSession, setSession, subscribeSession } from './session';
import { verifyGoogleCredential } from './verify';

export function GoogleAccount() {
  const clientId = readGoogleClientId(import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID);
  const native = Capacitor.getPlatform() !== 'web';
  const [session, setCurrent] = useState(getSession);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const button = useRef<HTMLDivElement>(null);
  useEffect(() => subscribeSession(() => setCurrent(getSession())), []);
  useEffect(() => {
    if (!clientId || native || session) return;
    let active = true;
    let verifying = false;
    let used = false;
    setLoading(true); setError('');
    const bytes = new Uint8Array(32);
    try { crypto.getRandomValues(bytes); } catch { setLoading(false); setError('This browser cannot safely start sign-in.'); return; }
    const nonce = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
    loadGoogleIdentity().then(api => {
      if (!active || !button.current) return;
      api.initialize({ client_id: clientId, nonce, auto_select: false, error_callback: () => { if (active) setError('Google sign-in could not open. Check your browser settings and try again.'); }, callback: async response => {
        if (!active || verifying || used || !response.credential) return;
        verifying = true; setLoading(true); setError('');
        try {
          const identity = await verifyGoogleCredential(response.credential, clientId, nonce);
          if (!active) return;
          used = true; setSession(identity);
        } catch { if (active) setError('Google identity could not be verified. Check your connection and try again.'); }
        finally { verifying = false; if (active) setLoading(false); }
      } });
      button.current.replaceChildren();
      api.renderButton(button.current, { theme: 'outline', size: 'large', text: 'continue_with', shape: 'pill' });
      setLoading(false);
    }).catch(() => { if (active) { setLoading(false); setError('Google sign-in could not load. Check your connection and try again.'); } });
    return () => { active = false; };
  }, [clientId, native, session, attempt]);
  function signOut() { clearSession(); window.google?.accounts?.id?.disableAutoSelect(); setError(''); }
  return <section className="account-panel"><div className="account-icon"><LockKeyhole size={22}/></div><h3>{session ? 'Google identity verified' : 'Your account, coming together'}</h3><p>{session ? 'This identity is held in memory only. A registered business workspace and cloud backup are not available yet.' : 'Google sign-in is separate from the local demo. Signing in will not upload, convert, or mix demo data.'}</p><div className="account-note">{native ? 'Android Google sign-in is not configured or tested yet. Use the web preview for the sign-in prototype.' : !clientId ? 'Google sign-in is not configured yet. Add a Google Web client ID and authorize this origin in Google Cloud Console.' : 'Prototype only: verification requires internet; identity lasts until it expires or the page closes. It does not create a secure business session.'}</div>{error && <p className="form-error" role="alert">{error}</p>}{!native && clientId && !session && <><div className="google-button-container" ref={button}/>{loading && <p className="inventory-hint" role="status">Connecting to Google…</p>}{error && <button className="secondary-button account-button" onClick={() => setAttempt(n => n + 1)}>Try again</button>}</>}{session && <button className="secondary-button account-button" onClick={signOut}><LogOut size={16}/> Clear this identity</button>}<small>Don't enter real shop data in this early demo.</small></section>;
}
