import { API_BASE_URL } from '../config';

const TOKEN_KEY = 'wms.token';

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code: string = 'error',
    public fieldErrors: Record<string, string[]> = {},
  ) {
    super(message);
  }
}

let unauthorizedHandler: (() => void) | null = null;

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

/** Called when the API rejects the session (expired, revoked, user deactivated). */
export function onUnauthorized(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

function normaliseFieldErrors(raw: unknown): Record<string, string[]> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, string[]> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    out[key] = Array.isArray(value) ? value.map(String) : [String(value)];
  }
  return out;
}

export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  const token = tokenStore.get();
  if (token) headers.Authorization = `Token ${token}`;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0, 'network');
  }

  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && token && path !== '/api/auth/login/') {
      tokenStore.clear();
      unauthorizedHandler?.();
    }
    const message =
      (data && typeof data.detail === 'string' && data.detail) || `Request failed (HTTP ${response.status}).`;
    throw new ApiError(message, response.status, data?.code, normaliseFieldErrors(data?.errors));
  }
  return data as T;
}
