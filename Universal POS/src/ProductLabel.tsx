import { useEffect, useRef, useState } from 'react';
import JsBarcode from 'jsbarcode';
import QRCode from 'qrcode';
import { formatMoney, lookupBarcode, type Product, type Store } from './domain';
import { canEncodeCode128 } from './productCodes';

export function ProductLabel({ store, product }: { store: Store; product: Product }) {
  const [variantId, setVariantId] = useState(product.variants?.[0]?.id ?? '');
  const [format, setFormat] = useState<'barcode' | 'qr'>('barcode');
  const [qr, setQr] = useState('');
  const [error, setError] = useState('');
  const svg = useRef<SVGSVGElement>(null);
  const variant = product.variants?.find(v => v.id === variantId);
  const code = variant?.barcode ?? (product.variants === undefined ? product.barcode : '') ?? '';
  let matches: ReturnType<typeof lookupBarcode> = [];
  let invalid = false;
  try { if (code) matches = lookupBarcode(store, code); } catch { invalid = true; }
  const unique = matches.length === 1 && matches[0].product.id === product.id && matches[0].variant?.id === variant?.id;
  const valid128 = canEncodeCode128(code);
  useEffect(() => {
    let active = true;
    setQr(''); setError('');
    if (!code || !unique) return;
    if (format === 'barcode') {
      if (!valid128) { setError('Code 128 requires printable ASCII characters. Choose QR or change the code.'); return; }
      try { if (svg.current) JsBarcode(svg.current, code, { format: 'CODE128', displayValue: false, margin: 12, height: 54 }); }
      catch { setError('This code cannot be rendered as Code 128.'); }
    } else QRCode.toDataURL(code, { errorCorrectionLevel: 'M', margin: 4, width: 240 }).then(url => { if (active) setQr(url); }).catch(() => { if (active) setError('This code could not be rendered as QR.'); });
    return () => { active = false; };
  }, [code, format, unique, valid128]);
  const ready = !!code && unique && !error && (format === 'barcode' ? valid128 : !!qr);
  return <div className="label-panel"><p className="inventory-hint">Preview one label at a time. This opens your browser’s print dialog; test the result with your printer and scanner before use.</p>
    {product.variants !== undefined && <label className="label-choice">Variation<select value={variantId} onChange={e => setVariantId(e.target.value)}><option value="" disabled>Select a variation</option>{product.variants.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</select></label>}
    <label className="label-choice">Code format<select value={format} onChange={e => setFormat(e.target.value as 'barcode' | 'qr')}><option value="barcode">Code 128 barcode</option><option value="qr">QR code</option></select></label>
    {!code && <p className="inventory-hint">Add and save a barcode for this item before making a label.</p>}
    {!!code && !unique && <p className="form-error" role="alert">{invalid ? 'This saved code is invalid. Edit it before printing.' : 'This code belongs to more than one item. Fix the duplicate before printing.'}</p>}
    {error && <p className="form-error" role="alert">{error}</p>}
    {code && unique && <div className="label-print" aria-label="Label preview"><strong>{product.name}{variant ? ` · ${variant.name}` : ''}</strong><b>{formatMoney(variant?.price ?? product.price)}</b>{format === 'barcode' ? <svg ref={svg} role="img" aria-label="Code 128 label"/> : qr ? <img src={qr} alt="QR code label"/> : <span>Preparing QR…</span>}<span className="label-code">{code}</span></div>}
    <button type="button" className="secondary-button" disabled={!ready} onClick={() => window.print()}>Print label</button>
  </div>;
}
