/**
 * ids & dates — tiny, dependency-free helpers used by repositories and stores.
 */

const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';

export function uuid(): string {
  // RFC-4122 v4 shape without needing a native crypto module on all platforms.
  const rnd: number[] = [];
  for (let i = 0; i < 16; i += 1) rnd.push(Math.floor(Math.random() * 256));
  rnd[6] = (rnd[6] & 0x0f) | 0x40;
  rnd[8] = (rnd[8] & 0x3f) | 0x80;
  const hex = rnd.map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function shortId(length = 8): string {
  let out = '';
  for (let i = 0; i < length; i += 1) out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  return out;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function startOfDayIso(date = new Date()): string {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

export function endOfDayIso(date = new Date()): string {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d.toISOString();
}

export function addDaysIso(days: number, from = new Date()): string {
  const d = new Date(from);
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

export function daysBetween(fromIso: string, toIso = nowIso()): number {
  const a = new Date(fromIso).getTime();
  const b = new Date(toIso).getTime();
  return Math.max(0, Math.floor((b - a) / 86_400_000));
}

export function dateKey(iso: string): string {
  return iso.slice(0, 10);
}

export function formatDate(iso: string, locale = 'en-LK'): string {
  try {
    return new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export function formatTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-LK', { hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
  } catch {
    return iso.slice(11, 16);
  }
}

export function formatDateTime(iso: string): string {
  return `${formatDate(iso)} · ${formatTime(iso)}`;
}

export function maskPhone(phone: string | null | undefined): string {
  if (!phone) return '';
  return phone;
}

/** Normalise a Sri Lankan / international phone for wa.me links. */
export function whatsappNumber(phone: string | null | undefined, defaultCountry = '94'): string {
  if (!phone) return '';
  let digits = phone.replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) digits = digits.slice(1);
  if (digits.startsWith('0')) digits = defaultCountry + digits.slice(1);
  if (digits.length === 9 && !digits.startsWith(defaultCountry)) digits = defaultCountry + digits;
  return digits;
}

/**
 * Parse a YYYY-MM-DD as a LOCAL calendar day.
 *
 * `new Date('2026-11-30')` is parsed as UTC midnight, which in any timezone
 * behind UTC (or ahead of it, near the end of a month) resolves to a different
 * calendar day entirely. Constructing from the parts keeps the day the user
 * meant - verified: in New York, the UTC parse lands on Nov 29 at 19:00.
 */
export function parseLocalDay(day: string): Date {
  const [y, m, d] = day.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return new Date(day);
  return new Date(y, m - 1, d);
}
