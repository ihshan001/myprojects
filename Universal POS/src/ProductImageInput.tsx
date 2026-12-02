import { useEffect, useRef, useState } from 'react';
export function ProductImageInput({ value, onChange, onBusyChange, kind = 'product' }: { value: string; onChange: (value: string) => void; onBusyChange: (busy: boolean) => void; kind?: 'product' | 'logo' }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);
  useEffect(() => () => { seq.current++; }, []);
  function markBusy(value: boolean) { setBusy(value); onBusyChange(value); }
  async function choose(file?: File) {
    const current = ++seq.current;
    setError('');
    if (!file) { markBusy(false); return; }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) { setError('Choose a JPEG, PNG or WebP image up to 10 MB.'); markBusy(false); return; }
    markBusy(true);
    let objectUrl = '';
    try {
      objectUrl = URL.createObjectURL(file);
      const image = new Image(); image.src = objectUrl;
      await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error('This image could not be decoded.')); });
      if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth > 6000 || image.naturalHeight > 6000) throw new Error('Image dimensions must be 6000 pixels or less.');
      const ratio = Math.min(1, 512 / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio)); canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
      const context = canvas.getContext('2d'); if (!context) throw new Error('This browser cannot process the image.');
      context.fillStyle = '#ffffff'; context.fillRect(0, 0, canvas.width, canvas.height); context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const result = canvas.toDataURL('image/jpeg', 0.72);
      if (result.length > 200_000) throw new Error('The processed image is too large. Choose a simpler image.');
      if (current === seq.current) onChange(result);
    } catch (e) { if (current === seq.current) setError(e instanceof Error ? e.message : 'Could not read this image.'); }
    finally { if (objectUrl) URL.revokeObjectURL(objectUrl); if (current === seq.current) markBusy(false); }
  }
  return <div className="product-image-editor"><strong>{kind === 'logo' ? 'Business logo' : 'Product image'} <small>Optional</small></strong>{value && <img src={value} alt={kind === 'logo' ? 'Business logo preview' : 'Product image preview'}/>}<div className="product-image-actions"><label className="backup-file">Choose image<input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e => { void choose(e.target.files?.[0]); e.target.value = ''; }}/></label><label className="backup-file">Take photo<input className="sr-only" type="file" accept="image/*" capture="environment" disabled={busy} onChange={e => { void choose(e.target.files?.[0]); e.target.value = ''; }}/></label></div>{value && <button className="text-link" type="button" onClick={() => { ++seq.current; markBusy(false); onChange(''); }}>Remove image</button>}<small>JPEG, PNG or WebP up to 10 MB, resized on this device. Camera availability depends on your browser or device. {kind === 'logo' ? 'Stored unencrypted in this demo and its backups; use a fictional image.' : 'Saved locally after you save the product; CSV excludes images.'}</small>{busy && <span role="status">Processing image…</span>}{error && <span role="alert" className="form-error">{error}</span>}</div>;
}
