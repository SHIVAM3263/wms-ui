import { test as base, expect, type Page } from '@playwright/test';
import { ApiSession, cleanupPallets } from './api';
import type { Role } from './env';

type Sessions = Record<Role, ApiSession>;

interface Fixtures {
  /** Opens the app already signed in as `role` (token injected; the sign-in form itself is covered in auth.spec). */
  signIn: (role: Role, page?: Page) => Promise<Page>;
  /** Register pallet numbers created by the test; they are unloaded afterwards. */
  trackPallet: (palletNumber: string) => void;
}

export const test = base.extend<Fixtures, { api: Sessions }>({
  // One API login per role per worker keeps the suite well under the login throttle.
  api: [
    async ({}, use) => {
      const sessions = {
        admin: await ApiSession.asRole('admin'),
        auditor: await ApiSession.asRole('auditor'),
        technician: await ApiSession.asRole('technician'),
      };
      await use(sessions);
      await Promise.all(Object.values(sessions).map((s) => s.dispose()));
    },
    { scope: 'worker' },
  ],

  signIn: async ({ page, api }, use) => {
    await use(async (role, target = page) => {
      await target.addInitScript((token) => localStorage.setItem('wms.token', token), api[role].token);
      await target.goto('/');
      await expect(target.getByTestId('current-user')).toContainText(api[role].username);
      return target;
    });
  },

  trackPallet: async ({ api }, use) => {
    const created: string[] = [];
    await use((n) => created.push(n.toUpperCase()));
    await cleanupPallets(api.technician, created);
  },
});

export { expect };
