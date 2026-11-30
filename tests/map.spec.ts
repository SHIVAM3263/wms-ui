import { test, expect } from './support/fixtures';

test.describe('Warehouse map', () => {
  test('shows all 25 locations, a legend and A1, with states and counts matching the API', async ({ page, signIn, api }) => {
    await signIn('auditor');
    const state = await api.auditor.warehouse();

    const grid = page.getByTestId('warehouse-grid');
    await expect(grid.getByRole('gridcell')).toHaveCount(25);
    const legend = page.getByRole('list', { name: 'Legend' });
    for (const text of ['Free storage', 'Occupied storage', 'A1 transfer point']) await expect(legend).toContainText(text);

    await expect(page.getByTestId('cell-A1')).toHaveAttribute('data-state', 'transfer');
    await expect(page.getByTestId('cell-A1')).toHaveAccessibleName('A1, transfer point');
    for (const cell of state.locations.filter((l) => l.kind === 'storage')) {
      const expected = cell.pallet ? 'occupied' : 'free';
      const el = page.getByTestId(`cell-${cell.code}`);
      await expect(el).toHaveAttribute('data-state', expected);
      // State is conveyed in text too, not by colour alone.
      await expect(el).toHaveAccessibleName(new RegExp(`^${cell.code}, ${expected}`));
    }
    await expect(page.getByTestId('summary-occupied')).toHaveText(`Occupied: ${state.summary.occupied}`);
    await expect(page.getByTestId('summary-free')).toHaveText(`Free: ${state.summary.free}`);
    expect(state.summary.occupied + state.summary.free).toBe(24);
  });

  test('selecting an occupied location shows that pallet’s details; a free one says it is free', async ({ page, signIn, api, trackPallet }) => {
    const [code, freeCode] = await api.technician.freeLocations();
    const pallet = await api.technician.loadNew(code, { product_name: 'Detail check widgets', quantity: 321 });
    trackPallet(pallet.pallet_number);

    await signIn('technician');
    await page.getByTestId(`cell-${code}`).click();
    const details = page.getByTestId('pallet-details');
    await expect(details).toContainText(pallet.pallet_number);
    await expect(details).toContainText(pallet.barcode);
    await expect(details).toContainText('Detail check widgets');
    await expect(details).toContainText('321');
    await expect(page.getByTestId('location-status')).toHaveText('Occupied');

    await page.getByTestId(`cell-${freeCode}`).click();
    await expect(page.getByTestId('location-status')).toHaveText('Free');
    await expect(page.getByTestId('pallet-details')).toHaveCount(0);
  });
});
