import { useState } from 'react';
import {
  Alert,
  Box,
  Chip,
  CircularProgress,
  InputAdornment,
  LinearProgress,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import { useDashboard, useMovements, useStock } from '../api/hooks';
import { formatAge, formatDateTime } from '../format';
import OccupancyChart, { dayLabel, sourceLabel } from '../components/OccupancyChart';

function Stat({ label, value, hint, testId }: { label: string; value: React.ReactNode; hint?: string; testId?: string }) {
  return (
    <Paper sx={{ p: 2 }}>
      <Typography variant="body2" color="text.secondary">{label}</Typography>
      <Typography sx={{ fontSize: '1.8rem', fontWeight: 750, lineHeight: 1.2 }} data-testid={testId}>{value}</Typography>
      {hint && <Typography variant="caption" color="text.secondary">{hint}</Typography>}
    </Paper>
  );
}

function Section({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <Paper sx={{ p: { xs: 1.5, sm: 2.5 } }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={1} sx={{ mb: 1.5 }}>
        <Typography variant="h2">{title}</Typography>
        {action}
      </Stack>
      {children}
    </Paper>
  );
}

export default function DashboardPage() {
  const dash = useDashboard();
  const moves = useMovements(20);
  const [q, setQ] = useState('');
  const stock = useStock(q.trim());

  if (dash.isPending) return <CircularProgress aria-label="Loading dashboard" />;
  if (!dash.data) return <Alert severity="error">Could not load the dashboard: {dash.error?.message}</Alert>;
  const d = dash.data;

  return (
    <Stack spacing={2}>
      <Box>
        <Typography variant="h1">Auditor dashboard</Typography>
        <Typography color="text.secondary" variant="body2">Read-only inspection view · refreshes every 5 s</Typography>
      </Box>

      <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' } }}>
        <Stat label="Occupied storage" value={d.summary.occupied} hint={`of ${d.summary.total} locations`} testId="stat-occupied" />
        <Stat label="Free storage" value={d.summary.free} hint={`${d.summary.occupancy_percent}% occupied`} testId="stat-free" />
        <Stat label="Units in stock" value={d.stock.total_quantity.toLocaleString()} hint={`${d.stock.distinct_products} products`} />
        <Stat label="Today" value={`${d.today.loads} / ${d.today.unloads}`} hint="loads / unloads" testId="stat-today" />
      </Box>

      <Section title="Occupancy, last 7 days">
        <OccupancyChart history={d.history} />
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }} data-testid="history-definition">
          {d.history_definition}
        </Typography>
        <TableContainer sx={{ mt: 1.5 }}>
          <Table size="small" aria-label="Occupancy history data">
            <TableHead>
              <TableRow>
                <TableCell>Day (UTC)</TableCell>
                <TableCell align="right">Occupied</TableCell>
                <TableCell align="right">Free</TableCell>
                <TableCell>Source</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {d.history.map((h, i) => (
                <TableRow key={h.date} data-testid={`history-row-${h.date}`}>
                  <TableCell>{dayLabel(h.date, i === d.history.length - 1)} <Typography component="span" variant="caption" color="text.secondary">{h.date}</Typography></TableCell>
                  <TableCell align="right">{h.occupied ?? '—'}</TableCell>
                  <TableCell align="right">{h.free ?? '—'}</TableCell>
                  <TableCell><Chip size="small" variant="outlined" label={sourceLabel[h.source]} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Section>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
        <Section title="Occupancy by column">
          <Stack spacing={1.25}>
            {d.per_column.map((c) => (
              <Box key={c.column}>
                <Stack direction="row" justifyContent="space-between">
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>Column {c.column}</Typography>
                  <Typography variant="body2">{c.occupied} / {c.capacity} occupied</Typography>
                </Stack>
                <LinearProgress variant="determinate" value={(100 * c.occupied) / c.capacity} color="error" sx={{ height: 8, borderRadius: 4, bgcolor: '#dcf5e3' }} aria-label={`Column ${c.column} occupancy`} />
              </Box>
            ))}
          </Stack>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
            Column A has 4 storage locations because A1 is the transfer point.
          </Typography>
        </Section>
        <Section title="Products in stock">
          {d.top_products.length === 0 ? (
            <Typography color="text.secondary">No stock.</Typography>
          ) : (
            <Table size="small">
              <TableHead><TableRow><TableCell>Product</TableCell><TableCell align="right">Pallets</TableCell><TableCell align="right">Units</TableCell></TableRow></TableHead>
              <TableBody>
                {d.top_products.map((p) => (
                  <TableRow key={p.product_name}><TableCell>{p.product_name}</TableCell><TableCell align="right">{p.pallets}</TableCell><TableCell align="right">{p.quantity.toLocaleString()}</TableCell></TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
            Oldest pallet in stock: {formatDateTime(d.stock.oldest_loaded_at)} ({formatAge(d.stock.oldest_loaded_at)})
          </Typography>
        </Section>
      </Box>

      <Section
        title="Pallets in stock"
        action={
          <TextField size="small" placeholder="Search pallet, barcode, product, location" value={q} onChange={(e) => setQ(e.target.value)}
            slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> }, htmlInput: { 'aria-label': 'Search pallets' } }}
            sx={{ minWidth: { sm: 320 } }} />
        }
      >
        <TableContainer sx={{ maxHeight: 420 }}>
          <Table size="small" stickyHeader data-testid="stock-table">
            <TableHead>
              <TableRow>
                <TableCell>Location</TableCell><TableCell>Pallet</TableCell><TableCell>Barcode</TableCell><TableCell>Product</TableCell>
                <TableCell align="right">Qty</TableCell><TableCell>Loaded</TableCell><TableCell>Age</TableCell><TableCell>By</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {(stock.data ?? []).map((p) => (
                <TableRow key={p.id}>
                  <TableCell sx={{ fontWeight: 700 }}>{p.location}</TableCell><TableCell>{p.pallet_number}</TableCell>
                  <TableCell sx={{ fontFamily: 'monospace' }}>{p.barcode}</TableCell><TableCell>{p.product_name}</TableCell>
                  <TableCell align="right">{p.quantity}</TableCell><TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDateTime(p.loaded_at)}</TableCell>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatAge(p.loaded_at)}</TableCell><TableCell>{p.loaded_by ?? '—'}</TableCell>
                </TableRow>
              ))}
              {stock.data?.length === 0 && (
                <TableRow><TableCell colSpan={8}><Typography color="text.secondary">No matching pallets.</Typography></TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Section>

      <Section title="Recent movements">
        <TableContainer>
          <Table size="small" data-testid="movements-table">
            <TableHead>
              <TableRow><TableCell>Time</TableCell><TableCell>Operation</TableCell><TableCell>Pallet</TableCell><TableCell>Location</TableCell><TableCell>By</TableCell><TableCell align="right">Occupied after</TableCell></TableRow>
            </TableHead>
            <TableBody>
              {(moves.data ?? []).map((m) => (
                <TableRow key={m.id}>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDateTime(m.created_at)}</TableCell>
                  <TableCell><Chip size="small" label={m.kind === 'load' ? 'Load A1 → ' + m.location : 'Unload ' + m.location + ' → A1'} color={m.kind === 'load' ? 'primary' : 'default'} variant="outlined" /></TableCell>
                  <TableCell>{m.pallet_number}</TableCell><TableCell>{m.location}</TableCell><TableCell>{m.performed_by}</TableCell>
                  <TableCell align="right">{m.occupied_after}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Section>
    </Stack>
  );
}
