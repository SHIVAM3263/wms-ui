import { test, expect } from './support/fixtures';
import { request } from '@playwright/test';
import { API_URL, credentials, type Role } from './support/env';

test.describe('Authentication', () => {
  test('an unauthenticated visitor is sent to the sign-in page', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  });

  test('a wrong password is rejected with a visible error', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Username').fill(credentials('technician').username);
    await page.getByLabel('Password').fill('definitely-not-the-password');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('alert')).toContainText('Invalid username or password');
    await expect(page).toHaveURL(/\/login$/);
  });

  const expectedNav: Record<Role, { visible: string[]; hidden: string[] }> = {
    admin: { visible: ['Warehouse map', 'Shuttle', 'Dashboard', 'Users'], hidden: [] },
    auditor: { visible: ['Warehouse map', 'Shuttle', 'Dashboard'], hidden: ['Users'] },
    technician: { visible: ['Warehouse map', 'Shuttle'], hidden: ['Dashboard', 'Users'] },
  };

  for (const role of ['admin', 'auditor', 'technician'] as Role[]) {
    test(`${role} signs in through the form, sees their navigation, and signing out ends the session`, async ({ page }) => {
      const { username, password } = credentials(role);
      await page.goto('/login');
      await page.getByLabel('Username').fill(username);
      await page.getByLabel('Password').fill(password);
      await page.getByRole('button', { name: 'Sign in' }).click();

      await expect(page.getByTestId('current-user')).toContainText(username);
      await expect(page.getByRole('heading', { name: 'Warehouse map' })).toBeVisible();
      const nav = page.getByRole('navigation', { name: 'Main navigation' });
      for (const name of expectedNav[role].visible) await expect(nav.getByRole('link', { name })).toBeVisible();
      for (const name of expectedNav[role].hidden) await expect(nav.getByRole('link', { name })).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Load', exact: true })).toHaveCount(role === 'auditor' ? 0 : 1);

      const token = await page.evaluate(() => localStorage.getItem('wms.token'));
      await page.getByRole('button', { name: 'Sign out' }).click();
      await expect(page).toHaveURL(/\/login$/);
      // The token was revoked server-side, not just forgotten by the browser.
      expect(token).toBeTruthy();
      const probe = await request.newContext({ baseURL: API_URL });
      const res = await probe.get('/api/auth/me/', { headers: { Authorization: `Token ${token}` } });
      expect(res.status()).toBe(401);
      await probe.dispose();
    });
  }
});
