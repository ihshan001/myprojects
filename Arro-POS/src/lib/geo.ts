/**
 * Turning what a shop owner pastes into a latitude and longitude.
 *
 * People copy from Google Maps, which gives either "6.9319, 79.8478" or a full
 * URL containing "@6.9319,79.8478,17z" or "?q=6.9319,79.8478". Typing a bare
 * pair is also common. All of those should work; anything else should be
 * rejected rather than silently saved as zero, which would put the shop in the
 * Gulf of Guinea.
 */
export interface Coordinates {
  lat: number;
  lng: number;
}

const DECIMAL_PAIR = /(-?\d{1,3}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)/;

export function parseCoordinates(input: string): Coordinates | null {
  const text = input.trim();
  if (!text) return null;

  const match = text.match(DECIMAL_PAIR);
  if (!match) return null;

  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  // Reject out-of-range values instead of clamping: a shop at latitude 91 is a
  // typo, and clamping would hide it.
  if (lat < -90 || lat > 90) return null;
  if (lng < -180 || lng > 180) return null;

  return { lat, lng };
}

export function formatCoordinates(lat: number, lng: number): string {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return '';
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}

/**
 * Distance in metres, for "is this delivery near the shop". Haversine, because
 * the shops are small enough that a flat-earth approximation is worse and the
 * formula is six lines.
 */
export function distanceMetres(a: Coordinates, b: Coordinates): number {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.min(1, Math.sqrt(h))));
}
