import type { Store } from './domain.ts';

export const categoryIcons = ['package', 'shirt', 'bag', 'coffee', 'book', 'bottle', 'sparkles'] as const;
export type Category = { name: string; icon: typeof categoryIcons[number] };
const key = (name: string) => name.trim().toLocaleLowerCase();
export function validCategories(value: unknown): value is Category[] {
  return Array.isArray(value) && value.length <= 1000 && value.every(item => !!item && typeof item === 'object' && !Array.isArray(item) && Object.keys(item).sort().join(',') === 'icon,name' && typeof item.name === 'string' && item.name === item.name.trim() && item.name.length > 0 && item.name.length <= 50 && key(item.name) !== 'all' && !/[\u0000-\u001f\u007f]/.test(item.name) && categoryIcons.includes(item.icon)) && new Set(value.map(item => key(item.name))).size === value.length;
}
/** Existing product category strings are exposed without rewriting legacy stores. */
export function listCategories(store: Store): Category[] {
  const byName = new Map<string, Category>();
  for (const category of store.categories ?? []) byName.set(key(category.name), category);
  for (const product of store.products) if (product.category.trim() && key(product.category) !== 'all' && !byName.has(key(product.category))) byName.set(key(product.category), { name: product.category.trim(), icon: 'package' });
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}
export function saveCategory(store: Store, original: string | null, category: Category): Store {
  const entry = { ...category, name: category.name.trim() };
  if (!validCategories([entry])) throw new Error('Enter a category name up to 50 characters; All is reserved.');
  const all = listCategories(store);
  if (original !== null && !all.some(item => key(item.name) === key(original))) throw new Error('Category no longer exists.');
  if (all.some(item => key(item.name) === key(entry.name) && key(item.name) !== key(original ?? ''))) throw new Error('A category with that name already exists.');
  const categories = [...(store.categories ?? []).filter(item => key(item.name) !== key(original ?? '')), entry];
  if (!validCategories(categories)) throw new Error('Too many or invalid categories.');
  return { ...store, categories, products: original === null ? store.products : store.products.map(product => key(product.category) === key(original) ? { ...product, category: entry.name } : product) };
}
export function deleteCategory(store: Store, name: string): Store {
  if (!listCategories(store).some(category => key(category.name) === key(name))) throw new Error('Category no longer exists.');
  if (store.products.some(product => key(product.category) === key(name))) throw new Error('Move all products out of this category before deleting it.');
  return { ...store, categories: (store.categories ?? []).filter(item => key(item.name) !== key(name)) };
}
