import type { Store } from './domain.ts';

export const FAVOURITE_LIMIT = 50;
/** Favourites refer to products, never a frozen price or a reserved unit of stock. */
export function validFavourites(store: Store): boolean {
  const ids: unknown = store.favouriteProductIds;
  if (ids === undefined) return true;
  if (!Array.isArray(ids) || ids.length > FAVOURITE_LIMIT) return false;
  const products = new Set(store.products.map(p => p.id));
  return ids.every(id => typeof id === 'string' && id.length > 0 && id.length <= 120 && products.has(id)) && new Set(ids).size === ids.length;
}
export function saveFavourites(store: Store, ids: string[]): Store {
  if (!Array.isArray(ids)) throw new Error('Choose up to 50 distinct products that still exist.');
  const next = { ...store, favouriteProductIds: [...ids] };
  if (!validFavourites(next)) throw new Error('Choose up to 50 distinct products that still exist.');
  return next;
}
