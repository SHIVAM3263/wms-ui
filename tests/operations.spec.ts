import { test, expect } from './support/fixtures';
import { uniqueId } from './support/env';
import type { Page } from '@playwright/test';

async function fillLoadForm(page: Page, f: { pallet: string; barcode: string; product: string; qty: string; location?: string }) {
  const dialog = page.getByRole('dialog', { name: 'Load pallet' });
  await dialog.getByLabel('Pallet number').fill(f.pallet);
  await dialog.getByLabel('Barcode').fill(f.barcode);
  await dialog.getByLabel('Item / product name').fill(f.product);
  await dialog.getByLabel('Quantity').fill(f.qty);
  if (f.location) {
    await dialog.getByRole('combobox', { name: /Destination storage location/ }).click();
    await page.getByRole('option', { name: f.location, exact: true }).click();
  }
  return dialog;
}

test.describe('Stock operations (technician)', () => {
  test('loads a pallet into a chosen free location, then unloads it back to A1', async ({ page, signIn, api, trackPallet }) => {
    const [target] = await api.technician.freeLocations();
    const before = (await api.technician.warehouse()).summary;
    const id = uniqueId();
    trackPallet(id);

    await signIn('technician');
    await page.getByRole('button', { name: 'Load', exact: true }).click();
    const dialog = await fillLoadForm(page, { pallet: id, barcode: `BC-${id}`, product: 'Round-trip crates', qty: '12', location: target });
    await dialog.getByRole('button', { name: 'Load pallet' }).click();

    await expect(page.getByTestId('toast-success')).toContainText(`Pallet ${id} transferred from A1 to ${target}`);
    await expect(dialog).toBeHidden();
    const cell = page.getByTestId(`cell-${target}`);
    await expect(cell).toHaveAttribute('data-state', 'occupied');
    await expect(page.getByTestId('pallet-details')).toContainText('Round-trip crates'); // new location auto-selected
    await expect(page.getByTestId('summary-occupied')).toHaveText(`Occupied: ${before.occupied + 1}`);
    const stored = await api.technician.cell(target);
    expect(stored.pallet).toMatchObject({ pallet_number: id, barcode: `BC-${id}`, quantity: 12, product_name: 'Round-trip crates' });

    await page.getByRole('button', { name: 'Unload to A1' }).click();
    const confirm = page.getByRole('dialog', { name: 'Unload pallet?' });
    await expect(confirm).toContainText(id);
    await confirm.getByRole('button', { name: 'Confirm unload' }).click();
    await expect(page.getByTestId('toast-success')).toContainText(`returned from ${target} to A1`);
    await expect(cell).toHaveAttribute('data-state', 'free');
    await expect(page.getByTestId('summary-occupied')).toHaveText(`Occupied: ${before.occupied}`);
    expect((await api.technician.cell(target)).pallet).toBeNull();
  });

  test('invalid input is caught in the dialog and never sent to the API', async ({ page, signIn }) => {
    let loadRequests = 0;
    page.on('request', (r) => { if (r.url().includes('/api/operations/load/')) loadRequests += 1; });
    await signIn('technician');
    await page.getByRole('button', { name: 'Load', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Load pallet' });
    await dialog.getByRole('button', { name: 'Load pallet' }).click();
    await expect(dialog).toContainText('Pallet number is required.');
    await expect(dialog).toContainText('Barcode is required.');
    await expect(dialog).toContainText('Product name is required.');
    await expect(dialog).toContainText('Choose a destination.');

    await fillLoadForm(page, { pallet: 'has space', barcode: '12', product: 'x', qty: '0' });
    await dialog.getByRole('button', { name: 'Load pallet' }).click();
    await expect(dialog).toContainText("Use 1-32 letters, digits, '-' or '_'");
    await expect(dialog).toContainText("Use 4-64 letters, digits or '-'");
    await expect(dialog).toContainText('Enter a whole number from 1 to 100,000.');
    expect(loadRequests).toBe(0);
  });

  test('a pallet number already in stock is refused by the API and the reason is shown', async ({ page, signIn, api, trackPallet }) => {
    const [first, second] = await api.technician.freeLocations();
    const existing = await api.technician.loadNew(first);
    trackPallet(existing.pallet_number);

    await signIn('technician');
    await page.getByRole('button', { name: 'Load', exact: true }).click();
    // lower-case on purpose: identifiers are normalised, so this is the same pallet
    const dialog = await fillLoadForm(page, { pallet: existing.pallet_number.toLowerCase(), barcode: `BC-${uniqueId()}`, product: 'Dup', qty: '1', location: second });
    await dialog.getByRole('button', { name: 'Load pallet' }).click();

    await expect(page.getByTestId('load-error')).toContainText(`Pallet ${existing.pallet_number} is already in the warehouse`);
    await expect(dialog.getByLabel('Pallet number')).toHaveAttribute('aria-invalid', 'true');
    await expect(dialog).toBeVisible(); // user can correct and retry
    expect((await api.technician.cell(second)).pallet).toBeNull();
  });

  test('a destination filled by another session while the dialog is open is not loaded into', async ({ page, signIn, api, trackPallet }) => {
    const [target] = await api.technician.freeLocations();
    await signIn('technician');
    await page.getByTestId(`cell-${target}`).click();
    await page.getByRole('button', { name: `Load a pallet into ${target}` }).click();
    const id = uniqueId();
    trackPallet(id);
    const dialog = await fillLoadForm(page, { pallet: id, barcode: `BC-${id}`, product: 'Late', qty: '3' });

    const other = await api.admin.loadNew(target); // the other session wins the location
    trackPallet(other.pallet_number);
    await expect(dialog).toContainText(`${target} was just filled in another session`, { timeout: 5_000 });
    let loadRequests = 0;
    page.on('request', (r) => { if (r.url().includes('/api/operations/load/')) loadRequests += 1; });
    await dialog.getByRole('button', { name: 'Load pallet' }).click();
    await expect(dialog).toContainText(`${target} is no longer free. Choose another location.`);
    expect(loadRequests).toBe(0);
    expect((await api.technician.cell(target)).pallet?.pallet_number).toBe(other.pallet_number);
  });

  test('unloading from a stale view is refused when the location now holds a different pallet', async ({ page, signIn, api, trackPallet }) => {
    const [code] = await api.technician.freeLocations();
    const original = await api.technician.loadNew(code);
    trackPallet(original.pallet_number);

    await signIn('technician');
    await page.getByTestId(`cell-${code}`).click();
    await page.getByRole('button', { name: 'Unload to A1' }).click();
    const confirm = page.getByRole('dialog', { name: 'Unload pallet?' });
    await expect(confirm).toContainText(original.pallet_number);

    // Meanwhile, another session swaps the pallet in that location.
    expect((await api.admin.unload(code, original.id)).status()).toBe(200);
    const replacement = await api.admin.loadNew(code);
    trackPallet(replacement.pallet_number);

    await confirm.getByRole('button', { name: 'Confirm unload' }).click();
    await expect(page.getByTestId('unload-error')).toContainText(`now holds a different pallet (${replacement.pallet_number})`);
    expect((await api.technician.cell(code)).pallet?.pallet_number).toBe(replacement.pallet_number);
  });
});
