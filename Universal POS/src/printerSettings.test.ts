import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { IDBFactory } from 'fake-indexeddb';
import { createDemo } from './domain.ts';
import { DEFAULT_PRINTER_SETTINGS, savePrinterSettings, validPrinterSettings } from './printerSettings.ts';
import { exportDemoBackup, importDemoBackup } from './demoBackup.ts';
import { createDemoRepository, DemoConflictError } from './demoRepository.ts';

test('receipt layout is optional on old stores and survives backup without affecting sales', async () => {
  const old = createDemo(); assert.equal(old.printerSettings, undefined); assert.equal(DEFAULT_PRINTER_SETTINGS.paperWidth, '80mm');
  assert.equal((await importDemoBackup(await exportDemoBackup(old))).store.printerSettings, undefined);
  const saved = savePrinterSettings(old, { paperWidth: '58mm' }); assert.equal(old.printerSettings, undefined);
  assert.deepEqual((await importDemoBackup(await exportDemoBackup(saved))).store.printerSettings, { paperWidth: '58mm' });
  assert.deepEqual(saved.sales, old.sales); assert.deepEqual(saved.products, old.products); assert.deepEqual(saved.movements, old.movements);
});
test('invalid printer settings are rejected by backup and stale edits cannot overwrite', async () => {
  const store = createDemo();
  for (const value of [null, {}, { paperWidth: '57mm' }, { paperWidth: 'A4', device: 'printer' }]) {
    assert.equal(validPrinterSettings(value), false);
    const payload = JSON.parse(await exportDemoBackup(store)); payload.data.printerSettings = value;
    payload.checksum = createHash('sha256').update(JSON.stringify(payload.data)).digest('hex');
    await assert.rejects(importDemoBackup(JSON.stringify(payload)), /invalid|inconsistent/);
  }
  const repo = createDemoRepository(new IDBFactory(), { getItem: () => null, removeItem: () => {} }, 'receipt-layout-conflict');
  const first = await repo.write(store, null); await repo.write(savePrinterSettings(store, { paperWidth: '58mm' }), first.revision);
  await assert.rejects(repo.write(savePrinterSettings(store, { paperWidth: 'A4' }), first.revision), DemoConflictError);
});
