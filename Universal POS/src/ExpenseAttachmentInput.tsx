import { useEffect, useRef, useState } from 'react';
import { MAX_ATTACHMENT_BYTES, validExpenseAttachment } from './expenseAttachment';

type Props = { value?: string; onChange: (value?: string) => void; onBusyChange: (busy: boolean) => void; disabled: boolean };
export function ExpenseAttachmentInput({ value, onChange, onBusyChange, disabled }: Props) {
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const seq = useRef(0);
  useEffect(() => () => { seq.current++; }, []);
  function choose(file?: File) {
    const token = ++seq.current; setError('');
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'application/pdf'].includes(file.type) || file.size > MAX_ATTACHMENT_BYTES || !file.size) { setError('Choose a JPEG, PNG or PDF no larger than 250 KB.'); return; }
    setBusy(true); onBusyChange(true);
    const reader = new FileReader();
    reader.onload = () => {
      if (token !== seq.current) return;
      if (validExpenseAttachment(reader.result)) onChange(reader.result); else setError('The file content does not match a supported format.');
      setBusy(false); onBusyChange(false);
    };
    reader.onerror = () => { if (token === seq.current) { setError('Could not read this file.'); setBusy(false); onBusyChange(false); } };
    reader.readAsDataURL(file);
  }
  function download() {
    if (!value || !validExpenseAttachment(value)) return;
    const [head, data] = value.split(','); const type = head.slice(5, head.indexOf(';'));
    const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type })); const link = document.createElement('a');
    link.href = url; link.download = `demo-expense-attachment.${type === 'application/pdf' ? 'pdf' : type === 'image/png' ? 'png' : 'jpg'}`;
    document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <div className="product-image-editor"><strong>Expense attachment <small>Optional</small></strong>
    <label className="backup-file">Choose attachment<input className="sr-only" type="file" accept="image/jpeg,image/png,application/pdf" disabled={disabled || busy} onChange={e => { choose(e.target.files?.[0]); e.target.value = ''; }}/></label>
    {value && <><button type="button" className="text-link" onClick={download} disabled={disabled || busy}>Download attachment</button><button type="button" className="text-link" onClick={() => { onChange(undefined); setError(''); }} disabled={disabled || busy}>Remove attachment</button></>}
    <small>JPEG, PNG or PDF up to 250 KB. Stored unencrypted in the demo and backup; use fictional files only. Save the expense to keep changes.</small>
    {busy && <span role="status">Reading attachment…</span>}{error && <span className="form-error" role="alert">{error}</span>}
  </div>;
}
