import { lookupBarcode, type Store } from './domain.ts';

/** Private random code, not a GS1/EAN registration or globally issued retail barcode. */
export function generateInternalCode(store: Store, nextId: () => string = () => crypto.randomUUID()): string {
  for (let i = 0; i < 10; i++) {
    const candidate = `UP-${nextId().replaceAll('-', '').toUpperCase()}`;
    if (!/^UP-[A-F0-9]{32}$/.test(candidate)) throw new Error('Could not generate a secure internal code.');
    if (!lookupBarcode(store, candidate).length) return candidate;
  }
  throw new Error('Could not create a unique code; please try again.');
}
export function canEncodeCode128(value: string): boolean {
  return value.length > 0 && value.length <= 80 && /^[\x20-\x7e]+$/.test(value);
}
