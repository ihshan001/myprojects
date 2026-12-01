/**
 * ESC/POS — the byte commands a thermal receipt printer understands.
 *
 * Kept completely free of React Native and Bluetooth so it can be tested on a
 * computer. The risky part of thermal printing is not the radio, it is the byte
 * sequence: a wrong control code prints a page of garbage or nothing at all, and
 * you only find out standing at the counter.
 *
 * Character encoding is the sharp edge. ESC/POS printers are usually set to a
 * single-byte code page and will print mojibake for anything outside it, so text
 * is transliterated to ASCII by default and the printer's code page is selected
 * explicitly rather than assumed.
 */

/** A 58mm printer fits 32 characters at normal width, 80mm fits 48. */
export const CHARS_58MM = 32;
export const CHARS_80MM = 48;

export const ESC = 0x1b;
export const GS = 0x1d;
export const LF = 0x0a;

export type Align = 'left' | 'center' | 'right';
export type PaperWidth = '58' | '80';

/**
 * ESC/POS printers rarely carry Sinhala or Tamil glyphs, and the single-byte
 * code pages differ per model. Rather than print a page of question marks, map
 * the characters we can and substitute the rest. The receipt is not the legal
 * record - the screen and the exported PDF are - so a readable approximation is
 * better than a broken one, and this function makes that choice explicit.
 */
export function toAscii(input: string): string {
  const map: Record<string, string> = {
    '–': '-', '—': '-', '‘': "'", '’': "'", '“': '"', '”': '"', '…': '...',
    '×': 'x', '÷': '/', '•': '*', '€': 'EUR', '£': 'GBP', '¥': 'JPY',
    '₹': 'Rs', '₨': 'Rs', 'රු': 'Rs', 'ரூ': 'Rs',
  };
  // Currency words have to be handled as whole sequences. 'රු' is TWO code
  // points (0DBB + 0DD4), so a per-character map never sees it - my first
  // version printed '??' where the receipt needed 'Rs'. Same for 'ரூ'.
  const words: [RegExp, string][] = [
    [/\u0DBB\u0DD4/g, 'Rs'],   // Sinhala ru
    [/\u0DBB\u0DD2/g, 'Rs'],
    [/\u0BB0\u0BC2/g, 'Rs'],   // Tamil ruu
  ];
  let working = input;
  for (const [re, replacement] of words) working = working.replace(re, replacement);

  // A word written in a script the printer cannot draw becomes ONE '?', not a
  // run of them and not nothing. Dropping every Sinhala code point (my first
  // attempt) left a blank product line, which is worse than a marker: the
  // receipt would not say what was sold.
  const out: string[] = [];
  for (const token of working.split(/(\s+)/)) {
    if (/^\s*$/.test(token)) { out.push(token); continue; }
    let word = '';
    let unrepresentable = false;
    for (const ch of token) {
      if (map[ch]) { word += map[ch]; continue; }
      const code = ch.codePointAt(0) ?? 0;
      if (code < 128) { word += ch; continue; }
      if (code >= 0x0300 && code <= 0x036f) continue; // combining marks: silent
      unrepresentable = true; // Sinhala/Tamil/anything else: mark the word
    }
    out.push(unrepresentable && !word ? '?' : word);
  }
  return out.join('');
}

export class EscPosBuilder {
  private parts: number[] = [];
  private cols: number;

  constructor(width: PaperWidth = '58') {
    this.cols = width === '80' ? CHARS_80MM : CHARS_58MM;
  }

  private push(...bytes: number[]): this {
    this.parts.push(...bytes);
    return this;
  }

  /** ESC @ — resets the printer to a known state. Always send this first. */
  init(): this {
    return this.push(ESC, 0x40);
  }

  text(s: string): this {
    // Buffer is a Node global and does not exist in React Native - using it
    // here would compile clean and crash on the phone. charCodeAt keeps the
    // bytes in the printable ASCII range that toAscii guarantees.
    const ascii = toAscii(s);
    for (let i = 0; i < ascii.length; i += 1) {
      const code = ascii.charCodeAt(i);
      this.parts.push(code > 0xff ? 0x3f : code);
    }
    return this;
  }

  line(s = ''): this {
    this.text(s);
    return this.push(LF);
  }

  align(a: Align): this {
    return this.push(ESC, 0x61, a === 'left' ? 0 : a === 'center' ? 1 : 2);
  }

  bold(on: boolean): this {
    return this.push(ESC, 0x45, on ? 1 : 0);
  }

  /** 0 normal, 1 double height, 2 double width, 3 both. */
  size(n: 0 | 1 | 2 | 3): this {
    return this.push(GS, 0x21, n);
  }

  feed(n = 1): this {
    return this.push(ESC, 0x64, n);
  }

  /**
   * Cut the paper. 0x41 with 3 leaves a small uncut tab so the next job can
   * start cleanly; a full cut (0) can jam on cheaper mechanisms.
   */
  cut(): this {
    return this.push(GS, 0x56, 0x41, 3);
  }

  /** Open the cash drawer wired to the printer's kick-out port. */
  openDrawer(pin: 0 | 1 = 0): this {
    return this.push(ESC, 0x70, pin, 60, 120);
  }

  /** Code page. 16 is CP1252, 3 is CP858, 0 is CP437. */
  codePage(n: number): this {
    return this.push(ESC, 0x74, n);
  }

  /**
   * A label/value pair padded to the paper width, price last.
   *
   * Uses the width of the ASCII-transliterated text, not the original, or the
   * columns drift as soon as a rupee sign appears in the name.
   */
  pair(left: string, right: string): this {
    const l = toAscii(left);
    const r = toAscii(right);
    const gap = Math.max(1, this.cols - l.length - r.length);
    return this.line(l + ' '.repeat(gap) + r);
  }

  divider(char = '-'): this {
    return this.line(char.repeat(this.cols));
  }

  get columns(): number {
    return this.cols;
  }

  /** The bytes to write to the printer's characteristic. */
  build(): Uint8Array {
    return Uint8Array.from(this.parts);
  }
}

export interface ReceiptLine {
  name: string;
  qty: number;
  amountMinor: number;
}

export interface ReceiptData {
  shopName: string;
  shopPhone?: string | null;
  number: string;
  dateText: string;
  lines: ReceiptLine[];
  subtotalMinor: number;
  vatMinor?: number;
  totalMinor: number;
  paidMinor?: number;
  dueMinor?: number;
  footer?: string | null;
  currency: string;
}

/** Money as the printer will show it: no symbol the code page cannot carry. */
function money(minor: number, currency: string): string {
  const sign = minor < 0 ? '-' : '';
  const v = Math.abs(minor) / 100;
  return `${sign}${currency} ${v.toFixed(2)}`;
}

/**
 * A complete receipt, built from plain data.
 *
 * Kept separate from the screen so the layout can be tested after the printer
 * has already gone wrong once in the shop.
 */
export function buildReceipt(d: ReceiptData, width: PaperWidth = '58'): Uint8Array {
  const b = new EscPosBuilder(width);
  b.init();
  b.codePage(16); // CP1252 covers the Latin text we transliterate to.
  b.align('center');
  b.bold(true).size(3).line(d.shopName).size(0).bold(false);
  if (d.shopPhone) b.line(d.shopPhone);
  b.align('left');
  b.divider();
  b.pair(d.number, d.dateText);
  b.divider();

  // Long item names wrap rather than truncate: a receipt that hides what was
  // sold is not a receipt.
  for (const l of d.lines) {
    const qty = `${l.qty}`;
    const amount = money(l.amountMinor, d.currency);
    const gap = Math.max(1, b.columns - toAscii(l.name).length - qty.length - amount.length - 2);
    if (toAscii(l.name).length + qty.length + amount.length + 2 <= b.columns) {
      b.line(`${toAscii(l.name)}${' '.repeat(gap)}${qty} ${amount}`);
    } else {
      b.line(toAscii(l.name));
      b.line(`${' '.repeat(Math.max(0, b.columns - qty.length - amount.length - 1))}${qty} ${amount}`);
    }
  }

  b.divider();
  b.pair('Subtotal', money(d.subtotalMinor, d.currency));
  if (d.vatMinor) b.pair('VAT', money(d.vatMinor, d.currency));
  b.bold(true).pair('TOTAL', money(d.totalMinor, d.currency)).bold(false);
  if (typeof d.paidMinor === 'number') b.pair('Paid', money(d.paidMinor, d.currency));
  if (d.dueMinor) b.pair('Balance due', money(d.dueMinor, d.currency));

  if (d.footer) {
    b.divider();
    b.align('center').line(d.footer);
  }
  b.feed(3).cut();
  return b.build();
}

/**
 * Base64 for the Bluetooth write.
 *
 * React Native has no Buffer, and btoa exists on Android's JS runtime but not
 * under node, so the encoding is done by hand. It is here rather than in the
 * Bluetooth file so it can be tested on a computer.
 */
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function base64FromBytes(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = bytes[i + 1];
    const c = bytes[i + 2];
    out += B64[a >> 2];
    out += B64[((a & 3) << 4) | ((b ?? 0) >> 4)];
    out += b === undefined ? '=' : B64[((b & 15) << 2) | ((c ?? 0) >> 6)];
    out += c === undefined ? '=' : B64[c & 63];
  }
  return out;
}
