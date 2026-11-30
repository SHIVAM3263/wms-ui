import { test, expect } from './support/fixtures';

test('another session’s load and unload appear on an open map within 5 seconds, without reloading', async ({ page, signIn, api, trackPallet }) => {
  const [code] = await api.technician.freeLocations();
  await signIn('auditor');
  const cell = page.getByTestId(`cell-${code}`);
  await expect(cell).toHaveAttribute('data-state', 'free');
  const occupiedBefore = (await api.auditor.warehouse()).summary.occupied;

  const pallet = await api.technician.loadNew(code);
  trackPallet(pallet.pallet_number);
  await expect(cell).toHaveAttribute('data-state', 'occupied', { timeout: 5_000 });
  await expect(page.getByTestId('summary-occupied')).toHaveText(`Occupied: ${occupiedBefore + 1}`, { timeout: 5_000 });

  // The auditor is inspecting the location while it is unloaded elsewhere.
  await cell.click();
  await expect(page.getByTestId('pallet-details')).toContainText(pallet.pallet_number);
  expect((await api.technician.unload(code, pallet.id)).status()).toBe(200);
  await expect(cell).toHaveAttribute('data-state', 'free', { timeout: 5_000 });
  await expect(page.getByTestId('location-status')).toHaveText('Free');
});
