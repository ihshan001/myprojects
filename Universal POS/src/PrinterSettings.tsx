import { useState, type FormEvent } from 'react';
import { Check, Printer, FileText, WifiOff } from 'lucide-react';
import { DEFAULT_PRINTER_SETTINGS, openBrowserReceiptPrint, savePrinterSettings, type PaperWidth } from './printerSettings';
import type { Store } from './domain';

type Props = { store: Store; save: (next: Store) => Promise<boolean>; saveError: string; onBusyChange: (busy: boolean) => void };
export function PrinterSettingsPanel({ store, save, saveError, onBusyChange }: Props) {
  const [width, setWidth] = useState<PaperWidth>((store.printerSettings ?? DEFAULT_PRINTER_SETTINGS).paperWidth);
  const [busy, setBusy] = useState(false); const [message, setMessage] = useState(''); const [error, setError] = useState('');
  async function submit(e: FormEvent) {
    e.preventDefault(); if (busy) return; setBusy(true); onBusyChange(true); setError(''); setMessage('');
    try { if (await save(savePrinterSettings(store, { paperWidth: width }))) setMessage('Receipt layout saved on this device.'); else setError('Could not save the layout. No changes were saved.'); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not save the layout.'); }
    finally { setBusy(false); onBusyChange(false); }
  }
  function testPrint() { setError(''); try { openBrowserReceiptPrint(); } catch { setError('The browser print dialog could not open.'); } }
  return <div className="printer-settings"><div className="printer-intro"><span><Printer size={21}/></span><div><strong>A little setup for your receipts</strong><p>Choose a layout and try a sample before printing a demo sale.</p></div></div>
    <div className="printer-info"><WifiOff size={18}/><span><strong>Browser print only</strong><small>This does not connect, discover or test a Bluetooth or USB printer. Your browser or system print dialog chooses the actual printer and paper settings.</small></span></div>
    {(saveError || error) && <p role="alert" className="form-error">{saveError || error}</p>}{message && <p role="status" className="inventory-success">{message}</p>}
    <form className="form" onSubmit={submit}><fieldset className="paper-options"><legend>Receipt layout width</legend><p>Sets the content width, not the printer’s paper size. Choose matching paper in the print dialog.</p><div>{(['58mm', '80mm', 'A4'] as const).map(option => <label className={`paper-option ${width === option ? 'selected' : ''}`} key={option}><input type="radio" name="paper-width" value={option} checked={width === option} disabled={busy} onChange={() => { setWidth(option); setMessage(''); }}/><FileText size={20}/><strong>{option === 'A4' ? 'A4' : option.replace('mm', ' mm')}</strong><small>{option === 'A4' ? 'Page layout' : 'Receipt layout'}</small></label>)}</div></fieldset><button className="primary-button full" disabled={busy}>Save receipt layout <Check size={16}/></button></form>
    <div className="printer-preview-heading"><div><strong>Sample receipt</strong><small>Preview and test without recording a sale</small></div><button type="button" className="secondary-button" disabled={busy} onClick={testPrint}><Printer size={16}/> Test print</button></div>
    <div className="receipt receipt-print sample-receipt" data-paper-width={width}><strong>{store.shopName}</strong><small>DEMO TEST PRINT · NOT A SALE</small><div className="receipt-lines"><div><span>Sample item × 1</span><strong>Rs. 100.00</strong></div></div><div className="receipt-total"><span>Sample total</span><strong>Rs. 100.00</strong></div><p>This is a layout test, not a payment or receipt for a sale.</p></div>
    <p className="inventory-hint">Printed output depends on your browser, paper, driver and printer. No automatic printing, print status, printer connection or native device support is available yet. Data and backup remain unencrypted.</p>
  </div>;
}
