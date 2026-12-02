import type { PaymentMethod } from './domain.ts';

export type BusinessDetails = { owner: string; phone: string; address: string; logo: string };
export type BusinessPreferences = { taxEnabled: boolean; paymentMethods: PaymentMethod[] };
export const PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'Card', 'Bank transfer', 'QR payment', 'Other'];
export const EMPTY_BUSINESS_DETAILS: BusinessDetails = { owner: '', phone: '', address: '', logo: '' };
export function defaultPreferences(): BusinessPreferences { return { taxEnabled: true, paymentMethods: [...PAYMENT_METHODS] }; }
const plain = (value: unknown, max: number) => typeof value === 'string' && value.length <= max && value === value.trim() && !/[\u0000-\u001f\u007f]/.test(value);
export function validBusinessDetails(value: unknown): value is BusinessDetails {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const v = value as Record<string, unknown>;
  return Object.keys(v).sort().join(',') === 'address,logo,owner,phone' && plain(v.owner, 100) && plain(v.phone, 40) && plain(v.address, 200) && typeof v.logo === 'string' && (!v.logo || (v.logo.length <= 200_000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(v.logo)));
}
export function validBusinessPreferences(value: unknown): value is BusinessPreferences {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const v = value as Record<string, unknown>;
  return Object.keys(v).sort().join(',') === 'paymentMethods,taxEnabled' && typeof v.taxEnabled === 'boolean' && Array.isArray(v.paymentMethods) && v.paymentMethods.length > 0 && v.paymentMethods.length <= PAYMENT_METHODS.length && v.paymentMethods.every(method => PAYMENT_METHODS.includes(method)) && new Set(v.paymentMethods).size === v.paymentMethods.length;
}
export function cleanBusinessDetails(value: BusinessDetails): BusinessDetails { return { ...value, owner: value.owner.trim(), phone: value.phone.trim(), address: value.address.trim() }; }
