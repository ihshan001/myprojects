/**
 * PIN hashing for the app lock.
 *
 * Uses Web Crypto's SHA-256 when available (web, Hermes with the polyfill) and
 * falls back to a plain synchronous hash where it is not. The stored format is
 * `salt:hash`. Callers must treat this as a convenience lock, not encryption.
 */

const SALT_BYTES = 16;

function toHex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function randomSalt(): string {
  const bytes = new Uint8Array(SALT_BYTES);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  return toHex(bytes);
}

/** Fallback digest (FNV-1a spread over 32 bytes). Not cryptographic. */
function fallbackHash(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  const out: number[] = [];
  for (let i = 0; i < 32; i += 1) {
    for (const ch of input) {
      h1 ^= ch.charCodeAt(0);
      h1 = Math.imul(h1, 0x01000193) >>> 0;
      h2 = (h2 ^ (h1 >>> (i % 24))) >>> 0;
    }
    out.push((h1 + h2 + i) & 0xff);
  }
  return toHex(new Uint8Array(out));
}

async function digest(input: string): Promise<string> {
  const subtle = typeof crypto !== 'undefined' ? crypto.subtle : undefined;
  if (subtle && typeof TextEncoder !== 'undefined') {
    try {
      const data = new TextEncoder().encode(input);
      const hash = await subtle.digest('SHA-256', data);
      return toHex(new Uint8Array(hash));
    } catch {
      /* fall through */
    }
  }
  return fallbackHash(input);
}

export async function hashPin(pin: string): Promise<string> {
  const salt = randomSalt();
  return `${salt}:${await digest(salt + pin)}`;
}

export async function verifyPin(pin: string, stored: string | null): Promise<boolean> {
  if (!stored) return false;
  const [salt, expected] = stored.split(':');
  if (!salt || !expected) return false;
  const actual = await digest(salt + pin);
  // Constant-time-ish compare: always walk the full string.
  if (actual.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < actual.length; i += 1) diff |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}
