import { test, expect } from './support/fixtures';
import { ApiSession } from './support/api';
import { API_URL } from './support/env';
import type { Page } from '@playwright/test';

const pw = () => `Pw-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const uname = () => `e2e_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

async function uiLogin(page: Page, username: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

test.describe('User administration (admin)', () => {
  test('admin creates a technician who can then sign in and load', async ({ page, signIn, browser }) => {
    const username = uname();
    const password = pw();
    await signIn('admin');
    await page.getByRole('link', { name: 'Users' }).click();
    await page.getByRole('button', { name: 'Create user' }).click();
    const dialog = page.getByRole('dialog', { name: 'Create user' });
    await dialog.getByLabel('Username').fill(username);
    await dialog.getByLabel('Initial password').fill('short');
    await dialog.getByRole('button', { name: 'Create' }).click();
    await expect(dialog).toContainText('At least 12 characters.');
    await dialog.getByLabel('Initial password').fill(password);
    await dialog.getByRole('button', { name: 'Create' }).click();
    await expect(page.getByTestId('users-toast')).toContainText(`User ${username} created as Technician`);
    await expect(page.getByTestId(`user-row-${username}`)).toContainText('Active');

    const other = await browser.newContext();
    const techPage = await other.newPage();
    await uiLogin(techPage, username, password);
    await expect(techPage.getByTestId('current-user')).toContainText(`${username} · Technician`);
    await expect(techPage.getByRole('button', { name: 'Load', exact: true })).toBeVisible();
    await other.close();
  });

  test('changing a role takes effect immediately on the API', async ({ page, signIn, api }) => {
    const username = uname();
    const password = pw();
    expect((await api.admin.ctx.post('/api/users/', { data: { username, password, role: 'auditor' } })).status()).toBe(201);

    await signIn('admin');
    await page.goto('/users');
    await page.getByRole('combobox', { name: `Role for ${username}` }).click();
    await page.getByRole('option', { name: 'Technician' }).click();
    await expect(page.getByTestId('users-toast')).toContainText(`${username} is now Technician`);

    const session = await ApiSession.login(username, password);
    const [free] = await api.technician.freeLocations();
    const res = await session.load({ pallet_number: `R-${Date.now().toString(36)}`, barcode: `RB-${Date.now().toString(36)}`, product_name: 'Role', quantity: 1, location: free });
    expect(res.status()).toBe(201);
    await session.unload(free, (await res.json()).pallet.id);
    await session.dispose();
  });

  test('reset password and remove access: old credentials and existing sessions stop working', async ({ page, signIn, api, playwright }) => {
    const username = uname();
    const oldPassword = pw();
    const newPassword = pw();
    expect((await api.admin.ctx.post('/api/users/', { data: { username, password: oldPassword, role: 'technician' } })).status()).toBe(201);
    const userSession = await ApiSession.login(username, oldPassword);
    const anon = await playwright.request.newContext({ baseURL: API_URL });
    const login = (password: string) => anon.post('/api/auth/login/', { data: { username, password } });

    await signIn('admin');
    await page.goto('/users');
    const row = page.getByTestId(`user-row-${username}`);
    await row.getByRole('button', { name: 'Reset password' }).click();
    const dialog = page.getByRole('dialog', { name: /Reset password/ });
    await dialog.getByLabel('New password').fill(newPassword);
    await dialog.getByRole('button', { name: 'Set password' }).click();
    await expect(page.getByTestId('users-toast')).toContainText(`Password for ${username} reset`);

    expect((await login(oldPassword)).status()).toBe(401);
    expect((await userSession.ctx.get('/api/auth/me/')).status()).toBe(401); // signed out everywhere
    const fresh = await ApiSession.login(username, newPassword);

    await row.getByRole('button', { name: 'Remove access' }).click();
    await page.getByRole('dialog', { name: 'Remove access?' }).getByRole('button', { name: 'Remove access' }).click();
    await expect(row).toContainText('Access removed');
    expect((await fresh.ctx.get('/api/warehouse/')).status()).toBe(401);
    expect((await login(newPassword)).status()).toBe(401);

    await page.context().clearCookies();
    const other = await page.context().browser()!.newContext();
    const p2 = await other.newPage();
    await uiLogin(p2, username, newPassword);
    await expect(p2.getByRole('alert')).toContainText('Invalid username or password');
    await other.close();
    await Promise.all([userSession.dispose(), fresh.dispose(), anon.dispose()]);
  });

  test('admin accounts are protected from modification', async ({ page, signIn, api }) => {
    await signIn('admin');
    await page.goto('/users');
    const me = await (await api.admin.ctx.get('/api/auth/me/')).json();
    await expect(page.getByTestId(`user-row-${me.username}`)).toContainText('Protected');
    expect((await api.admin.ctx.patch(`/api/users/${me.id}/`, { data: { is_active: false } })).status()).toBe(403);
  });
});
