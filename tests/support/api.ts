import { expect, request, type APIRequestContext } from '@playwright/test';
import { API_URL, credentials, uniqueId, type Role } from './env';

export interface Pallet {
  id: number;
  pallet_number: string;
  barcode: string;
  product_name: string;
  quantity: number;
  location: string;
  status: string;
}
export interface Cell {
  code: string;
  kind: 'transfer' | 'storage';
  pallet: Pallet | null;
}
export interface WarehouseState {
  locations: Cell[];
  summary: { total: number; occupied: number; free: number };
}

/** A direct API session: used to arrange data, act as "another session", and assert server state. */
export class ApiSession {
  constructor(
    public ctx: APIRequestContext,
    public token: string,
    public username: string,
  ) {}

  static async login(username: string, password: string): Promise<ApiSession> {
    const ctx = await request.newContext({ baseURL: API_URL });
    const res = await ctx.post('/api/auth/login/', { data: { username, password } });
    expect(res.status(), `API login for ${username}`).toBe(200);
    const body = await res.json();
    const authed = await request.newContext({
      baseURL: API_URL,
      extraHTTPHeaders: { Authorization: `Token ${body.token}` },
    });
    await ctx.dispose();
    return new ApiSession(authed, body.token, username);
  }

  static asRole(role: Role) {
    const { username, password } = credentials(role);
    return ApiSession.login(username, password);
  }

  async warehouse(): Promise<WarehouseState> {
    const res = await this.ctx.get('/api/warehouse/');
    expect(res.ok()).toBeTruthy();
    return res.json();
  }

  async freeLocations(): Promise<string[]> {
    const w = await this.warehouse();
    return w.locations.filter((l) => l.kind === 'storage' && !l.pallet).map((l) => l.code);
  }

  async cell(code: string): Promise<Cell> {
    return (await this.warehouse()).locations.find((l) => l.code === code)!;
  }

  load(body: Record<string, unknown>) {
    return this.ctx.post('/api/operations/load/', { data: body });
  }

  async loadNew(location: string, overrides: Partial<Pallet> = {}): Promise<Pallet> {
    const id = uniqueId();
    const res = await this.load({
      pallet_number: id,
      barcode: `BC-${id}`,
      product_name: 'E2E test goods',
      quantity: 5,
      location,
      ...overrides,
    });
    expect(res.status(), await res.text()).toBe(201);
    return (await res.json()).pallet;
  }

  unload(location: string, pallet_id?: number) {
    return this.ctx.post('/api/operations/unload/', { data: { location, pallet_id } });
  }

  async dispose() {
    await this.ctx.dispose();
  }
}

/** Unload any pallets a test created that are still in stock (keeps runs repeatable). */
export async function cleanupPallets(session: ApiSession, palletNumbers: string[]) {
  if (!palletNumbers.length) return;
  const w = await session.warehouse();
  for (const cell of w.locations) {
    if (cell.pallet && palletNumbers.includes(cell.pallet.pallet_number)) {
      await session.unload(cell.code, cell.pallet.id);
    }
  }
}
