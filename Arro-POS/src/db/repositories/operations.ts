/**
 * repositories/operations.ts — the money and stock surfaces that were missing.
 *
 * Everything here is real bookkeeping: a cash movement changes what is in the
 * till, a distributor order creates real debt, an approval blocks a real action.
 * Nothing writes a "demo" row.
 */

import type { Business, Distributor, Service } from '../../core/types';
import type { Database } from '../index';
import { nowIso, uuid } from '../../lib/format';

const dt = () => nowIso();
const num = (v: unknown) => Number(v ?? 0);

// ------------------------------------------------------------------ services

interface ServiceRow {
  id: string; business_id: string; name: string; price_minor: number;
  vat_rate_bp: number; unit: string; notes: string | null; active: number;
  created_at: string; updated_at: string;
}

function toService(r: ServiceRow): Service {
  return {
    id: r.id,
    businessId: r.business_id,
    name: r.name,
    priceMinor: num(r.price_minor),
    vatRateBp: num(r.vat_rate_bp),
    unit: r.unit,
    notes: r.notes,
    active: Number(r.active) === 1,
    createdAt: r.created_at,
  } as Service;
}

export async function listServices(db: Database, businessId: string): Promise<Service[]> {
  const rows = await db.all<ServiceRow>(
    'SELECT * FROM service WHERE business_id = ? ORDER BY active DESC, name',
    businessId,
  );
  return rows.map(toService);
}

export async function saveService(
  db: Database,
  input: { id?: string; businessId: string; name: string; priceMinor: number; vatRateBp?: number; unit?: string; notes?: string | null; active?: boolean },
): Promise<Service> {
  const ts = dt();
  const id = input.id ?? uuid();
  if (input.id) {
    await db.run(
      `UPDATE service SET name = ?, price_minor = ?, vat_rate_bp = ?, unit = ?, notes = ?, active = ?, updated_at = ?
       WHERE id = ?`,
      [input.name, input.priceMinor, input.vatRateBp ?? 0, input.unit ?? 'job', input.notes ?? null,
        input.active === false ? 0 : 1, ts, id],
    );
  } else {
    await db.run(
      `INSERT INTO service (id, business_id, name, price_minor, vat_rate_bp, unit, notes, active, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [id, input.businessId, input.name, input.priceMinor, input.vatRateBp ?? 0, input.unit ?? 'job',
        input.notes ?? null, input.active === false ? 0 : 1, ts, ts],
    );
  }
  const row = await db.get<ServiceRow>('SELECT * FROM service WHERE id = ?', id);
  return toService(row!);
}

/**
 * Services are never deleted: they appear on historic bills, and removing one
 * would make an old bill's lines unreconcilable. Deactivating hides it from the
 * picker while keeping the record.
 */
export async function retireService(db: Database, id: string): Promise<void> {
  await db.run('UPDATE service SET active = 0, updated_at = ? WHERE id = ?', [dt(), id]);
}

// ------------------------------------------------------------- cash and bank

export interface CashAccount {
  id: string;
  businessId: string;
  name: string;
  kind: 'cash' | 'bank' | 'wallet';
  openingMinor: number;
  balanceMinor: number;
}

interface CashAccountRow {
  id: string; business_id: string; name: string; kind: string;
  opening_minor: number; created_at: string;
}

/**
 * Balance is derived, never stored. A stored balance drifts the first time a
 * movement is deleted or a transaction half-fails, and then the till never
 * reconciles again.
 */
export async function listCashAccounts(db: Database, businessId: string): Promise<CashAccount[]> {
  const accounts = await db.all<CashAccountRow>(
    'SELECT * FROM cash_account WHERE business_id = ? ORDER BY kind, name', businessId,
  );
  const out: CashAccount[] = [];
  for (const a of accounts) {
    const row = await db.get<{ delta: number | null }>(
      `SELECT SUM(CASE WHEN direction = 'in' THEN amount_minor ELSE -amount_minor END) AS delta
       FROM cash_movement WHERE account_id = ?`,
      a.id,
    );
    out.push({
      id: a.id,
      businessId: a.business_id,
      name: a.name,
      kind: a.kind as CashAccount['kind'],
      openingMinor: num(a.opening_minor),
      balanceMinor: num(a.opening_minor) + num(row?.delta),
    });
  }
  return out;
}

export async function saveCashAccount(
  db: Database,
  input: { id?: string; businessId: string; name: string; kind?: CashAccount['kind']; openingMinor?: number },
): Promise<string> {
  const id = input.id ?? uuid();
  if (input.id) {
    await db.run('UPDATE cash_account SET name = ?, kind = ?, opening_minor = ? WHERE id = ?',
      [input.name, input.kind ?? 'cash', input.openingMinor ?? 0, id]);
  } else {
    await db.run(
      'INSERT INTO cash_account (id, business_id, name, kind, opening_minor, created_at) VALUES (?,?,?,?,?,?)',
      [id, input.businessId, input.name, input.kind ?? 'cash', input.openingMinor ?? 0, dt()],
    );
  }
  return id;
}

export async function recordCashMovement(
  db: Database,
  input: { businessId: string; accountId: string; direction: 'in' | 'out'; amountMinor: number; reason?: string | null; ref?: string | null },
): Promise<void> {
  if (input.amountMinor <= 0) throw new Error('Amount must be greater than zero');
  await db.run(
    `INSERT INTO cash_movement (id, business_id, account_id, direction, amount_minor, reason, ref, created_at)
     VALUES (?,?,?,?,?,?,?,?)`,
    [uuid(), input.businessId, input.accountId, input.direction, Math.round(input.amountMinor),
      input.reason ?? null, input.ref ?? null, dt()],
  );
}

export interface CashMovement {
  id: string;
  accountId: string;
  direction: 'in' | 'out';
  amountMinor: number;
  reason: string | null;
  ref: string | null;
  createdAt: string;
}

export async function listCashMovements(db: Database, accountId: string, limit = 50): Promise<CashMovement[]> {
  const rows = await db.all<{
    id: string; account_id: string; direction: string; amount_minor: number;
    reason: string | null; ref: string | null; created_at: string;
  }>(
    'SELECT * FROM cash_movement WHERE account_id = ? ORDER BY created_at DESC LIMIT ?',
    [accountId, limit],
  );
  return rows.map((r) => ({
    id: r.id,
    accountId: r.account_id,
    direction: r.direction as 'in' | 'out',
    amountMinor: num(r.amount_minor),
    reason: r.reason,
    ref: r.ref,
    createdAt: r.created_at,
  }));
}

/** Moving money between two accounts: one movement each way, same amount. */
export async function transferCash(
  db: Database,
  input: { businessId: string; fromAccountId: string; toAccountId: string; amountMinor: number; reason?: string },
): Promise<void> {
  if (input.fromAccountId === input.toAccountId) throw new Error('Pick two different accounts');
  if (input.amountMinor <= 0) throw new Error('Amount must be greater than zero');
  await db.transaction(async (tx) => {
    await recordCashMovement(tx, { ...input, accountId: input.fromAccountId, direction: 'out', reason: input.reason ?? 'Transfer' });
    await recordCashMovement(tx, { ...input, accountId: input.toAccountId, direction: 'in', reason: input.reason ?? 'Transfer' });
  });
}

// -------------------------------------------------------------- distributors

interface DistributorRow {
  id: string; business_id: string; name: string; phone: string | null; address: string | null;
  price_list_id: string | null; credit_limit_minor: number; notes: string | null;
  active: number; created_at: string; updated_at: string;
}

function toDistributor(r: DistributorRow): Distributor {
  return {
    id: r.id,
    businessId: r.business_id,
    name: r.name,
    phone: r.phone,
    address: r.address,
    priceListId: r.price_list_id,
    creditLimitMinor: num(r.credit_limit_minor),
    notes: r.notes,
    active: Number(r.active) === 1,
    createdAt: r.created_at,
  } as Distributor;
}

export async function listDistributors(db: Database, businessId: string): Promise<Distributor[]> {
  const rows = await db.all<DistributorRow>(
    'SELECT * FROM distributor WHERE business_id = ? ORDER BY active DESC, name', businessId,
  );
  return rows.map(toDistributor);
}

export async function saveDistributor(
  db: Database,
  input: { id?: string; businessId: string; name: string; phone?: string | null; address?: string | null; priceListId?: string | null; creditLimitMinor?: number; notes?: string | null; active?: boolean },
): Promise<Distributor> {
  const ts = dt();
  const id = input.id ?? uuid();
  if (input.id) {
    await db.run(
      `UPDATE distributor SET name=?, phone=?, address=?, price_list_id=?, credit_limit_minor=?, notes=?, active=?, updated_at=? WHERE id=?`,
      [input.name, input.phone ?? null, input.address ?? null, input.priceListId ?? null,
        input.creditLimitMinor ?? 0, input.notes ?? null, input.active === false ? 0 : 1, ts, id],
    );
  } else {
    await db.run(
      `INSERT INTO distributor (id, business_id, name, phone, address, price_list_id, credit_limit_minor, notes, active, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [id, input.businessId, input.name, input.phone ?? null, input.address ?? null, input.priceListId ?? null,
        input.creditLimitMinor ?? 0, input.notes ?? null, input.active === false ? 0 : 1, ts, ts],
    );
  }
  const row = await db.get<DistributorRow>('SELECT * FROM distributor WHERE id = ?', id);
  return toDistributor(row!);
}

/**
 * What a distributor can still buy on credit. Used to block an order that would
 * exceed the ceiling, which is the whole point of having a ceiling.
 */
export async function distributorHeadroom(db: Database, id: string): Promise<number> {
  const row = await db.get<{ limit_minor: number; owes: number | null }>(
    `SELECT d.credit_limit_minor AS limit_minor,
            (SELECT SUM(s.due_minor) FROM sale s WHERE s.customer_id = d.id) AS owes
     FROM distributor d WHERE d.id = ?`, id,
  );
  if (!row) return 0;
  return Math.max(0, num(row.limit_minor) - num(row.owes));
}

// --------------------------------------------------------------- permissions

/**
 * Permission keys are plain strings so a new one needs no migration. Only the
 * ones the app actually enforces are listed; inventing a matrix nobody checks
 * would be worse than having none.
 */
export const PERMISSIONS = [
  'void_sale',
  'give_discount',
  'delete_records',
  'view_reports',
  'manage_staff',
  'manage_prices',
  'receive_stock',
  'open_shop',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export async function listStaffPermissions(db: Database, staffId: string): Promise<Record<string, boolean>> {
  const rows = await db.all<{ permission: string; granted: number }>(
    'SELECT permission, granted FROM staff_permission WHERE staff_id = ?', staffId,
  );
  const out: Record<string, boolean> = {};
  for (const r of rows) out[r.permission] = Number(r.granted) === 1;
  return out;
}

export async function setStaffPermission(db: Database, staffId: string, permission: string, granted: boolean): Promise<void> {
  await db.run(
    `INSERT INTO staff_permission (id, staff_id, permission, granted, created_at)
     VALUES (?,?,?,?,?)
     ON CONFLICT(id) DO UPDATE SET granted = excluded.granted`,
    [`${staffId}:${permission}`, staffId, permission, granted ? 1 : 0, dt()],
  );
}

// ----------------------------------------------------------------- approvals

export interface Approval {
  id: string;
  kind: string;
  entityId: string | null;
  amountMinor: number | null;
  summary: string | null;
  status: 'pending' | 'approved' | 'rejected';
  requestedBy: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
  createdAt: string;
}

export async function listApprovals(db: Database, businessId: string, status: 'pending' | 'approved' | 'rejected' | 'all' = 'pending'): Promise<Approval[]> {
  const rows = status === 'all'
    ? await db.all<Record<string, never>>('SELECT * FROM approval WHERE business_id = ? ORDER BY created_at DESC LIMIT 100', businessId)
    : await db.all<Record<string, never>>('SELECT * FROM approval WHERE business_id = ? AND status = ? ORDER BY created_at DESC LIMIT 100', [businessId, status]);
  return (rows as unknown as {
    id: string; kind: string; entity_id: string | null; amount_minor: number | null;
    summary: string | null; status: string; requested_by: string | null;
    decided_by: string | null; decided_at: string | null; created_at: string;
  }[]).map((r) => ({
    id: r.id,
    kind: r.kind,
    entityId: r.entity_id,
    amountMinor: r.amount_minor,
    summary: r.summary,
    status: r.status as Approval['status'],
    requestedBy: r.requested_by,
    decidedBy: r.decided_by,
    decidedAt: r.decided_at,
    createdAt: r.created_at,
  }));
}

export async function requestApproval(
  db: Database,
  input: { businessId: string; kind: string; entityId?: string | null; amountMinor?: number | null; summary?: string; requestedBy?: string },
): Promise<string> {
  const id = uuid();
  await db.run(
    `INSERT INTO approval (id, business_id, kind, entity_id, amount_minor, summary, status, requested_by, created_at)
     VALUES (?,?,?,?,?,?,'pending',?,?)`,
    [id, input.businessId, input.kind, input.entityId ?? null, input.amountMinor ?? null,
      input.summary ?? null, input.requestedBy ?? null, dt()],
  );
  return id;
}

export async function decideApproval(
  db: Database,
  id: string,
  decision: 'approved' | 'rejected',
  decidedBy?: string,
): Promise<void> {
  await db.run(
    'UPDATE approval SET status = ?, decided_by = ?, decided_at = ? WHERE id = ?',
    [decision, decidedBy ?? null, dt(), id],
  );
}

// -------------------------------------------------------------------- places

export interface Place {
  id: string;
  name: string;
  kind: string;
  active: boolean;
}

export async function listPlaces(db: Database, businessId: string): Promise<Place[]> {
  const rows = await db.all<{ id: string; name: string; kind: string; active: number }>(
    'SELECT id, name, kind, active FROM place WHERE business_id = ? ORDER BY active DESC, name',
    businessId,
  );
  return rows.map((r) => ({ id: r.id, name: r.name, kind: r.kind, active: Number(r.active) === 1 }));
}

export async function savePlace(
  db: Database,
  input: { id?: string; businessId: string; name: string; kind?: string },
): Promise<void> {
  if (input.id) {
    await db.run('UPDATE place SET name = ?, kind = ? WHERE id = ?', [input.name, input.kind ?? 'shop', input.id]);
  } else {
    await db.run(
      'INSERT INTO place (id, business_id, name, kind, active, created_at) VALUES (?,?,?,?,1,?)',
      [uuid(), input.businessId, input.name, input.kind ?? 'shop', dt()],
    );
  }
}

// --------------------------------------------------------------- diagnostics

export interface Diagnostics {
  schemaVersion: number;
  tables: number;
  counts: Record<string, number>;
  dbSizeBytes: number | null;
  integrity: string;
  pendingSync: number;
  lastActivity: string | null;
}

/**
 * A real health check, not a "looks fine" screen. `PRAGMA integrity_check` is
 * the only thing that reliably detects a half-written page after a power cut.
 */
export async function runDiagnostics(db: Database, businessId: string): Promise<Diagnostics> {
  const version = await db.get<{ value: string }>("SELECT value FROM meta WHERE key = 'schema_version'");
  const tableRow = await db.get<{ c: number }>(
    "SELECT COUNT(*) AS c FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'",
  );
  const integrity = await db.get<{ integrity_check: string }>('PRAGMA integrity_check');
  const size = await db.get<{ page_count: number; page_size: number }>('PRAGMA page_count, page_size').catch(() => null);

  const counts: Record<string, number> = {};
  for (const table of ['product', 'sale', 'customer', 'supplier', 'purchase_order', 'expense', 'journal_entry', 'service']) {
    const row = await db.get<{ c: number }>(`SELECT COUNT(*) AS c FROM ${table} WHERE business_id = ?`, businessId).catch(() => null);
    if (row) counts[table] = Number(row.c);
  }

  const pending = await db.get<{ c: number }>('SELECT COUNT(*) AS c FROM sync_queue');
  const last = await db.get<{ created_at: string }>(
    'SELECT created_at FROM activity_log WHERE business_id = ? ORDER BY created_at DESC LIMIT 1', businessId,
  );

  return {
    schemaVersion: Number(version?.value ?? 0),
    tables: Number(tableRow?.c ?? 0),
    counts,
    dbSizeBytes: size ? num(size.page_count) * num(size.page_size) : null,
    integrity: integrity?.integrity_check ?? 'unknown',
    pendingSync: Number(pending?.c ?? 0),
    lastActivity: last?.created_at ?? null,
  };
}

export type { Business };

// ----------------------------------------------------- approval-gated policy

/**
 * The largest discount a cashier may give without the owner signing off.
 * Stored as a setting so it can change without a migration; returns 0 when
 * unset, which means every discount needs approval — a safe default.
 */
export async function readDiscountThreshold(db: Database): Promise<number> {
  const row = await db.get<{ value_json: string }>(
    "SELECT value_json FROM setting WHERE key = 'discount_threshold_minor'",
  );
  const n = Number(row?.value_json ?? 0);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}

export async function writeDiscountThreshold(db: Database, minor: number): Promise<void> {
  await db.run(
    `INSERT INTO setting (key, value_json) VALUES ('discount_threshold_minor', ?)
     ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json`,
    String(Math.max(0, Math.round(minor))),
  );
}

/**
 * Whether this discount may be taken without a second pair of eyes. The caller
 * is expected to raise an approval request and block the sale when this is
 * false — the threshold does nothing on its own.
 */
export async function discountNeedsApproval(
  db: Database,
  discountMinor: number,
  subtotalMinor: number,
): Promise<boolean> {
  if (discountMinor <= 0) return false;
  const threshold = await readDiscountThreshold(db);
  if (threshold === 0) return discountMinor > 0;
  // Approve if EITHER limit is broken. Using && here would let a 30% discount
  // through on a small bill simply because the rupee amount was under the
  // threshold - which is exactly how a cashier would under-ring a sale.
  // The share test also catches the "small bill, huge percentage" case a
  // fixed rupee threshold always misses.
  return discountMinor > threshold || (subtotalMinor > 0 && discountMinor > subtotalMinor * 0.05);
}
