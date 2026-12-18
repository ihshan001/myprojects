import { test, expect } from 'playwright/test';

for (const viewport of [{ width: 320, height: 720 }, { width: 1440, height: 900 }]) {
  test(`scan navigation offers manual entry at ${viewport.width}px`, async ({ page, context }) => {
    await page.setViewportSize(viewport);
    await context.clearPermissions();
    await page.goto('/');
    await page.getByRole('button', { name: 'Continue as guest' }).click();
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await page.getByRole('button', { name: 'Open my demo shop' }).click();
    const scan = page.getByRole('button', { name: 'Scan barcode', exact: true }).filter({ visible: true });
    await expect(scan).toBeVisible();
    await scan.click();
    const dialog = page.getByRole('dialog', { name: 'Scan a code' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Enter code manually' }).click();
    await expect(page.getByLabel('Barcode lookup')).toBeFocused();
    await page.getByLabel('Barcode lookup').fill('UNKNOWN-123');
    await page.getByRole('button', { name: 'Add by barcode' }).click();
    await expect(page.getByRole('button', { name: 'Create product with this code' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  });
}
