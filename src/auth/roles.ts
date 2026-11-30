import type { Role } from '../api/types';

// Mirrors accounts/permissions.py in the API. The API is authoritative; these
// only decide what the UI offers.
export const canOperateStock = (role?: Role) => role === 'technician' || role === 'admin';
export const canViewDashboard = (role?: Role) => role === 'auditor' || role === 'admin';
export const canManageUsers = (role?: Role) => role === 'admin';

export const roleLabel: Record<Role, string> = {
  admin: 'Admin',
  auditor: 'Auditor',
  technician: 'Technician',
};
