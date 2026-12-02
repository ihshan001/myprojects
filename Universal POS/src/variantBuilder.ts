import { addVariant, type Store, type VariantAxis } from './domain.ts';
export type { VariantAxis } from './domain.ts';
/** Previews names for generated variations; each created variation also keeps its type/value pairs. */
export function buildVariantNames(axes: VariantAxis[]): string[] {
  if (axes.length < 1 || axes.length > 3) throw new Error('Use between one and three variation types.');
  const normalized = axes.map(axis => {
    const name = axis.name.trim();
    if (!name || name.length > 30 || /[:/\u0000-\u001f\u007f]/.test(name)) throw new Error('Each type needs a name of up to 30 characters without colons or slashes.');
    if (!axis.values.length || axis.values.length > 10) throw new Error('Each type needs one to ten values.');
    const values = axis.values.map(value => value.trim());
    if (values.some(value => !value || value.length > 30 || /[:,/\u0000-\u001f\u007f]/.test(value))) throw new Error('Each value must be up to 30 characters without commas, colons, slashes or control characters.');
    if (new Set(values.map(value => value.toLocaleLowerCase())).size !== values.length) throw new Error('Values within a type must be different.');
    return { name, values };
  });
  if (new Set(normalized.map(axis => axis.name.toLocaleLowerCase())).size !== normalized.length) throw new Error('Variation type names must be different.');
  let names = [''];
  for (const axis of normalized) {
    if (names.length * axis.values.length > 50) throw new Error('Create no more than 50 combinations at a time.');
    names = names.flatMap(prefix => axis.values.map(value => `${prefix}${prefix ? ' / ' : ''}${axis.name}: ${value}`));
  }
  if (names.some(name => name.length > 100)) throw new Error('A combination name is longer than 100 characters. Shorten the types or values.');
  return names;
}
/** Presets never rename, delete or change stock of existing variations. */
export function saveVariantAxes(store: Store, productId: string, axes: VariantAxis[]): Store {
  const product = store.products.find(p => p.id === productId);
  if (!product || product.variants === undefined) throw new Error('Choose a product that uses variations.');
  if (axes.length) buildVariantNames(axes);
  const variantAxes = axes.length ? axes.map(axis => ({ name: axis.name.trim(), values: axis.values.map(value => value.trim()) })) : undefined;
  return { ...store, products: store.products.map(item => item.id === productId ? { ...item, variantAxes } : item) };
}
const optionsKey = (options: { name: string; value: string }[]) => JSON.stringify(options.map(o => [o.name.trim().toLocaleLowerCase(), o.value.trim().toLocaleLowerCase()]).sort((a, b) => a[0].localeCompare(b[0])));
export function addVariantCombinations(store: Store, productId: string, axes: VariantAxis[], missingOnly = false): Store {
  const product = store.products.find(p => p.id === productId);
  if (!product || product.variants === undefined) throw new Error('Choose a product that uses variations.');
  const names = buildVariantNames(axes);
  let combinations: { name: string; value: string }[][] = [[]];
  for (const axis of axes) combinations = combinations.flatMap(parts => axis.values.map(value => [...parts, { name: axis.name.trim(), value: value.trim() }]));
  const existingNames = new Map(product.variants.map(v => [v.name.trim().toLocaleLowerCase(), v.id]));
  const existingOptions = new Map<string, string[]>();
  for (const v of product.variants) if (v.options?.length) {
    const key = optionsKey(v.options);
    existingOptions.set(key, [...(existingOptions.get(key) ?? []), v.id]);
  }
  let next = store; let added = 0;
  for (const [index, name] of names.entries()) {
    const namedId = existingNames.get(name.toLocaleLowerCase());
    const optionIds = existingOptions.get(optionsKey(combinations[index])) ?? [];
    if (namedId || optionIds.length) {
      // Names and type/value pairs must identify the same single variation.
      if (!missingOnly || optionIds.length > 1 || (namedId && (optionIds.length !== 1 || optionIds[0] !== namedId))) throw new Error('A combination already exists or its name conflicts with another variation. No variations were added.');
      continue;
    }
    next = addVariant(next, productId, { name, options: combinations[index], price: product.price, stock: 0, sku: '', barcode: '' });
    added++;
  }
  if (!added) throw new Error('All combinations already exist. No variations were added.');
  return next;
}
