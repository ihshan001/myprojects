import { useEffect, useState } from 'react';

type Status = 'checking' | 'persistent' | 'best-effort' | 'unsupported' | 'error';
function readableSize(bytes: number) { return `${(bytes / 1024 / 1024).toFixed(1)} MB`; }
export function StorageStatus() {
  const [status, setStatus] = useState<Status>('checking');
  const [estimate, setEstimate] = useState<{ usage: number; quota: number } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let mounted = true;
    async function load() {
      const storage = navigator.storage;
      if (!storage?.persisted) { if (mounted) setStatus('unsupported'); }
      else { try { const persistent = await storage.persisted(); if (mounted) setStatus(persistent ? 'persistent' : 'best-effort'); } catch { if (mounted) setStatus('error'); } }
      if (storage?.estimate) try { const result = await storage.estimate(); if (mounted && Number.isFinite(result.usage) && Number.isFinite(result.quota) && result.usage! >= 0 && result.quota! > 0) setEstimate({ usage: result.usage!, quota: result.quota! }); } catch { /* Estimate is optional and may be unavailable. */ }
    }
    void load(); return () => { mounted = false; };
  }, []);
  async function requestPersistence() {
    if (!navigator.storage?.persist || busy) return;
    setBusy(true);
    try { setStatus(await navigator.storage.persist() ? 'persistent' : 'best-effort'); }
    catch { setStatus('error'); }
    finally { setBusy(false); }
  }
  return <div className="backup-section"><div className="inventory-subhead"><strong>Device storage</strong><span>LOCAL DEMO</span></div>
    <p className="inventory-hint" role="status">{status === 'checking' ? 'Checking browser storage…' : status === 'persistent' ? 'Browser reports persistent storage is granted.' : status === 'best-effort' ? 'Browser storage is best-effort and may be evicted under storage pressure.' : status === 'unsupported' ? 'This browser does not report persistent storage status.' : 'Could not check or request persistent storage.'}</p>
    {estimate && <p className="inventory-hint">Approximate storage for this site: {readableSize(estimate.usage)} used of {readableSize(estimate.quota)} available. Other site data may be included.</p>}
    {status === 'best-effort' && typeof navigator.storage?.persist === 'function' && <button className="secondary-button backup-button" type="button" disabled={busy} onClick={() => void requestPersistence()}>Request persistent storage</button>}
    <p className="inventory-hint">Persistence is decided by the browser and does not protect against clearing data, uninstalling, device loss or corruption. Keep a separate backup. Demo data remains unencrypted.</p>
  </div>;
}
