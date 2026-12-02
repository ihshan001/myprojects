/** A Google Web OAuth client ID is public; client secrets must never enter the app. */
export function readGoogleClientId(value: string | undefined): string | null {
  const id = value?.trim() ?? '';
  return /^[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(id) ? id : null;
}
