import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CloudOff, Download, FileUp, ShieldCheck } from 'lucide-react';
import { exportDemoBackup, importDemoBackup, MAX_BACKUP_BYTES } from './demoBackup';
import type { Store } from './domain';
import { StorageStatus } from './StorageStatus';

type Backup = Awaited<ReturnType<typeof importDemoBackup>>;
export function DemoBackupPanel({ store, onRestore, saveError, checkRecovery, onUndoRecovery, onDownloadStarted }: { store: Store; onRestore: (store: Store) => Promise<boolean>; saveError: string; checkRecovery: () => Promise<boolean>; onUndoRecovery: () => Promise<boolean>; onDownloadStarted?: () => void }) {
  const [backup, setBackup] = useState<Backup | null>(null);
  const [fileName, setFileName] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const sequence = useRef(0);
  const [recovery, setRecovery] = useState<'checking' | 'available' | 'none' | 'error'>('checking');
  const [recoveryConfirmed, setRecoveryConfirmed] = useState(false);
  useEffect(() => {
    let active = true;
    void checkRecovery().then(value => { if (active) setRecovery(value ? 'available' : 'none'); }, () => { if (active) setRecovery('error'); });
    return () => { active = false; };
    // Check once when the panel opens; the repository checks the revision again on undo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  async function undo() {
    if (!recoveryConfirmed || busy) return;
    setError(''); setBusy(true);
    try { if (!await onUndoRecovery()) setError('Could not recover the previous demo.'); }
    finally { setBusy(false); }
  }
  async function download() {
    setError(''); setMessage(''); setBusy(true);
    try {
      const json = await exportDemoBackup(store);
      const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url; link.download = `universal-pos-demo-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link); link.click(); link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      onDownloadStarted?.();
      setMessage('Backup download started. Keep it somewhere safe.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not create a backup.'); }
    finally { setBusy(false); }
  }
  async function choose(file?: File) {
    const current = ++sequence.current;
    setBackup(null); setFileName(''); setConfirmed(false); setMessage(''); setError('');
    if (!file) return;
    setBusy(true);
    try {
      if (file.size > MAX_BACKUP_BYTES) throw new Error('The backup is too large (10 MB maximum).');
      const parsed = await importDemoBackup(await file.text());
      if (sequence.current === current) { setBackup(parsed); setFileName(file.name); }
    } catch (e) { if (sequence.current === current) setError(e instanceof Error ? e.message : 'Could not read backup.'); }
    finally { if (sequence.current === current) setBusy(false); }
  }
  async function restore() {
    if (!backup || !confirmed || busy) return;
    setError(''); setBusy(true);
    try { if (!await onRestore(backup.store)) setError('Restore failed. Your existing demo has not been replaced.'); }
    finally { setBusy(false); }
  }
  return <div className="backup-panel"><div className="backup-cloud-note"><span><CloudOff size={19}/></span><div><strong>Google Drive &amp; device sync</strong><small>Not connected. This demo cannot upload backups or sync devices. You can manually move a downloaded JSON file, then select it here to restore; anyone with that unencrypted file can read it.</small></div></div><div className="backup-warning"><AlertTriangle size={18}/><span><strong>Keep your backup private</strong><small>Files are not encrypted. Anyone with the file can read or alter it. The checksum detects accidental changes, not authenticity. This is not a secure business backup.</small></span></div><StorageStatus/><div className="backup-section"><div className="inventory-subhead"><strong>Recent replacement recovery</strong><span>LOCAL ONLY</span></div><p className="inventory-hint">A reset or backup restore keeps one unencrypted local checkpoint until the next saved change. It is not a backup and is lost if device storage is cleared. Export a separate copy before replacing data.</p>{recovery === 'checking' && <p className="inventory-hint" role="status">Checking recovery checkpoint…</p>}{recovery === 'error' && <p className="form-error" role="alert">Could not check the recovery checkpoint. Reload and try again.</p>}{recovery === 'none' && <p className="inventory-hint">No checkpoint available.</p>}{recovery === 'available' && <><p className="inventory-hint">A checkpoint from the last reset or restore is available. Recovering it replaces the current demo and consumes the checkpoint.</p><label className="backup-confirm"><input type="checkbox" checked={recoveryConfirmed} onChange={e => setRecoveryConfirmed(e.target.checked)}/><span>I understand this replaces the current demo with the previous one.</span></label><button className="secondary-button backup-button" disabled={!recoveryConfirmed || busy} onClick={() => void undo()}>Recover previous demo</button></>}</div><div className="backup-section"><div className="inventory-subhead"><strong>Save a copy</strong><span>THIS DEVICE</span></div><p className="inventory-hint">Download your current demo products, stock movements, sales, refunds, held baskets, customers, credit payments, suppliers, purchases, expenses, cash registers, quick-sale favourites and shop settings as a JSON file.</p><button className="secondary-button backup-button" onClick={download} disabled={busy}><Download size={16}/> Download demo backup</button></div><div className="backup-section"><div className="inventory-subhead"><strong>Restore a copy</strong><span>REPLACES CURRENT DEMO</span></div><p className="inventory-hint">Choose a Universal POS demo backup. We'll check it before changing anything.</p><label className="backup-file"><FileUp size={17}/> Choose backup file<input className="sr-only" type="file" accept=".json,application/json" disabled={busy} onChange={e => { void choose(e.target.files?.[0]); e.target.value = ''; }}/></label>{backup && <div className="backup-preview"><div className="backup-preview-title"><ShieldCheck size={18}/><span><strong>File structure checked</strong><small>{fileName}</small></span></div><p>{backup.store.products.length} products · {(backup.store.favouriteProductIds ?? []).length} favourites · {(backup.store.customers ?? []).length} customers · {(backup.store.creditPayments ?? []).length} credit payments · {(backup.store.expenses ?? []).length} expenses · {(backup.store.cashSessions ?? []).length} cash registers · {(backup.store.suppliers ?? []).length} suppliers · {(backup.store.purchases ?? []).length} purchases · {backup.store.sales.length} sales · {(backup.store.refunds ?? []).length} refunds · {backup.store.movements.length} stock movements · {(backup.store.heldSales ?? []).length} held sales</p><small>Created {new Date(backup.createdAt).toLocaleString('en-LK')}</small><label className="backup-confirm"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)}/><span>I understand this replaces my current demo. The local recovery checkpoint is temporary and is not a backup.</span></label><button className="primary-button full" disabled={!confirmed || busy} onClick={restore}>Replace demo with backup</button></div>}</div>{message && <p className="inventory-success" role="status">{message}</p>}{(saveError || error) && <p className="form-error inventory-feedback" role="alert">{saveError || error}</p>}</div>;
}
