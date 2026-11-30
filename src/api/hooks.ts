import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { POLL_INTERVAL_MS } from '../config';
import { api } from './client';
import type {
  Dashboard,
  LoadInput,
  Movement,
  OperationResult,
  Pallet,
  Role,
  Shuttle,
  User,
  WarehouseState,
} from './types';

// Polling pauses while the tab is hidden (refetchIntervalInBackground: false)
// and resumes immediately on focus, satisfying "within 5 s while active".
const live = { refetchInterval: POLL_INTERVAL_MS, refetchIntervalInBackground: false } as const;

export const useWarehouse = () =>
  useQuery({ queryKey: ['warehouse'], queryFn: () => api<WarehouseState>('/api/warehouse/'), ...live });

export const useShuttle = () =>
  useQuery({ queryKey: ['shuttle'], queryFn: () => api<Shuttle>('/api/shuttle/'), ...live });

export const useDashboard = () =>
  useQuery({ queryKey: ['dashboard'], queryFn: () => api<Dashboard>('/api/dashboard/'), refetchInterval: 5000 });

export const useMovements = (limit = 25) =>
  useQuery({
    queryKey: ['movements', limit],
    queryFn: () => api<Movement[]>(`/api/movements/?limit=${limit}`),
    refetchInterval: 5000,
  });

export const useStock = (q: string) =>
  useQuery({
    queryKey: ['pallets', q],
    queryFn: () => api<Pallet[]>(`/api/pallets/?status=in_stock&limit=500&q=${encodeURIComponent(q)}`),
    refetchInterval: 5000,
  });

function useInvalidateStock() {
  const qc = useQueryClient();
  return () =>
    Promise.all(['warehouse', 'shuttle', 'dashboard', 'movements', 'pallets'].map((k) => qc.invalidateQueries({ queryKey: [k] })));
}

export function useLoad() {
  const invalidate = useInvalidateStock();
  return useMutation({
    mutationFn: (input: LoadInput) => api<OperationResult>('/api/operations/load/', { method: 'POST', body: input }),
    onSettled: invalidate, // refresh on failure too: a 409 means our view was stale
  });
}

export function useUnload() {
  const invalidate = useInvalidateStock();
  return useMutation({
    mutationFn: (input: { location: string; pallet_id: number }) =>
      api<OperationResult>('/api/operations/unload/', { method: 'POST', body: input }),
    onSettled: invalidate,
  });
}

export const useUsers = () => useQuery({ queryKey: ['users'], queryFn: () => api<User[]>('/api/users/') });

function useUserMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSettled: () => qc.invalidateQueries({ queryKey: ['users'] }) });
}

export const useCreateUser = () =>
  useUserMutation((body: { username: string; password: string; role: Role; first_name?: string; last_name?: string }) =>
    api<User>('/api/users/', { method: 'POST', body }),
  );

export const useUpdateUser = () =>
  useUserMutation(({ id, ...body }: { id: number; role?: Role; is_active?: boolean }) =>
    api<User>(`/api/users/${id}/`, { method: 'PATCH', body }),
  );

export const useSetPassword = () =>
  useUserMutation(({ id, password }: { id: number; password: string }) =>
    api<void>(`/api/users/${id}/set-password/`, { method: 'POST', body: { password } }),
  );
