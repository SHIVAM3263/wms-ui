import { test, expect } from './support/fixtures';

test.describe('Role restrictions (UI and API)', () => {
  test('auditor gets a read-only map, and the API refuses stock operations from an auditor', async ({ page, signIn, api, trackPallet }) => {
    const [occupiedCode, freeCode] = await api.technician.freeLocations();
    const pallet = await api.technician.loadNew(occupiedCode);
    trackPallet(pallet.pallet_number);

    await signIn('auditor');
    await expect(page.getByRole('button', { name: 'Load', exact: true })).toHaveCount(0);
    await page.getByTestId(`cell-${occupiedCode}`).click();
    await expect(page.getByTestId('pallet-details')).toContainText(pallet.pallet_number);
    await expect(page.getByRole('button', { name: 'Unload to A1' })).toHaveCount(0);
    await page.getByTestId(`cell-${freeCode}`).click();
    await expect(page.getByTestId('location-panel')).toContainText('Read-only access');

    // Bypassing the UI does not help: the backend enforces the role.
    const load = await api.auditor.load({ pallet_number: 'NOPE-1', barcode: 'NOPE-0001', product_name: 'x', quantity: 1, location: freeCode });
    expect(load.status()).toBe(403);
    const unload = await api.auditor.unload(occupiedCode, pallet.id);
    expect(unload.status()).toBe(403);
    expect((await api.technician.cell(occupiedCode)).pallet?.id).toBe(pallet.id);
    expect((await api.technician.cell(freeCode)).pallet).toBeNull();
  });

  test('technician cannot open the dashboard or user administration', async ({ page, signIn, api }) => {
    await signIn('technician');
    await page.goto('/dashboard');
    await expect(page.getByTestId('forbidden')).toBeVisible();
    await page.goto('/users');
    await expect(page.getByTestId('forbidden')).toBeVisible();
    expect((await api.technician.ctx.get('/api/dashboard/')).status()).toBe(403);
    expect((await api.technician.ctx.get('/api/users/')).status()).toBe(403);
    expect((await api.technician.ctx.post('/api/users/', { data: { username: 'x', password: 'y', role: 'admin' } })).status()).toBe(403);
  });

  test('auditor cannot open user administration', async ({ page, signIn, api }) => {
    await signIn('auditor');
    await page.goto('/users');
    await expect(page.getByTestId('forbidden')).toBeVisible();
    expect((await api.auditor.ctx.get('/api/users/')).status()).toBe(403);
  });

  test('requests without a valid token are rejected', async ({ playwright }) => {
    const { API_URL } = await import('./support/env');
    const anon = await playwright.request.newContext({ baseURL: API_URL });
    expect((await anon.get('/api/warehouse/')).status()).toBe(401);
    expect((await anon.post('/api/operations/load/', { data: {} })).status()).toBe(401);
    expect((await anon.get('/api/warehouse/', { headers: { Authorization: 'Token forged' } })).status()).toBe(401);
    expect((await anon.get('/health/')).ok()).toBeTruthy();
    await anon.dispose();
  });
});
