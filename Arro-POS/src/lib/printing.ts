/**
 * printing.ts — receipt delivery: print, PDF, WhatsApp.
 * All three paths are offline-capable.
 */

import { Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { Linking } from 'react-native';
import { whatsappNumber } from './format';
import { getDatabase } from '../db';
import { getSetting } from '../db/repositories/backoffice';
import { buildReceipt } from './escpos';

export interface PrintResult {
  ok: boolean;
  uri?: string;
  error?: string;
}

function safeName(billNumber: string) {
  return billNumber.replace(/[^\w\-]+/g, '_');
}

/** Open the OS print dialog (thermal 58/80mm or A4). */
export async function printHtml(html: string, width: '58' | '80' | 'a4'): Promise<PrintResult> {
  try {
    if (width === 'a4') {
      await Print.printAsync({ html, width: 595, height: 842 });
    } else {
      await Print.printAsync({ html });
    }
    return { ok: true };
  } catch (error) {
    return { ok: false, error: String(error) };
  }
}

/** Render to a PDF file, cached for sharing on Android/iOS/web. */
export async function createPdf(html: string, billNumber: string, width: '58' | '80' | 'a4'): Promise<PrintResult> {
  try {
    const { uri } = await Print.printToFileAsync({
      html,
      width: width === '58' ? 164 : width === '80' ? 227 : 595,
      height: width === '58' ? 600 : width === '80' ? 700 : 842,
      base64: false,
    });
    try {
      const target = new File(Paths.cache, `${safeName(billNumber)}.pdf`);
      if (target.exists) target.delete();
      new File(uri).move(target);
      return { ok: true, uri: target.uri };
    } catch {
      return { ok: true, uri };
    }
  } catch (error) {
    return { ok: false, error: String(error) };
  }
}

/** Share the bill as a PDF (WhatsApp, email, AirDrop, Drive…). */
export async function sharePdf(html: string, billNumber: string, width: '58' | '80' | 'a4'): Promise<PrintResult> {
  const pdf = await createPdf(html, billNumber, width);
  if (!pdf.ok || !pdf.uri) return pdf;
  try {
    if (Platform.OS === 'web') {
      return pdf;
    }
    if (!(await Sharing.isAvailableAsync())) return { ok: false, error: 'sharing-unavailable', uri: pdf.uri };
    await Sharing.shareAsync(pdf.uri, { mimeType: 'application/pdf', dialogTitle: billNumber, UTI: 'com.adobe.pdf' });
    return { ok: true, uri: pdf.uri };
  } catch (error) {
    return { ok: false, error: String(error), uri: pdf.uri };
  }
}

/** Open WhatsApp with a pre-filled bill message; falls back to the generic share sheet. */
export async function shareViaWhatsApp(text: string, phone?: string | null): Promise<PrintResult> {
  const number = whatsappNumber(phone);
  const url = number ? `https://wa.me/${number}?text=${encodeURIComponent(text)}` : `https://wa.me/?text=${encodeURIComponent(text)}`;
  try {
    await Linking.openURL(url);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: String(error) };
  }
}

/**
 * Print a receipt straight to the saved Bluetooth printer.
 *
 * Returns ok: false with a reason when no printer is saved, so the caller can
 * fall back to the OS dialog rather than failing the sale. A receipt that cannot
 * print must never block taking money.
 */
export async function printViaBluetooth(
  data: Parameters<typeof buildReceipt>[0],
  width: '58' | '80' = '58',
): Promise<PrintResult> {
  try {
    const db = await getDatabase();
    const id = await getSetting(db, 'printer.ble_id');
    if (!id) return { ok: false, error: 'no-printer' };
    const { sendToPrinter } = await import('./thermalPrinter');
    await sendToPrinter(id, buildReceipt(data, width));
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}
