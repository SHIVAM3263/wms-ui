import { test, expect } from './support/fixtures';
import type { Role } from './support/env';

for (const role of ['admin', 'auditor', 'technician'] as Role[]) {
  test(`${role} can view the shuttle identifier, status and battery stored in the database`, async ({ page, signIn, api }) => {
    const shuttle = await (await api[role].ctx.get('/api/shuttle/')).json();
    await signIn(role);
    await page.getByRole('link', { name: 'Shuttle' }).click();
    await expect(page.getByTestId('shuttle-identifier')).toHaveText(shuttle.identifier);
    await expect(page.getByTestId('shuttle-status')).toHaveText(shuttle.status_label);
    await expect(page.getByTestId('shuttle-battery')).toHaveText(`${shuttle.battery_percent}%`);
    await expect(page.getByRole('progressbar', { name: 'Battery level' })).toHaveAttribute('aria-valuenow', String(shuttle.battery_percent));
  });
}
