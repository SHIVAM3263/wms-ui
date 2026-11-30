import { test, expect } from './support/fixtures';

test('on a phone the map fits the screen, the menu works, and Load opens a full-screen form', async ({ page, signIn }) => {
  await signIn('technician');
  const grid = page.getByTestId('warehouse-grid');
  await expect(grid.getByRole('gridcell')).toHaveCount(25);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const box = await page.getByTestId('cell-E5').boundingBox();
  expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  expect(box!.width).toBeGreaterThanOrEqual(44); // comfortable touch target

  await page.getByRole('button', { name: 'Load', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Load pallet' });
  await expect(dialog).toBeVisible();
  const dBox = await dialog.boundingBox();
  expect(Math.round(dBox!.width)).toBe(page.viewportSize()!.width);
  await dialog.getByRole('button', { name: 'Cancel' }).click();

  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('link', { name: 'Shuttle' }).click();
  await expect(page.getByTestId('shuttle-identifier')).toBeVisible();
});
