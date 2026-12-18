import { id, type Store } from './domain.ts';

export type Customer = { id: string; name: string; phone: string; address: string; note: string; archived: boolean; createdAt: string; updatedAt: string };
export type CustomerDetails = Pick<Customer, 'name' | 'phone' | 'address' | 'note'>;
const LIMIT = 5000;
function field(value: string, max: number, label: string, required = false): string {
  if (typeof value !== 'string') throw new Error(`Enter a valid ${label.toLowerCase()}.`);
  const clean = value.trim();
  if ((required && !clean) || clean.length > max || /[\u0000-\u001f\u007f]/.test(clean)) throw new Error(`${label} ${required ? 'is required and ' : ''}must be at most ${max} characters without control characters.`);
  return clean;
}
function details(input: CustomerDetails): CustomerDetails {
  return { name: field(input.name, 100, 'Name', true), phone: field(input.phone, 40, 'Phone'), address: field(input.address, 200, 'Address'), note: field(input.note, 500, 'Note') };
}
export function addCustomer(store: Store, input: CustomerDetails, now = new Date()): Store {
  const customers = store.customers ?? [];
  if (customers.length >= LIMIT) throw new Error('The demo supports up to 5,000 customers.');
  const stamp = now.toISOString();
  const customer: Customer = { ...details(input), id: id(), archived: false, createdAt: stamp, updatedAt: stamp };
  return { ...store, customers: [customer, ...customers] };
}
export function updateCustomer(store: Store, customerId: string, input: CustomerDetails, archived: boolean, now = new Date()): Store {
  const customers = store.customers ?? [];
  if (!customers.some(customer => customer.id === customerId)) throw new Error('This customer could not be found.');
  if (typeof archived !== 'boolean') throw new Error('Invalid customer status.');
  const normalized = details(input);
  const updatedAt = now.toISOString();
  return { ...store, customers: customers.map(customer => customer.id === customerId ? { ...customer, ...normalized, archived, updatedAt } : customer) };
}
