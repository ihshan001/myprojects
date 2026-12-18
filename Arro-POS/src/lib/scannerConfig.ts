/**
 * Which barcode formats the scanner listens to.
 *
 * The list was hardcoded in the camera sheet. Shops that only stock retail
 * goods do not want QR and ITF-14 enabled: every extra format costs scan time
 * and adds a way to misread a label.
 */
import { getDatabase } from '../db';
import { getSetting, setSetting } from '../db/repositories/backoffice';

export const ALL_BARCODE_TYPES = [
  'ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39', 'qr', 'itf14',
] as const;

export type BarcodeType = (typeof ALL_BARCODE_TYPES)[number];

/** The sensible default for a grocery or general shop. */
export const DEFAULT_FORMATS: BarcodeType[] = ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128'];

const KEY = 'scanner_formats';

/**
 * Never returns an empty list: a scanner with no formats would silently fail to
 * read anything, which looks like a broken camera rather than a setting.
 */
export async function readScannerFormats(): Promise<BarcodeType[]> {
  try {
    const db = await getDatabase();
    const raw = await getSetting(db, KEY);
    if (!raw) return DEFAULT_FORMATS;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_FORMATS;
    const valid = parsed.filter((v): v is BarcodeType =>
      typeof v === 'string' && (ALL_BARCODE_TYPES as readonly string[]).includes(v));
    return valid.length ? valid : DEFAULT_FORMATS;
  } catch {
    return DEFAULT_FORMATS;
  }
}

export async function writeScannerFormats(formats: BarcodeType[]): Promise<void> {
  const db = await getDatabase();
  await setSetting(db, KEY, JSON.stringify(formats.length ? formats : DEFAULT_FORMATS));
}
