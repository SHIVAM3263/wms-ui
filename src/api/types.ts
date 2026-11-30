export type Role = 'admin' | 'auditor' | 'technician';

export interface User {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  role: Role;
  is_active: boolean;
  last_login: string | null;
  date_joined: string;
}

export interface Pallet {
  id: number;
  pallet_number: string;
  barcode: string;
  product_name: string;
  quantity: number;
  location: string;
  status: 'in_stock' | 'unloaded';
  loaded_at: string;
  loaded_by: string | null;
  unloaded_at: string | null;
  unloaded_by: string | null;
}

export interface LocationState {
  code: string;
  column: string;
  row: number;
  kind: 'transfer' | 'storage';
  pallet: Pallet | null;
}

export interface Summary {
  total: number;
  occupied: number;
  free: number;
}

export interface WarehouseState {
  locations: LocationState[];
  summary: Summary;
  last_movement_id: number | null;
  last_movement_at: string | null;
  server_time: string;
}

export interface LoadInput {
  pallet_number: string;
  barcode: string;
  product_name: string;
  quantity: number;
  location: string;
}

export interface OperationResult {
  pallet: Pallet;
  summary: Summary;
  message: string;
}

export interface Shuttle {
  identifier: string;
  status: string;
  status_label: string;
  battery_percent: number;
  can_operate: boolean;
  last_operation_at: string | null;
  updated_at: string;
  operations_today: number;
}

export interface Movement {
  id: number;
  kind: 'load' | 'unload';
  pallet: number;
  pallet_number: string;
  product_name: string;
  location: string;
  shuttle: string | null;
  performed_by: string;
  occupied_after: number;
  created_at: string;
}

export interface HistoryPoint {
  date: string;
  occupied: number | null;
  free: number | null;
  total: number;
  source: 'live' | 'recorded' | 'sample' | 'carried_forward' | 'no_data';
}

export interface Dashboard {
  generated_at: string;
  summary: Summary & { occupancy_percent: number };
  stock: { total_quantity: number; distinct_products: number; oldest_loaded_at: string | null };
  today: { loads: number; unloads: number };
  per_column: { column: string; capacity: number; occupied: number }[];
  top_products: { product_name: string; pallets: number; quantity: number }[];
  history: HistoryPoint[];
  history_definition: string;
}
