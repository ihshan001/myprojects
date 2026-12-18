/** Small, embedded fictional expense attachments. Downloads are unencrypted. */
export const MAX_ATTACHMENT_BYTES = 250 * 1024;
export function validExpenseAttachment(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 4 * Math.ceil(MAX_ATTACHMENT_BYTES / 3) + 32) return false;
  const match = /^data:(image\/jpeg|image\/png|application\/pdf);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match || match[2].length % 4 !== 0) return false;
  try {
    const decoded = atob(match[2]);
    if (!decoded.length || decoded.length > MAX_ATTACHMENT_BYTES || btoa(decoded) !== match[2]) return false;
    if (match[1] === 'image/jpeg') return decoded.startsWith('\xff\xd8\xff');
    if (match[1] === 'image/png') return decoded.startsWith('\x89PNG\r\n\x1a\n');
    return decoded.startsWith('%PDF-');
  } catch { return false; }
}
