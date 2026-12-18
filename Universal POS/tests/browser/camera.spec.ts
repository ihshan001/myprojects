import { test, expect } from 'playwright/test';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import QRCode from 'qrcode';

// A static synthetic webcam frame: no camera hardware or network is required.
const dir = mkdtempSync(join(tmpdir(), 'pos-camera-'));
const path = join(dir, 'qr.y4m');
const width = 640, height = 480, scale = 10;
const qr = QRCode.create('0012345678901', { errorCorrectionLevel: 'M' });
const y = Buffer.alloc(width * height, 235);
const offsetX = Math.floor((width - qr.modules.size * scale) / 2);
const offsetY = Math.floor((height - qr.modules.size * scale) / 2);
for (let row = 0; row < qr.modules.size; row++) for (let col = 0; col < qr.modules.size; col++) if (qr.modules.get(row, col)) {
  for (let dy = 0; dy < scale; dy++) y.fill(16, (offsetY + row * scale + dy) * width + offsetX + col * scale, (offsetY + row * scale + dy) * width + offsetX + (col + 1) * scale);
}
const frame = Buffer.concat([Buffer.from('FRAME\n'), y, Buffer.alloc(width * height / 2, 128)]);
writeFileSync(path, Buffer.concat([Buffer.from(`YUV4MPEG2 W${width} H${height} F10:1 Ip A1:1 C420jpeg\n`), frame]));
test.use({ launchOptions: { ...(process.env.POS_BROWSER_EXECUTABLE ? { executablePath: process.env.POS_BROWSER_EXECUTABLE } : {}), args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${path}`] } });
test.afterAll(() => rmSync(dir, { recursive: true, force: true }));

test('synthetic camera decodes QR locally and adds the matching product offline', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await page.getByRole('button', { name: 'Continue as guest' }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: /Start with an empty shop/ }).click();
  await page.getByRole('button', { name: 'Open my demo shop' }).click();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Products' }).click();
  await page.getByRole('button', { name: 'Import / export' }).click();
  const modal = page.getByRole('dialog', { name: 'Product import / export' });
  await modal.locator('input[type=file]').setInputFiles('public/product-template.csv');
  await modal.getByRole('checkbox').check();
  await modal.getByRole('button', { name: 'Import products', exact: true }).click();
  await expect(modal.getByText('2 products imported with opening stock.')).toBeVisible();
  await modal.getByRole('button', { name: 'Close' }).click();
  await context.setOffline(true);
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Sell' }).click();
  await page.getByRole('button', { name: 'Scan with camera' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Added Sample notebook' })).toBeVisible({ timeout: 12000 });
  await expect(page.getByRole('dialog', { name: 'Scan a code' })).toHaveCount(0);
});

test('floating navigation scan uses checkout or inventory context offline', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await page.getByRole('button', { name: 'Continue as guest' }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: /Start with an empty shop/ }).click();
  await page.getByRole('button', { name: 'Open my demo shop' }).click();
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  await nav.getByRole('button', { name: 'Products' }).click();
  await page.getByRole('button', { name: 'Import / export' }).click();
  const importer = page.getByRole('dialog', { name: 'Product import / export' });
  await importer.locator('input[type=file]').setInputFiles('public/product-template.csv');
  await importer.getByRole('checkbox').check();
  await importer.getByRole('button', { name: 'Import products', exact: true }).click();
  await expect(importer.getByText('2 products imported with opening stock.')).toBeVisible();
  await importer.getByRole('button', { name: 'Close' }).click();
  await nav.getByRole('button', { name: 'Home' }).click();
  await context.setOffline(true);
  await nav.getByRole('button', { name: 'Scan barcode' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Added Sample notebook' })).toBeVisible({ timeout: 12000 });
  await expect(page.locator('.cart-row').filter({ hasText: 'Sample notebook' })).toBeVisible();
  await nav.getByRole('button', { name: 'Products' }).click();
  await nav.getByRole('button', { name: 'Scan barcode' }).click();
  await expect(page.getByRole('dialog', { name: 'Manage product' }).getByLabel('Product name')).toHaveValue('Sample notebook', { timeout: 12000 });
  await page.getByRole('dialog', { name: 'Manage product' }).getByRole('button', { name: 'Close' }).click();
  await nav.getByRole('button', { name: 'Sell' }).click();
  await expect(page.locator('.cart-row').filter({ hasText: 'Sample notebook' })).toBeVisible();
});
