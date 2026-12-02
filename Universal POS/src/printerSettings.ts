import type { Store } from './domain.ts';

export type PaperWidth = '58mm' | '80mm' | 'A4';
export type PrinterSettings = { paperWidth: PaperWidth };
export const DEFAULT_PRINTER_SETTINGS: PrinterSettings = { paperWidth: '80mm' };
export function validPrinterSettings(value: unknown): value is PrinterSettings {
  return !!value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 1 && ['58mm', '80mm', 'A4'].includes((value as PrinterSettings).paperWidth);
}
export function savePrinterSettings(store: Store, settings: PrinterSettings): Store {
  if (!validPrinterSettings(settings)) throw new Error('Choose a supported receipt layout width.');
  return { ...store, printerSettings: { ...settings } };
}
/** Browser print only: the OS print dialog, printer and physical outcome remain outside app control. */
export function openBrowserReceiptPrint(): void {
  document.body.classList.add('print-receipt');
  const cleanup = () => { document.body.classList.remove('print-receipt'); window.removeEventListener('afterprint', cleanup); };
  window.addEventListener('afterprint', cleanup);
  try { window.print(); } catch (e) { cleanup(); throw e; }
}
