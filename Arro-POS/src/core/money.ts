/**
 * money.ts — all monetary arithmetic for Arro-POS.
 *
 * Rules (non-negotiable):
 *  - Money is ALWAYS an integer number of minor units (cents).
 *  - No floating point is ever used for a stored or computed amount.
 *  - Percentages are applied with banker-free, half-up rounding to the cent.
 *  - LKR uses 2 decimals ("cents"); currencies with 0 decimals (JPY) or 3 (KWD)
 *    are supported through `currencyDecimals`.
 */

export const MAX_RATE_BASIS_POINTS = 100_000; // 1000 %

/** Round half away from zero — the convention customers expect on invoices. */
export function roundHalfUp(value: number): number {
  return value < 0 ? -Math.round(-value) : Math.round(value);
}

/** Convert a user-entered major-unit string ("1,365.50", "45") to minor units. */
export function parseMoney(input: string | number | null | undefined, decimals = 2): number {
  if (input === null || input === undefined) return 0;
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) return 0;
    return roundHalfUp(input * 10 ** decimals);
  }
  const cleaned = input.trim().replace(/[,\s]/g, '').replace(/[^\d.\-]/g, '');
  if (!cleaned || cleaned === '-' || cleaned === '.') return 0;
  const n = Number(cleaned);
  if (!Number.isFinite(n)) return 0;
  return roundHalfUp(n * 10 ** decimals);
}

/** Format minor units as a plain decimal string, without currency symbols. */
export function formatMinor(minor: number, decimals = 2): string {
  const neg = minor < 0;
  const abs = Math.abs(minor);
  const factor = 10 ** decimals;
  const whole = Math.floor(abs / factor);
  const frac = abs % factor;
  const fracStr = decimals > 0 ? '.' + String(frac).padStart(decimals, '0') : '';
  return (neg ? '-' : '') + whole.toLocaleString('en-US') + fracStr;
}

/** Amount × quantity where quantity may have decimals (kg / L). */
export function lineAmount(unitPriceMinor: number, qtyMilli: number): number {
  // qtyMilli is quantity × 1000 so that 0.25 kg stays an integer.
  return roundHalfUp((unitPriceMinor * qtyMilli) / 1000);
}

/** Percentage discount on an amount, in basis points (1000 = 10%). */
export function percentOf(amountMinor: number, basisPoints: number): number {
  return roundHalfUp((amountMinor * basisPoints) / 10_000);
}

export interface VatBreakdownLine {
  rateBasisPoints: number;
  taxableMinor: number;
  taxMinor: number;
  inclusive: boolean;
}

/**
 * Extract or add VAT for a single line.
 * Exclusive: tax = base × rate
 * Inclusive: tax = base − base / (1 + rate)   (base already contains the tax)
 */
export function vatForAmount(
  amountMinor: number,
  rateBasisPoints: number,
  inclusive: boolean,
): { taxableMinor: number; taxMinor: number } {
  if (rateBasisPoints <= 0) return { taxableMinor: amountMinor, taxMinor: 0 };
  if (inclusive) {
    const taxable = roundHalfUp((amountMinor * 10_000) / (10_000 + rateBasisPoints));
    return { taxableMinor: taxable, taxMinor: amountMinor - taxable };
  }
  return {
    taxableMinor: amountMinor,
    taxMinor: roundHalfUp((amountMinor * rateBasisPoints) / 10_000),
  };
}

/** Merge per-line VAT into a per-rate summary suitable for a receipt. */
export function summariseVat(lines: VatBreakdownLine[]): VatBreakdownLine[] {
  const byRate = new Map<string, VatBreakdownLine>();
  for (const line of lines) {
    const key = `${line.rateBasisPoints}:${line.inclusive ? 1 : 0}`;
    const prev = byRate.get(key);
    if (prev) {
      prev.taxableMinor += line.taxableMinor;
      prev.taxMinor += line.taxMinor;
    } else {
      byRate.set(key, { ...line });
    }
  }
  return [...byRate.values()].sort((a, b) => a.rateBasisPoints - b.rateBasisPoints);
}

/** Format basis points as a human readable percentage ("18", "7.5"). */
export function formatRate(basisPoints: number): string {
  const pct = basisPoints / 100;
  return Number.isInteger(pct) ? String(pct) : pct.toFixed(2).replace(/0$/, '');
}

/** Currency formatter. Defaults to LKR with the Rs prefix used in Sri Lanka. */
export interface CurrencyFormatOptions {
  symbol?: string;
  decimals?: number;
  hideSymbol?: boolean;
  /** "Rs 1,365.00" (default) vs "Rs 1,365" */
  compact?: boolean;
}

export const CURRENCIES: Record<string, { symbol: string; decimals: number; name: string }> = {
  LKR: { symbol: 'Rs', decimals: 2, name: 'Sri Lankan Rupee' },
  INR: { symbol: '₹', decimals: 2, name: 'Indian Rupee' },
  USD: { symbol: '$', decimals: 2, name: 'US Dollar' },
  EUR: { symbol: '€', decimals: 2, name: 'Euro' },
  GBP: { symbol: '£', decimals: 2, name: 'British Pound' },
  AED: { symbol: 'د.إ', decimals: 2, name: 'UAE Dirham' },
  SAR: { symbol: '﷼', decimals: 2, name: 'Saudi Riyal' },
  QAR: { symbol: 'ر.ق', decimals: 2, name: 'Qatari Riyal' },
  KWD: { symbol: 'د.ك', decimals: 3, name: 'Kuwaiti Dinar' },
  BHD: { symbol: '.د.ب', decimals: 3, name: 'Bahraini Dinar' },
  OMR: { symbol: 'ر.ع.', decimals: 3, name: 'Omani Rial' },
  PKR: { symbol: '₨', decimals: 2, name: 'Pakistani Rupee' },
  BDT: { symbol: '৳', decimals: 2, name: 'Bangladeshi Taka' },
  NPR: { symbol: 'रू', decimals: 2, name: 'Nepalese Rupee' },
  IDR: { symbol: 'Rp', decimals: 0, name: 'Indonesian Rupiah' },
  MYR: { symbol: 'RM', decimals: 2, name: 'Malaysian Ringgit' },
  SGD: { symbol: 'S$', decimals: 2, name: 'Singapore Dollar' },
  THB: { symbol: '฿', decimals: 2, name: 'Thai Baht' },
  VND: { symbol: '₫', decimals: 0, name: 'Vietnamese Dong' },
  PHP: { symbol: '₱', decimals: 2, name: 'Philippine Peso' },
  CNY: { symbol: '¥', decimals: 2, name: 'Chinese Yuan' },
  JPY: { symbol: '¥', decimals: 0, name: 'Japanese Yen' },
  KRW: { symbol: '₩', decimals: 0, name: 'South Korean Won' },
  HKD: { symbol: 'HK$', decimals: 2, name: 'Hong Kong Dollar' },
  AUD: { symbol: 'A$', decimals: 2, name: 'Australian Dollar' },
  CAD: { symbol: 'C$', decimals: 2, name: 'Canadian Dollar' },
  NZD: { symbol: 'NZ$', decimals: 2, name: 'New Zealand Dollar' },
  ZAR: { symbol: 'R', decimals: 2, name: 'South African Rand' },
  NGN: { symbol: '₦', decimals: 2, name: 'Nigerian Naira' },
  KES: { symbol: 'KSh', decimals: 2, name: 'Kenyan Shilling' },
  EGP: { symbol: 'E£', decimals: 2, name: 'Egyptian Pound' },
  JOD: { symbol: 'د.ا', decimals: 3, name: 'Jordanian Dinar' },
  TRY: { symbol: '₺', decimals: 2, name: 'Turkish Lira' },
  RUB: { symbol: '₽', decimals: 2, name: 'Russian Ruble' },
  CHF: { symbol: 'CHF', decimals: 2, name: 'Swiss Franc' },
  SEK: { symbol: 'kr', decimals: 2, name: 'Swedish Krona' },
  NOK: { symbol: 'kr', decimals: 2, name: 'Norwegian Krone' },
  DKK: { symbol: 'kr', decimals: 2, name: 'Danish Krone' },
  PLN: { symbol: 'zł', decimals: 2, name: 'Polish Zloty' },
  BRL: { symbol: 'R$', decimals: 2, name: 'Brazilian Real' },
  MXN: { symbol: 'Mex$', decimals: 2, name: 'Mexican Peso' },
  ARS: { symbol: 'AR$', decimals: 2, name: 'Argentine Peso' },
  CLP: { symbol: 'CLP$', decimals: 0, name: 'Chilean Peso' },
  MVR: { symbol: 'Rf', decimals: 2, name: 'Maldivian Rufiyaa' },
};

export const DEFAULT_CURRENCY = 'LKR';

export function currencyMeta(code: string) {
  return CURRENCIES[code] ?? CURRENCIES[DEFAULT_CURRENCY];
}

export function formatMoney(
  minor: number,
  currencyCode = DEFAULT_CURRENCY,
  options: CurrencyFormatOptions = {},
): string {
  const meta = currencyMeta(currencyCode);
  const decimals = options.decimals ?? meta.decimals;
  const symbol = options.symbol ?? meta.symbol;
  let body = formatMinor(minor, decimals);
  if (options.compact && decimals > 0 && body.includes('.')) {
    body = body.replace(/\.?0+$/, '');
  }
  return options.hideSymbol ? body : `${symbol} ${body}`;
}

/** Signed display for ledgers ("+Rs 500", "−Rs 1,200"). */
export function formatSignedMoney(
  minor: number,
  currencyCode = DEFAULT_CURRENCY,
  options: CurrencyFormatOptions = {},
): string {
  if (minor === 0) return formatMoney(0, currencyCode, options);
  const sign = minor < 0 ? '−' : '+';
  return `${sign}${formatMoney(Math.abs(minor), currencyCode, options)}`;
}
