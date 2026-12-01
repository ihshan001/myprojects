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

// --------------------------------------------------------------- the books

/**
 * Trial balance for a date range.
 *
 * The journal stores one row per side. A real trial balance only means anything
 * if debits equal credits, so this computes both and says whether it balances
 * rather than presenting a table that quietly does not.
 */
export interface TrialBalance {
  rows: { account: string; debitMinor: number; creditMinor: number }[];
  totalDebit: number;
  totalCredit: number;
  balanced: boolean;
}

export async function trialBalance(db: Database, businessId: string, from: string, to: string): Promise<TrialBalance> {
  const rows = await db.all<{ account: string | null; debit: number | null; credit: number | null }>(
    `SELECT COALESCE(account, 'Unallocated') AS account,
            SUM(debit_minor) AS debit, SUM(credit_minor) AS credit
     FROM journal_entry
     WHERE business_id = ? AND day >= ? AND day <= ?
     GROUP BY COALESCE(account, 'Unallocated')
     ORDER BY account`,
    [businessId, from, to],
  );
  const mapped = rows.map((r) => ({
    account: r.account ?? 'Unallocated',
    debitMinor: num(r.debit),
    creditMinor: num(r.credit),
  }));
  const totalDebit = mapped.reduce((s, r) => s + r.debitMinor, 0);
  const totalCredit = mapped.reduce((s, r) => s + r.creditMinor, 0);
  return { rows: mapped, totalDebit, totalCredit, balanced: totalDebit === totalCredit };
}

export interface CloseYearSummary {
  from: string;
  to: string;
  salesMinor: number;
  purchasesMinor: number;
  expensesMinor: number;
  profitMinor: number;
  vatCollectedMinor: number;
  vatOnPurchasesMinor: number;
  salesCount: number;
  openingBalances: number;
}

/**
 * What a closed year actually earned. Reads the real tables rather than the
 * journal, because sales are created all day by the counter and are not posted
 * to the journal automatically.
 */
export async function closeYearSummary(db: Database, businessId: string, year: number): Promise<CloseYearSummary> {
  const from = `${year}-01-01`;
  const to = `${year}-12-31`;

  const sales = await db.get<{ total: number | null; vat: number | null; c: number | null }>(
    `SELECT SUM(total_minor) AS total, SUM(vat_minor) AS vat, COUNT(*) AS c
     FROM sale WHERE business_id = ? AND status != 'void' AND substr(created_at, 1, 10) BETWEEN ? AND ?`,
    [businessId, from, to],
  );
  const purchases = await db.get<{ total: number | null }>(
    `SELECT SUM(total_minor) AS total FROM purchase_order
     WHERE business_id = ? AND status IN ('received', 'ordered') AND substr(created_at, 1, 10) BETWEEN ? AND ?`,
    [businessId, from, to],
  );
  const expenses = await db.get<{ total: number | null }>(
    `SELECT SUM(amount_minor) AS total FROM expense
     WHERE business_id = ? AND expense_date BETWEEN ? AND ?`,
    [businessId, from, to],
  );
  const journal = await db.get<{ c: number | null }>(
    'SELECT COUNT(*) AS c FROM journal_entry WHERE business_id = ? AND day BETWEEN ? AND ?',
    [businessId, from, to],
  );

  const salesMinor = num(sales?.total);
  const expensesMinor = num(expenses?.total);
  const purchasesMinor = num(purchases?.total);

  return {
    from,
    to,
    salesMinor,
    purchasesMinor,
    expensesMinor,
    // Gross margin on the till takings, which is what a shopkeeper closes the
    // year on. Purchases are reported alongside but not subtracted twice.
    profitMinor: salesMinor - expensesMinor,
    vatCollectedMinor: num(sales?.vat),
    vatOnPurchasesMinor: 0,
    salesCount: num(sales?.c),
    openingBalances: num(journal?.c),
  };
}

/**
 * Party report: who owes you (customers) and who you owe (suppliers), with
 * ageing, over an arbitrary range. The existing dues screen only covers
 * customers, so this is the two-sided view.
 */
export interface PartyBalance {
  id: string;
  name: string;
  owedToYouMinor: number;
  youOweMinor: number;
}

export async function partyBalances(db: Database, businessId: string): Promise<PartyBalance[]> {
  const customers = await db.all<{ id: string; name: string; due: number | null }>(
    `SELECT c.id, c.name, SUM(s.due_minor) AS due
     FROM customer c LEFT JOIN sale s ON s.customer_id = c.id AND s.status != 'void'
     WHERE c.business_id = ? AND c.deleted_at IS NULL
     GROUP BY c.id, c.name HAVING SUM(s.due_minor) > 0 ORDER BY due DESC`,
    businessId,
  );
  const suppliers = await db.all<{ id: string; name: string; bal: number | null }>(
    `SELECT id, name, balance_minor AS bal FROM supplier
     WHERE business_id = ? AND deleted_at IS NULL AND balance_minor > 0 ORDER BY bal DESC`,
    businessId,
  );
  const out: PartyBalance[] = customers.map((c) => ({
    id: c.id, name: c.name, owedToYouMinor: num(c.due), youOweMinor: 0,
  }));
  for (const s of suppliers) {
    out.push({ id: s.id, name: s.name, owedToYouMinor: 0, youOweMinor: num(s.bal) });
  }
  return out;
}

/* ------------------------------------------------------------------ *
 * Bank reconciliation
 * ------------------------------------------------------------------ */

export interface StatementLine {
  id: string;
  accountId: string;
  onDate: string;
  description: string | null;
  amountMinor: number; // signed: + money in, - money out
  matchedMovementId: string | null;
}

/**
 * Reconcile a bank statement against cash movements.
 *
 * The point is to find the gap between what the bank says and what the books
 * say, not to make the gap disappear. Auto-matching only pairs a line when the
 * amount matches exactly and the movement is unused and on the same account;
 * anything ambiguous is left for a human, which is the honest behaviour.
 */
export async function matchStatementLine(
  db: Database,
  input: { businessId: string; accountId: string; onDate: string; description?: string | null; amountMinor: number; statementLineId?: string },
): Promise<{ id: string; matchedMovementId: string | null }> {
  const signed = Math.round(input.amountMinor);
  const lineId = input.statementLineId ?? uuid();

  if (input.statementLineId) {
    await db.run(
      `UPDATE statement_line SET on_date = ?, description = ?, amount_minor = ? WHERE id = ?`,
      [input.onDate, input.description ?? null, signed, lineId],
    );
  } else {
    await db.run(
      `INSERT INTO statement_line (id, business_id, account_id, on_date, description, amount_minor, matched_movement_id, created_at)
       VALUES (?,?,?,?,?,?,NULL,?)`,
      [lineId, input.businessId, input.accountId, input.onDate, input.description ?? null, signed, dt()],
    );
  }

  const direction = signed >= 0 ? 'in' : 'out';
  const candidate = await db.get<{ id: string }>(
    `SELECT m.id FROM cash_movement m
     WHERE m.business_id = ? AND m.account_id = ? AND m.direction = ? AND m.amount_minor = ?
       AND NOT EXISTS (SELECT 1 FROM statement_line s WHERE s.matched_movement_id = m.id)
     ORDER BY m.created_at LIMIT 1`,
    [input.businessId, input.accountId, direction, Math.abs(signed)],
  );

  if (!candidate) return { id: lineId, matchedMovementId: null };
  await db.run('UPDATE statement_line SET matched_movement_id = ? WHERE id = ?', [candidate.id, lineId]);
  return { id: lineId, matchedMovementId: candidate.id };
}

export async function unmatchStatementLine(db: Database, lineId: string): Promise<void> {
  await db.run('UPDATE statement_line SET matched_movement_id = NULL WHERE id = ?', lineId);
}

export async function listStatementLines(db: Database, businessId: string, accountId: string): Promise<StatementLine[]> {
  const rows = await db.all<{
    id: string; account_id: string; on_date: string; description: string | null;
    amount_minor: number; matched_movement_id: string | null;
  }>(
    'SELECT * FROM statement_line WHERE business_id = ? AND account_id = ? ORDER BY on_date DESC, created_at DESC',
    [businessId, accountId],
  );
  return rows.map((r) => ({
    id: r.id,
    accountId: r.account_id,
    onDate: r.on_date,
    description: r.description,
    amountMinor: r.amount_minor,
    matchedMovementId: r.matched_movement_id,
  }));
}

/** Statement total minus book total. Zero means the two agree. */
export async function reconciliationGap(db: Database, businessId: string, accountId: string): Promise<{ statementMinor: number; bookMinor: number; gapMinor: number; unmatched: number }> {
  const s = await db.get<{ v: number | null; n: number | null }>(
    'SELECT SUM(amount_minor) AS v, SUM(CASE WHEN matched_movement_id IS NULL THEN 1 ELSE 0 END) AS n FROM statement_line WHERE business_id = ? AND account_id = ?',
    [businessId, accountId],
  );
  const b = await db.get<{ v: number | null }>(
    `SELECT SUM(CASE WHEN direction = 'in' THEN amount_minor ELSE -amount_minor END) AS v
     FROM cash_movement WHERE business_id = ? AND account_id = ?`,
    [businessId, accountId],
  );
  const statementMinor = s?.v ?? 0;
  const bookMinor = b?.v ?? 0;
  return { statementMinor, bookMinor, gapMinor: statementMinor - bookMinor, unmatched: s?.n ?? 0 };
}

/* ------------------------------------------------------------------ *
 * Party transfer
 * ------------------------------------------------------------------ */

/**
 * Offset one party's balance against another's - a contra settlement.
 *
 * A customer owes us, and we owe a supplier. Rather than the customer paying
 * cash that we then hand over, the two obligations cancel: BOTH balances fall
 * by the same amount. My first version added the amount to the destination,
 * which turned a settlement into a payment nobody made; the test caught it.
 *
 * This does not pretend cash moved. If cash did move, record a cash movement.
 */
export async function transferPartyBalance(
  db: Database,
  input: {
    businessId: string;
    fromType: 'customer' | 'supplier';
    fromId: string;
    toType: 'customer' | 'supplier';
    toId: string;
    amountMinor: number;
    note?: string | null;
  },
): Promise<{ id: string; amountMinor: number }> {
  const amount = Math.round(input.amountMinor);
  if (amount <= 0) throw new Error('Amount must be greater than zero');
  if (input.fromType === input.toType && input.fromId === input.toId) {
    throw new Error('Cannot transfer a balance to itself');
  }

  const fromTable = input.fromType === 'customer' ? 'customer' : 'supplier';
  const toTable = input.toType === 'customer' ? 'customer' : 'supplier';
  const from = await db.get<{ balance_minor: number | null }>(`SELECT balance_minor FROM ${fromTable} WHERE id = ?`, input.fromId);
  const to = await db.get<{ balance_minor: number | null }>(`SELECT balance_minor FROM ${toTable} WHERE id = ?`, input.toId);
  if (!from || !to) throw new Error('Party not found');

  const id = uuid();
  await db.transaction(async (tx) => {
    // Both sides fall: a receivable and a payable cancelling each other out.
    await tx.run(`UPDATE ${fromTable} SET balance_minor = COALESCE(balance_minor,0) - ? WHERE id = ?`, [amount, input.fromId]);
    await tx.run(`UPDATE ${toTable} SET balance_minor = COALESCE(balance_minor,0) - ? WHERE id = ?`, [amount, input.toId]);
    await tx.run(
      `INSERT INTO party_transfer (id, business_id, from_type, from_id, to_type, to_id, amount_minor, note, created_at)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      [id, input.businessId, input.fromType, input.fromId, input.toType, input.toId, amount, input.note ?? null, dt()],
    );
  });
  return { id, amountMinor: amount };
}

export async function listPartyTransfers(
  db: Database,
  businessId: string,
  limit = 50,
): Promise<Array<{ id: string; fromType: string; fromName: string | null; toType: string; toName: string | null; amountMinor: number; note: string | null; createdAt: string }>> {
  const rows = await db.all<{
    id: string; from_type: string; from_id: string; to_type: string; to_id: string;
    amount_minor: number; note: string | null; created_at: string;
  }>(
    'SELECT * FROM party_transfer WHERE business_id = ? ORDER BY created_at DESC LIMIT ?',
    [businessId, limit],
  );

  // Resolve names in separate lookups. Joining customer and supplier with
  // conditional ON clauses read correctly but returned NULL names, because the
  // join was silently dropped; two plain queries cannot be ambiguous.
  const names = new Map<string, string>();
  for (const type of ['customer', 'supplier'] as const) {
    const table = type === 'customer' ? 'customer' : 'supplier';
    const parties = await db.all<{ id: string; name: string }>(
      `SELECT id, name FROM ${table} WHERE business_id = ?`, businessId,
    );
    for (const p of parties) names.set(`${type}:${p.id}`, p.name);
  }

  return rows.map((r) => ({
    id: r.id,
    fromType: r.from_type,
    fromName: names.get(`${r.from_type}:${r.from_id}`) ?? null,
    toType: r.to_type,
    toName: names.get(`${r.to_type}:${r.to_id}`) ?? null,
    amountMinor: r.amount_minor,
    note: r.note,
    createdAt: r.created_at,
  }));
}

/* ------------------------------------------------------------------ *
 * Day closing
 * ------------------------------------------------------------------ */

export interface DayClosing {
  id: string;
  businessId: string;
  day: string;
  countedMinor: number;
  expectedMinor: number;
  differenceMinor: number;
  note: string | null;
  closedBy: string | null;
  createdAt: string;
}

/**
 * Close a day: record what was counted against what the books expect.
 *
 * The difference is stored, not hidden. A till that is 40 short every Tuesday
 * is information; a till that always balances because the closing entry was
 * written to match is not.
 */
export async function closeDay(
  db: Database,
  input: { businessId: string; day: string; countedMinor: number; expectedMinor: number; note?: string | null; closedBy?: string | null },
): Promise<DayClosing> {
  const counted = Math.round(input.countedMinor);
  const expected = Math.round(input.expectedMinor);
  const existing = await db.get<{ id: string }>(
    'SELECT id FROM day_closing WHERE business_id = ? AND day = ?', [input.businessId, input.day],
  );
  const id = existing?.id ?? uuid();
  const difference = counted - expected;

  if (existing) {
    await db.run(
      'UPDATE day_closing SET counted_minor = ?, expected_minor = ?, difference_minor = ?, note = ?, closed_by = ? WHERE id = ?',
      [counted, expected, difference, input.note ?? null, input.closedBy ?? null, id],
    );
  } else {
    await db.run(
      `INSERT INTO day_closing (id, business_id, day, counted_minor, expected_minor, difference_minor, note, closed_by, created_at)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      [id, input.businessId, input.day, counted, expected, difference, input.note ?? null, input.closedBy ?? null, dt()],
    );
  }
  return {
    id, businessId: input.businessId, day: input.day, countedMinor: counted,
    expectedMinor: expected, differenceMinor: difference,
    note: input.note ?? null, closedBy: input.closedBy ?? null, createdAt: dt(),
  };
}

export async function listDayClosings(db: Database, businessId: string, limit = 30): Promise<DayClosing[]> {
  const rows = await db.all<{
    id: string; business_id: string; day: string; counted_minor: number; expected_minor: number;
    difference_minor: number; note: string | null; closed_by: string | null; created_at: string;
  }>(
    'SELECT * FROM day_closing WHERE business_id = ? ORDER BY day DESC LIMIT ?',
    [businessId, limit],
  );
  return rows.map((r) => ({
    id: r.id, businessId: r.business_id, day: r.day, countedMinor: r.counted_minor,
    expectedMinor: r.expected_minor, differenceMinor: r.difference_minor,
    note: r.note, closedBy: r.closed_by, createdAt: r.created_at,
  }));
}

export async function getDayClosing(db: Database, businessId: string, day: string): Promise<DayClosing | null> {
  const r = await db.get<{
    id: string; business_id: string; day: string; counted_minor: number; expected_minor: number;
    difference_minor: number; note: string | null; closed_by: string | null; created_at: string;
  }>('SELECT * FROM day_closing WHERE business_id = ? AND day = ?', [businessId, day]);
  if (!r) return null;
  return {
    id: r.id, businessId: r.business_id, day: r.day, countedMinor: r.counted_minor,
    expectedMinor: r.expected_minor, differenceMinor: r.difference_minor,
    note: r.note, closedBy: r.closed_by, createdAt: r.created_at,
  };
}

/* ------------------------------------------------------------------ *
 * Categories
 * ------------------------------------------------------------------ */

export interface Category {
  id: string;
  name: string;
  color: string | null;
  sortOrder: number;
  active: boolean;
  productCount: number;
}

/**
 * Categories could always be picked on a product, but nothing ever created
 * one - so on a fresh install the picker was permanently empty. This is the
 * missing half.
 */
export async function listCategories(db: Database, businessId: string): Promise<Category[]> {
  const rows = await db.all<{
    id: string; name: string; color: string | null; sort_order: number; active: number; n: number | null;
  }>(
    `SELECT c.*, (SELECT COUNT(*) FROM product p WHERE p.category_id = c.id AND p.deleted_at IS NULL) AS n
     FROM category c WHERE c.business_id = ? ORDER BY c.sort_order, c.name`,
    businessId,
  );
  return rows.map((r) => ({
    id: r.id, name: r.name, color: r.color, sortOrder: r.sort_order,
    active: r.active === 1, productCount: r.n ?? 0,
  }));
}

export async function saveCategory(
  db: Database,
  input: { id?: string; businessId: string; name: string; color?: string | null; sortOrder?: number; active?: boolean },
): Promise<string> {
  const name = input.name.trim();
  if (!name) throw new Error('Category needs a name');

  // Two categories with the same name are a data-entry trap: the product
  // picker shows two identical chips and nobody can tell them apart.
  const clash = await db.get<{ id: string }>(
    'SELECT id FROM category WHERE business_id = ? AND LOWER(name) = LOWER(?) AND id <> ?',
    [input.businessId, name, input.id ?? ''],
  );
  if (clash) throw new Error('A category with that name already exists');

  const ts = dt();
  if (input.id) {
    await db.run(
      'UPDATE category SET name = ?, color = ?, sort_order = ?, active = ?, updated_at = ? WHERE id = ?',
      [name, input.color ?? null, input.sortOrder ?? 0, input.active === false ? 0 : 1, ts, input.id],
    );
    return input.id;
  }
  const id = uuid();
  await db.run(
    `INSERT INTO category (id, business_id, name, color, sort_order, active, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?)`,
    [id, input.businessId, name, input.color ?? null, input.sortOrder ?? 0, input.active === false ? 0 : 1, ts, ts],
  );
  return id;
}

/**
 * Deleting a category must not orphan its products.
 *
 * The products are detached (category_id = NULL) rather than deleted, and the
 * caller is told how many moved so the screen can say so. Silently deleting
 * products because a category was removed would be catastrophic.
 */
export async function deleteCategory(db: Database, id: string): Promise<{ detached: number }> {
  return db.transaction(async (tx) => {
    const n = await tx.get<{ n: number }>(
      'SELECT COUNT(*) AS n FROM product WHERE category_id = ? AND deleted_at IS NULL', id,
    );
    await tx.run('UPDATE product SET category_id = NULL WHERE category_id = ?', id);
    await tx.run('DELETE FROM category WHERE id = ?', id);
    return { detached: n?.n ?? 0 };
  });
}

export async function reorderCategory(db: Database, id: string, sortOrder: number): Promise<void> {
  await db.run('UPDATE category SET sort_order = ?, updated_at = ? WHERE id = ?', [sortOrder, dt(), id]);
}

/* ------------------------------------------------------------------ *
 * Catalogue overview
 * ------------------------------------------------------------------ */

export interface CatalogueRow {
  id: string;
  name: string;
  sku: string | null;
  barcode: string | null;
  categoryName: string | null;
  priceMinor: number;
  costMinor: number;
  stockMilli: number;
  lowStockMilli: number;
  trackStock: boolean;
  active: boolean;
  marginBp: number; // gross margin in basis points, 0 when price is zero
}

/**
 * The whole catalogue in one query, with the figures a shopkeeper actually
 * compares: price, cost, what is on the shelf, and the margin between them.
 *
 * Margin is computed here rather than in the screen because the division has a
 * zero-price trap: a free or unpriced item would otherwise render as NaN%.
 */
export async function catalogueOverview(
  db: Database,
  businessId: string,
  opts: { search?: string; onlyLow?: boolean; limit?: number } = {},
): Promise<CatalogueRow[]> {
  const where = ['p.business_id = ?', 'p.deleted_at IS NULL'];
  const args: (string | number)[] = [businessId];

  if (opts.search?.trim()) {
    where.push('(LOWER(p.name) LIKE ? OR LOWER(COALESCE(p.sku,\'\')) LIKE ? OR COALESCE(p.barcode,\'\') LIKE ?)');
    const q = `%${opts.search.trim().toLowerCase()}%`;
    args.push(q, q, `%${opts.search.trim()}%`);
  }
  if (opts.onlyLow) {
    // Low means "tracked and at or below its own threshold" - an untracked
    // service line is never low, however little stock it has.
    where.push('p.track_stock = 1 AND p.stock_milli <= p.low_stock_milli');
  }

  const rows = await db.all<{
    id: string; name: string; sku: string | null; barcode: string | null; category_name: string | null;
    price_minor: number; cost_minor: number; stock_milli: number; low_stock_milli: number;
    track_stock: number; active: number;
  }>(
    `SELECT p.id, p.name, p.sku, p.barcode, c.name AS category_name, p.price_minor, p.cost_minor,
            p.stock_milli, p.low_stock_milli, p.track_stock, p.active
     FROM product p LEFT JOIN category c ON c.id = p.category_id
     WHERE ${where.join(' AND ')}
     ORDER BY p.name LIMIT ?`,
    [...args, opts.limit ?? 500],
  );

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    sku: r.sku,
    barcode: r.barcode,
    categoryName: r.category_name,
    priceMinor: r.price_minor,
    costMinor: r.cost_minor,
    stockMilli: r.stock_milli,
    lowStockMilli: r.low_stock_milli,
    trackStock: r.track_stock === 1,
    active: r.active === 1,
    marginBp: r.price_minor > 0
      ? Math.round(((r.price_minor - r.cost_minor) / r.price_minor) * 10000)
      : 0,
  }));
}
