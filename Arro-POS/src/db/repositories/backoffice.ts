/**
 * repositories/backoffice.ts — staff, loyalty, offers, print templates,
 * price lists, notes, notifications and the light accounting screens.
 *
 * These are deliberately plain CRUD: the value is that the shop's records live
 * in the same offline database as its sales, not that the logic is clever.
 */
import type { Database } from '../index';
import type {
  AppNotification, Asset, Attendance, CustomField, JournalEntry, LoyaltyRule, Note,
  Offer, PriceList, PrintTemplate, Staff, StaffRole, TaxKind, TaxPeriod,
} from '../../core/types';
import { nowIso, uuid } from '../../lib/format';

const dt = () => nowIso();
const bool = (v: unknown) => Number(v) === 1;

// --------------------------------------------------------------------- staff

interface StaffRow {
  id: string; business_id: string; name: string; role: string; phone: string | null;
  pin: string | null; salary_minor: number | null; active: number; permissions: string | null;
  created_at: string;
}
const toStaff = (r: StaffRow): Staff => ({
  id: r.id, businessId: r.business_id, name: r.name, role: r.role as StaffRole,
  phone: r.phone, pin: r.pin, salaryMinor: r.salary_minor === null ? null : Number(r.salary_minor),
  active: bool(r.active), permissions: r.permissions, createdAt: r.created_at,
});

export async function listStaff(db: Database, businessId: string): Promise<Staff[]> {
  const rows = await db.all<StaffRow>(
    'SELECT * FROM staff WHERE business_id = ? ORDER BY active DESC, name COLLATE NOCASE', businessId,
  );
  return rows.map(toStaff);
}

export async function saveStaff(
  db: Database,
  input: Partial<Staff> & { businessId: string; name: string },
): Promise<Staff> {
  const ts = dt();
  if (input.id) {
    await db.run(
      'UPDATE staff SET name=?, role=?, phone=?, pin=?, salary_minor=?, active=?, permissions=?, updated_at=? WHERE id=?',
      [input.name, input.role ?? 'cashier', input.phone ?? null, input.pin ?? null,
        input.salaryMinor ?? null, input.active === false ? 0 : 1, input.permissions ?? null, ts, input.id],
    );
    const row = await db.get<StaffRow>('SELECT * FROM staff WHERE id = ?', input.id);
    return toStaff(row!);
  }
  const id = uuid();
  await db.run(
    `INSERT INTO staff (id, business_id, name, role, phone, pin, salary_minor, active, permissions, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,1,?,?,?)`,
    [id, input.businessId, input.name, input.role ?? 'cashier', input.phone ?? null,
      input.pin ?? null, input.salaryMinor ?? null, input.permissions ?? null, ts, ts],
  );
  const row = await db.get<StaffRow>('SELECT * FROM staff WHERE id = ?', id);
  return toStaff(row!);
}

export async function deleteStaff(db: Database, id: string): Promise<void> {
  await db.run('UPDATE staff SET active = 0, updated_at = ? WHERE id = ?', [dt(), id]);
}

// ---------------------------------------------------------------- attendance

export async function listAttendance(
  db: Database, staffId: string, month?: string,
): Promise<Attendance[]> {
  const where = ['staff_id = ?'];
  const params: (string | number)[] = [staffId];
  if (month) { where.push('day LIKE ?'); params.push(`${month}%`); }
  const rows = await db.all<{
    id: string; staff_id: string; day: string; check_in: string | null;
    check_out: string | null; minutes: number; note: string | null;
  }>(`SELECT * FROM attendance WHERE ${where.join(' AND ')} ORDER BY day DESC`, params);
  return rows.map((r) => ({
    id: r.id, staffId: r.staff_id, day: r.day, checkIn: r.check_in, checkOut: r.check_out,
    minutes: Number(r.minutes), note: r.note,
  }));
}

const today = () => new Date().toISOString().slice(0, 10);

/** Clock in/out for a staff member; toggles today's open record. */
export async function toggleAttendance(
  db: Database, staffId: string,
): Promise<{ action: 'in' | 'out'; minutes: number }> {
  const ts = dt();
  const day = today();
  const open = await db.get<{ id: string; check_in: string | null }>(
    'SELECT id, check_in FROM attendance WHERE staff_id = ? AND day = ?', [staffId, day],
  );
  if (!open) {
    await db.run(
      'INSERT INTO attendance (id, staff_id, day, check_in, check_out, minutes) VALUES (?,?,?,?,NULL,0)',
      [uuid(), staffId, day, ts],
    );
    return { action: 'in', minutes: 0 };
  }
  if (!open.check_in) {
    await db.run('UPDATE attendance SET check_in = ? WHERE id = ?', [ts, open.id]);
    return { action: 'in', minutes: 0 };
  }
  const minutes = Math.max(0, Math.round((Date.now() - new Date(open.check_in).getTime()) / 60_000));
  await db.run('UPDATE attendance SET check_out = ?, minutes = ? WHERE id = ?', [ts, minutes, open.id]);
  return { action: 'out', minutes };
}

// ------------------------------------------------------------------- loyalty

export async function listLoyaltyRules(db: Database, businessId: string): Promise<LoyaltyRule[]> {
  const rows = await db.all<{
    id: string; business_id: string; name: string; earn_per_100: number;
    redeem_value_minor: number; min_spend_minor: number; active: number; created_at: string;
  }>('SELECT * FROM loyalty_rule WHERE business_id = ? ORDER BY created_at', businessId);
  return rows.map((r) => ({
    id: r.id, businessId: r.business_id, name: r.name, earnPer100: Number(r.earn_per_100),
    redeemValueMinor: Number(r.redeem_value_minor), minSpendMinor: Number(r.min_spend_minor),
    active: bool(r.active), createdAt: r.created_at,
  }));
}

export async function saveLoyaltyRule(
  db: Database,
  input: Partial<LoyaltyRule> & { businessId: string; name: string },
): Promise<void> {
  if (input.id) {
    await db.run(
      'UPDATE loyalty_rule SET name=?, earn_per_100=?, redeem_value_minor=?, min_spend_minor=?, active=? WHERE id=?',
      [input.name, input.earnPer100 ?? 1, input.redeemValueMinor ?? 100,
        input.minSpendMinor ?? 0, input.active === false ? 0 : 1, input.id],
    );
    return;
  }
  await db.run(
    `INSERT INTO loyalty_rule (id, business_id, name, earn_per_100, redeem_value_minor, min_spend_minor, active, created_at)
     VALUES (?,?,?,?,?,?,1,?)`,
    [uuid(), input.businessId, input.name, input.earnPer100 ?? 1, input.redeemValueMinor ?? 100,
      input.minSpendMinor ?? 0, dt()],
  );
}

/** Points earned for a sale under the active rule (1 point per N rupees). */
export function pointsForSpend(totalMinor: number, rule: LoyaltyRule | null): number {
  if (!rule || !rule.active) return 0;
  if (totalMinor < rule.minSpendMinor) return 0;
  return Math.floor(totalMinor / 10_000) * rule.earnPer100;
}

// -------------------------------------------------------------------- offers

export async function listOffers(db: Database, businessId: string): Promise<Offer[]> {
  const rows = await db.all<{
    id: string; business_id: string; name: string; kind: string; value_bp: number;
    min_spend_minor: number; product_id: string | null; category_id: string | null;
    starts_at: string | null; ends_at: string | null; active: number; created_at: string;
  }>('SELECT * FROM offer WHERE business_id = ? ORDER BY created_at DESC', businessId);
  return rows.map((r) => ({
    id: r.id, businessId: r.business_id, name: r.name, kind: r.kind as Offer['kind'],
    valueBp: Number(r.value_bp), minSpendMinor: Number(r.min_spend_minor),
    productId: r.product_id, categoryId: r.category_id, startsAt: r.starts_at, endsAt: r.ends_at,
    active: bool(r.active), createdAt: r.created_at,
  }));
}

export async function saveOffer(
  db: Database,
  input: Partial<Offer> & { businessId: string; name: string },
): Promise<void> {
  const ts = dt();
  const vals = [
    input.name, input.kind ?? 'percent', input.valueBp ?? 0, input.minSpendMinor ?? 0,
    input.productId ?? null, input.categoryId ?? null, input.startsAt ?? null,
    input.endsAt ?? null, input.active === false ? 0 : 1,
  ];
  if (input.id) {
    await db.run(
      `UPDATE offer SET name=?, kind=?, value_bp=?, min_spend_minor=?, product_id=?, category_id=?,
        starts_at=?, ends_at=?, active=?, updated_at=? WHERE id=?`,
      [...vals, ts, input.id],
    );
    return;
  }
  await db.run(
    `INSERT INTO offer (id, business_id, name, kind, value_bp, min_spend_minor, product_id,
      category_id, starts_at, ends_at, active, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [uuid(), input.businessId, ...vals, ts, ts],
  );
}

export async function deleteOffer(db: Database, id: string): Promise<void> {
  await db.run('DELETE FROM offer WHERE id = ?', id);
}

// ---------------------------------------------------------- print templates

export async function listTemplates(db: Database, businessId: string): Promise<PrintTemplate[]> {
  const rows = await db.all<{
    id: string; business_id: string; name: string; width: string;
    header: string | null; body: string | null; footer: string | null;
    is_default: number; created_at: string;
  }>('SELECT * FROM print_template WHERE business_id = ? ORDER BY is_default DESC, name', businessId);
  return rows.map((r) => ({
    id: r.id, businessId: r.business_id, name: r.name, width: r.width as PrintTemplate['width'],
    header: r.header, body: r.body, footer: r.footer, isDefault: bool(r.is_default),
    createdAt: r.created_at,
  }));
}

export async function saveTemplate(
  db: Database,
  input: Partial<PrintTemplate> & { businessId: string; name: string },
): Promise<void> {
  if (input.id) {
    await db.run(
      'UPDATE print_template SET name=?, width=?, header=?, body=?, footer=? WHERE id=?',
      [input.name, input.width ?? '58', input.header ?? null, input.body ?? null,
        input.footer ?? null, input.id],
    );
    return;
  }
  await db.run(
    `INSERT INTO print_template (id, business_id, name, width, header, body, footer, is_default, created_at)
     VALUES (?,?,?,?,?,?,?,0,?)`,
    [uuid(), input.businessId, input.name, input.width ?? '58', input.header ?? null,
      input.body ?? null, input.footer ?? null, dt()],
  );
}

export async function setDefaultTemplate(db: Database, businessId: string, id: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.run('UPDATE print_template SET is_default = 0 WHERE business_id = ?', businessId);
    await tx.run('UPDATE print_template SET is_default = 1 WHERE id = ?', id);
  });
}

export async function deleteTemplate(db: Database, id: string): Promise<void> {
  await db.run('DELETE FROM print_template WHERE id = ?', id);
}

// -------------------------------------------------------------- price lists

export async function listPriceLists(db: Database, businessId: string): Promise<PriceList[]> {
  const rows = await db.all<{
    id: string; business_id: string; name: string; kind: string; markup_bp: number;
    active: number; created_at: string;
  }>('SELECT * FROM price_list WHERE business_id = ? ORDER BY created_at', businessId);
  return rows.map((r) => ({
    id: r.id, businessId: r.business_id, name: r.name, kind: r.kind as PriceList['kind'],
    markupBp: Number(r.markup_bp), active: bool(r.active), createdAt: r.created_at,
  }));
}

export async function savePriceList(
  db: Database,
  input: Partial<PriceList> & { businessId: string; name: string },
): Promise<void> {
  if (input.id) {
    await db.run('UPDATE price_list SET name=?, kind=?, markup_bp=?, active=? WHERE id=?',
      [input.name, input.kind ?? 'retail', input.markupBp ?? 0, input.active === false ? 0 : 1, input.id]);
    return;
  }
  await db.run(
    `INSERT INTO price_list (id, business_id, name, kind, markup_bp, active, created_at)
     VALUES (?,?,?,?,?,1,?)`,
    [uuid(), input.businessId, input.name, input.kind ?? 'retail', input.markupBp ?? 0, dt()],
  );
}

export async function deletePriceList(db: Database, id: string): Promise<void> {
  await db.run('DELETE FROM price_list WHERE id = ?', id);
}

/** Re-prices a product by a list's markup, rounded to the nearest rupee. */
export async function applyPriceListMarkup(
  db: Database, productId: string, baseMinor: number, markupBp: number,
): Promise<number> {
  const price = Math.round((baseMinor * (10_000 + markupBp)) / 10_000);
  await db.run('UPDATE product SET price_minor = ?, updated_at = ? WHERE id = ?', [price, dt(), productId]);
  return price;
}

// --------------------------------------------------------------------- notes

export async function listNotes(db: Database, businessId: string): Promise<Note[]> {
  const rows = await db.all<{
    id: string; business_id: string; title: string; body: string | null;
    pinned: number; created_at: string; updated_at: string;
  }>('SELECT * FROM note WHERE business_id = ? ORDER BY pinned DESC, updated_at DESC', businessId);
  return rows.map((r) => ({
    id: r.id, businessId: r.business_id, title: r.title, body: r.body,
    pinned: bool(r.pinned), createdAt: r.created_at, updatedAt: r.updated_at,
  }));
}

export async function saveNote(
  db: Database, input: { id?: string; businessId: string; title: string; body?: string; pinned?: boolean },
): Promise<void> {
  const ts = dt();
  if (input.id) {
    await db.run('UPDATE note SET title=?, body=?, pinned=?, updated_at=? WHERE id=?',
      [input.title, input.body ?? null, input.pinned ? 1 : 0, ts, input.id]);
    return;
  }
  await db.run(
    'INSERT INTO note (id, business_id, title, body, pinned, created_at, updated_at) VALUES (?,?,?,?,?,?,?)',
    [uuid(), input.businessId, input.title, input.body ?? null, input.pinned ? 1 : 0, ts, ts],
  );
}

export async function deleteNote(db: Database, id: string): Promise<void> {
  await db.run('DELETE FROM note WHERE id = ?', id);
}

// ------------------------------------------------------------ notifications

export async function listNotifications(db: Database, businessId: string): Promise<AppNotification[]> {
  const rows = await db.all<{
    id: string; business_id: string; kind: string; title: string; body: string | null;
    read_at: string | null; created_at: string;
  }>('SELECT * FROM notification WHERE business_id = ? ORDER BY created_at DESC LIMIT 200', businessId);
  return rows.map((r) => ({
    id: r.id, businessId: r.business_id, kind: r.kind, title: r.title, body: r.body,
    readAt: r.read_at, createdAt: r.created_at,
  }));
}

export async function pushNotification(
  db: Database,
  input: { businessId: string; kind: string; title: string; body?: string },
): Promise<void> {
  await db.run(
    'INSERT INTO notification (id, business_id, kind, title, body, created_at) VALUES (?,?,?,?,?,?)',
    [uuid(), input.businessId, input.kind, input.title, input.body ?? null, dt()],
  );
}

export async function markAllRead(db: Database, businessId: string): Promise<void> {
  await db.run('UPDATE notification SET read_at = ? WHERE business_id = ? AND read_at IS NULL',
    [dt(), businessId]);
}

export async function unreadCount(db: Database, businessId: string): Promise<number> {
  const row = await db.get<{ n: number }>(
    'SELECT COUNT(*) AS n FROM notification WHERE business_id = ? AND read_at IS NULL', businessId,
  );
  return Number(row?.n ?? 0);
}

// ---------------------------------------------------------------- accounting

export async function listJournal(db: Database, businessId: string, limit = 200): Promise<JournalEntry[]> {
  const rows = await db.all<{
    id: string; business_id: string; day: string; memo: string | null;
    debit_minor: number; credit_minor: number; account: string | null; created_at: string;
  }>('SELECT * FROM journal_entry WHERE business_id = ? ORDER BY day DESC LIMIT ?', [businessId, limit]);
  return rows.map((r) => ({
    id: r.id, businessId: r.business_id, day: r.day, memo: r.memo,
    debitMinor: Number(r.debit_minor), creditMinor: Number(r.credit_minor),
    account: r.account, createdAt: r.created_at,
  }));
}

export async function saveJournalEntry(
  db: Database,
  input: { businessId: string; day: string; memo?: string; debitMinor: number; creditMinor: number; account?: string },
): Promise<void> {
  await db.run(
    `INSERT INTO journal_entry (id, business_id, day, memo, debit_minor, credit_minor, account, created_at)
     VALUES (?,?,?,?,?,?,?,?)`,
    [uuid(), input.businessId, input.day, input.memo ?? null, input.debitMinor,
      input.creditMinor, input.account ?? null, dt()],
  );
}

export async function listTaxPeriods(db: Database, businessId: string): Promise<TaxPeriod[]> {
  const rows = await db.all<{
    id: string; business_id: string; kind: string; from_at: string; to_at: string;
    output_minor: number; input_minor: number; net_minor: number; status: string;
    filed_at: string | null; created_at: string;
  }>('SELECT * FROM tax_period WHERE business_id = ? ORDER BY to_at DESC', businessId);
  return rows.map((r) => ({
    id: r.id, businessId: r.business_id, kind: r.kind as TaxKind, fromAt: r.from_at,
    toAt: r.to_at, outputMinor: Number(r.output_minor), inputMinor: Number(r.input_minor),
    netMinor: Number(r.net_minor), status: r.status as TaxPeriod['status'],
    filedAt: r.filed_at, createdAt: r.created_at,
  }));
}

/**
 * Builds a VAT return for a period from the real sales and purchases, then
 * files it. Output = VAT collected on sales, input = VAT paid on purchases.
 */
export async function buildTaxPeriod(
  db: Database,
  input: { businessId: string; fromAt: string; toAt: string; kind?: TaxKind },
): Promise<TaxPeriod> {
  const ts = dt();
  const sales = await db.get<{ vat: number }>(
    `SELECT COALESCE(SUM(vat_minor), 0) AS vat FROM sale
     WHERE business_id = ? AND created_at BETWEEN ? AND ? AND status NOT IN ('void','held','estimate','returned')`,
    [input.businessId, input.fromAt, input.toAt],
  );
  const purchases = await db.get<{ vat: number }>(
    `SELECT COALESCE(SUM(vat_minor), 0) AS vat FROM purchase_order
     WHERE business_id = ? AND created_at BETWEEN ? AND ? AND status IN ('received','partial')`,
    [input.businessId, input.fromAt, input.toAt],
  );
  const output = Number(sales?.vat ?? 0);
  const inputVat = Number(purchases?.vat ?? 0);
  const id = uuid();
  await db.run(
    `INSERT INTO tax_period (id, business_id, kind, from_at, to_at, output_minor, input_minor, net_minor, status, created_at)
     VALUES (?,?,?,?,?,?,?,?,'draft',?)`,
    [id, input.businessId, input.kind ?? 'vat', input.fromAt, input.toAt, output, inputVat,
      output - inputVat, ts],
  );
  return {
    id, businessId: input.businessId, kind: (input.kind ?? 'vat') as TaxKind,
    fromAt: input.fromAt, toAt: input.toAt, outputMinor: output, inputMinor: inputVat,
    netMinor: output - inputVat, status: 'draft', filedAt: null, createdAt: ts,
  };
}

export async function fileTaxPeriod(db: Database, id: string): Promise<void> {
  await db.run("UPDATE tax_period SET status = 'filed', filed_at = ? WHERE id = ?", [dt(), id]);
}

// -------------------------------------------------------------------- assets

export async function listAssets(db: Database, businessId: string): Promise<Asset[]> {
  const rows = await db.all<{
    id: string; business_id: string; name: string; cost_minor: number;
    purchased_at: string | null; salvage_minor: number; life_months: number;
    note: string | null; created_at: string;
  }>('SELECT * FROM asset WHERE business_id = ? ORDER BY created_at DESC', businessId);
  return rows.map((r) => ({
    id: r.id, businessId: r.business_id, name: r.name, costMinor: Number(r.cost_minor),
    purchasedAt: r.purchased_at, salvageMinor: Number(r.salvage_minor),
    lifeMonths: Number(r.life_months), note: r.note, createdAt: r.created_at,
  }));
}

export async function saveAsset(
  db: Database,
  input: Partial<Asset> & { businessId: string; name: string },
): Promise<void> {
  await db.run(
    `INSERT INTO asset (id, business_id, name, cost_minor, purchased_at, salvage_minor, life_months, note, created_at)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    [uuid(), input.businessId, input.name, input.costMinor ?? 0, input.purchasedAt ?? null,
      input.salvageMinor ?? 0, input.lifeMonths ?? 60, input.note ?? null, dt()],
  );
}

/** Straight-line depreciation to date. */
export function straightLineDepreciation(
  asset: Asset, asOf = new Date(),
): { perMonthMinor: number; monthsElapsed: number; bookValueMinor: number } {
  const life = Math.max(1, asset.lifeMonths);
  const perMonth = Math.round((asset.costMinor - asset.salvageMinor) / life);
  const start = asset.purchasedAt ? new Date(asset.purchasedAt) : asOf;
  const months = Math.max(0, (asOf.getFullYear() - start.getFullYear()) * 12 + (asOf.getMonth() - start.getMonth()));
  const elapsed = Math.min(months, life);
  return {
    perMonthMinor: perMonth,
    monthsElapsed: elapsed,
    bookValueMinor: Math.max(asset.salvageMinor, asset.costMinor - perMonth * elapsed),
  };
}

// -------------------------------------------------------------- custom fields

export async function listCustomFields(
  db: Database, businessId: string, entity?: CustomField['entity'],
): Promise<CustomField[]> {
  const where = ['business_id = ?'];
  const params: (string | number)[] = [businessId];
  if (entity) { where.push('entity = ?'); params.push(entity); }
  const rows = await db.all<{
    id: string; business_id: string; entity: string; label: string; kind: string;
    required: number; sort_order: number;
  }>(`SELECT * FROM custom_field WHERE ${where.join(' AND ')} ORDER BY sort_order`, params);
  return rows.map((r) => ({
    id: r.id, businessId: r.business_id, entity: r.entity as CustomField['entity'],
    label: r.label, kind: r.kind as CustomField['kind'], required: bool(r.required),
    sortOrder: Number(r.sort_order),
  }));
}

export async function saveCustomField(
  db: Database,
  input: Partial<CustomField> & { businessId: string; entity: CustomField['entity']; label: string },
): Promise<void> {
  if (input.id) {
    await db.run('UPDATE custom_field SET label=?, kind=?, required=?, sort_order=? WHERE id=?',
      [input.label, input.kind ?? 'text', input.required ? 1 : 0, input.sortOrder ?? 0, input.id]);
    return;
  }
  await db.run(
    `INSERT INTO custom_field (id, business_id, entity, label, kind, required, sort_order)
     VALUES (?,?,?,?,?,?,?)`,
    [uuid(), input.businessId, input.entity, input.label, input.kind ?? 'text',
      input.required ? 1 : 0, input.sortOrder ?? 0],
  );
}

export async function deleteCustomField(db: Database, id: string): Promise<void> {
  await db.run('DELETE FROM custom_field WHERE id = ?', id);
}

// ------------------------------------------------------------------ settings

/**
 * Key/value settings, JSON-encoded — matches the existing `setting` table
 * (`key` primary, `value_json`), which is already used for cart persistence.
 */
export async function getSetting(db: Database, key: string): Promise<string | null> {
  const row = await db.get<{ value_json: string }>('SELECT value_json FROM setting WHERE key = ?', key);
  return row?.value_json ?? null;
}

export async function setSetting(db: Database, key: string, value: string): Promise<void> {
  await db.run(
    `INSERT INTO setting (key, value_json) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json`,
    [key, value],
  );
}

export async function deleteSetting(db: Database, key: string): Promise<void> {
  await db.run('DELETE FROM setting WHERE key = ?', key);
}
