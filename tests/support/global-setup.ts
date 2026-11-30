import { request } from '@playwright/test';
import { API_URL, credentials, type Role } from './env';

/** Fail fast with a clear message when the environment is not ready. */
export default async function globalSetup() {
  const ctx = await request.newContext({ baseURL: API_URL });
  const health = await ctx.get('/health/').catch(() => null);
  if (!health?.ok()) throw new Error(`API not reachable at ${API_URL}/health/. Start it before running tests.`);
  for (const role of ['admin', 'auditor', 'technician'] as Role[]) {
    const res = await ctx.post('/api/auth/login/', { data: credentials(role) });
    if (res.status() !== 200) {
      throw new Error(`Cannot sign in as the ${role} demo user (HTTP ${res.status()}). Did you run "python manage.py seed_demo" with the same EVAL_* variables?`);
    }
    if (role === 'technician') {
      const { token } = await res.json();
      const w = await ctx.get('/api/warehouse/', { headers: { Authorization: `Token ${token}` } });
      const { summary } = await w.json();
      if (summary.free < 3) throw new Error(`Tests need at least 3 free storage locations; only ${summary.free} free.`);
    }
  }
  await ctx.dispose();
}
