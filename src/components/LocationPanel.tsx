import { Alert, Box, Button, Chip, Divider, Paper, Stack, Typography } from '@mui/material';
import UploadIcon from '@mui/icons-material/Upload';
import AddBoxIcon from '@mui/icons-material/AddBox';
import type { LocationState } from '../api/types';
import { formatAge, formatDateTime } from '../format';

interface Props {
  location: LocationState | null;
  canOperate: boolean;
  onUnload: () => void;
  onLoadHere: () => void;
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, py: 0.75 }}>
      <Typography color="text.secondary" variant="body2">
        {label}
      </Typography>
      <Typography variant="body2" sx={{ fontWeight: 600, textAlign: 'right', wordBreak: 'break-word' }}>
        {value}
      </Typography>
    </Box>
  );
}

export default function LocationPanel({ location, canOperate, onUnload, onLoadHere }: Props) {
  if (!location) {
    return (
      <Paper sx={{ p: 2.5 }} data-testid="location-panel">
        <Typography variant="h2" gutterBottom>
          Location details
        </Typography>
        <Typography color="text.secondary">Select a location on the map to see its details.</Typography>
      </Paper>
    );
  }

  if (location.kind === 'transfer') {
    return (
      <Paper sx={{ p: 2.5 }} data-testid="location-panel">
        <Typography variant="h2" gutterBottom>
          A1 · Transfer point
        </Typography>
        <Typography color="text.secondary">
          Pallets enter and leave the warehouse here. A1 is transient: a loaded pallet is transferred straight to its
          storage location, and an unloaded pallet arriving at A1 leaves warehouse stock.
        </Typography>
      </Paper>
    );
  }

  const p = location.pallet;
  return (
    <Paper sx={{ p: 2.5 }} data-testid="location-panel" aria-live="polite">
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1 }}>
        <Typography variant="h2">Location {location.code}</Typography>
        <Chip
          size="small"
          label={p ? 'Occupied' : 'Free'}
          color={p ? 'error' : 'success'}
          data-testid="location-status"
        />
      </Stack>
      {p ? (
        <>
          <Box data-testid="pallet-details">
            <Row label="Pallet number" value={p.pallet_number} />
            <Divider />
            <Row label="Barcode" value={<span style={{ fontFamily: 'monospace' }}>{p.barcode}</span>} />
            <Divider />
            <Row label="Product" value={p.product_name} />
            <Divider />
            <Row label="Quantity" value={p.quantity.toLocaleString()} />
            <Divider />
            <Row label="Loaded" value={formatDateTime(p.loaded_at)} />
            <Divider />
            <Row label="In storage for" value={formatAge(p.loaded_at)} />
            <Divider />
            <Row label="Loaded by" value={p.loaded_by ?? '—'} />
          </Box>
          {canOperate && (
            <Button
              variant="contained"
              color="error"
              startIcon={<UploadIcon />}
              fullWidth
              sx={{ mt: 2 }}
              onClick={onUnload}
            >
              Unload to A1
            </Button>
          )}
        </>
      ) : (
        <>
          <Typography color="text.secondary">This storage location is empty and available.</Typography>
          {canOperate ? (
            <Button variant="contained" startIcon={<AddBoxIcon />} fullWidth sx={{ mt: 2 }} onClick={onLoadHere}>
              Load a pallet into {location.code}
            </Button>
          ) : (
            <Alert severity="info" sx={{ mt: 2 }}>
              Read-only access: loading is performed by technicians.
            </Alert>
          )}
        </>
      )}
    </Paper>
  );
}
