export type Role = 'admin' | 'auditor' | 'technician';

export const API_URL = (
  process.env.API_BASE_URL || process.env.VITE_API_BASE_URL || process.env.REACT_APP_API_BASE_URL || 'http://127.0.0.1:8000'
).replace(/\/+$/, '');

/** Demo credentials come only from the environment (never committed). */
export function credentials(role: Role) {
  const prefix = `EVAL_${role.toUpperCase()}`;
  const username = process.env[`${prefix}_USERNAME`];
  const password = process.env[`${prefix}_PASSWORD`];
  if (!username || !password) {
    throw new Error(`${prefix}_USERNAME and ${prefix}_PASSWORD must be set (see README.md, Testing).`);
  }
  return { username, password };
}

let counter = 0;
/** Unique, valid identifiers so repeated runs never collide with earlier data. */
export function uniqueId(prefix = 'E2E') {
  counter += 1;
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${counter}`;
}
