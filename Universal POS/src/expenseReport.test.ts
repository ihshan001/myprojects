import { test } from 'node:test';
import assert from 'node:assert/strict';
import { expenseCsv, spreadsheetCell } from './expenseReport.ts';
import { addExpense } from './expenses.ts';
import { createDemo } from './domain.ts';

test('expense CSV escapes fields and neutralizes spreadsheet formulas', () => {
  assert.equal(spreadsheetCell('=SUM(A1)'), '"\'=SUM(A1)"');
  assert.equal(spreadsheetCell('  +danger'), '"\'  +danger"');
  assert.equal(spreadsheetCell('x,"y"'), '"x,""y"""');
  const store = addExpense(createDemo(false), { description: '=example', category: 'Rent', amount: 200000, date: '2026-01-01', method: 'Cash', note: 'a,b' });
  const csv = expenseCsv(store.expenses!);
  assert.match(csv, /^\ufeff/); assert.match(csv, /"'=example"/); assert.match(csv, /"2000.00"/); assert.match(csv, /"a,b"/);
});
