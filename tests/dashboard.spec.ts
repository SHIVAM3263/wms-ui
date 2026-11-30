import { test, expect } from './support/fixtures';

test.describe('Auditor dashboard', () => {
  test('shows current counts, a 7-day occupancy history and stock tables consistent with the API', async ({ page, signIn, api }) => {
    await signIn('auditor');
    await page.getByRole('link', { name: 'Dashboard' }).click();
    const { summary } = await api.auditor.warehouse();
    const dash = await (await api.auditor.ctx.get('/api/dashboard/')).json();

    await expect(page.getByTestId('stat-occupied')).toHaveText(String(summary.occupied));
    await expect(page.getByTestId('stat-free')).toHaveText(String(summary.free));

    // Chart is rendered with a bar per day for both series.
    const chart = page.getByTestId('occupancy-chart');
    await expect(chart.locator('.recharts-bar-rectangle')).toHaveCount(14);
    await expect(page.getByTestId('history-definition')).toContainText('end of that UTC day');

    // The data table under the chart matches the API, one row per day, today live.
    expect(dash.history).toHaveLength(7);
    for (const day of dash.history) {
      const row = page.getByTestId(`history-row-${day.date}`);
      await expect(row).toContainText(String(day.occupied));
      expect(day.occupied + day.free).toBe(24);
    }
    expect(dash.history.at(-1)).toMatchObject({ source: 'live', occupied: summary.occupied });
    await expect(page.getByTestId(`history-row-${dash.history.at(-1).date}`)).toContainText('Live (now)');

    // Every in-stock pallet is listed for inspection.
    await expect(page.getByTestId('stock-table').locator('tbody tr')).toHaveCount(summary.occupied);
  });

  test('counts, today’s activity and the movement log update after an operation', async ({ page, signIn, api, trackPallet }) => {
    await signIn('admin');
    await page.goto('/dashboard');
    const before = await (await api.admin.ctx.get('/api/dashboard/')).json();
    await expect(page.getByTestId('stat-occupied')).toHaveText(String(before.summary.occupied));

    const [code] = await api.technician.freeLocations();
    const pallet = await api.technician.loadNew(code);
    trackPallet(pallet.pallet_number);

    await expect(page.getByTestId('stat-occupied')).toHaveText(String(before.summary.occupied + 1), { timeout: 7_000 });
    await expect(page.getByTestId('stat-today')).toHaveText(`${before.today.loads + 1} / ${before.today.unloads}`);
    await expect(page.getByTestId('movements-table')).toContainText(pallet.pallet_number);
    await page.getByLabel('Search pallets').fill(pallet.pallet_number);
    await expect(page.getByTestId('stock-table').locator('tbody tr')).toHaveCount(1);
    await expect(page.getByTestId('stock-table')).toContainText(code);
  });
});
