import { useEffect, useState, type FormEvent } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { ApiError } from '../api/client';
import { useLoad } from '../api/hooks';
import type { LoadInput, OperationResult } from '../api/types';

// Mirrors warehouse/serializers.py (the API re-validates everything).
const PALLET_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/;
const BARCODE_RE = /^[A-Za-z0-9-]{4,64}$/;
export const MAX_QUANTITY = 100_000;

type Fields = { pallet_number: string; barcode: string; product_name: string; quantity: string; location: string };
type Errors = Partial<Record<keyof Fields, string>>;

export function validateLoad(f: Fields, freeLocations: string[]): Errors {
  const e: Errors = {};
  if (!f.pallet_number.trim()) e.pallet_number = 'Pallet number is required.';
  else if (!PALLET_RE.test(f.pallet_number.trim()))
    e.pallet_number = "Use 1-32 letters, digits, '-' or '_' (starting with a letter or digit).";
  if (!f.barcode.trim()) e.barcode = 'Barcode is required.';
  else if (!BARCODE_RE.test(f.barcode.trim())) e.barcode = "Use 4-64 letters, digits or '-', without spaces.";
  const name = f.product_name.trim();
  if (!name) e.product_name = 'Product name is required.';
  else if (name.length > 120) e.product_name = 'At most 120 characters.';
  const qty = f.quantity.trim();
  if (!qty) e.quantity = 'Quantity is required.';
  else if (!/^\d+$/.test(qty) || Number(qty) < 1 || Number(qty) > MAX_QUANTITY)
    e.quantity = `Enter a whole number from 1 to ${MAX_QUANTITY.toLocaleString()}.`;
  if (!f.location) e.location = 'Choose a destination.';
  else if (!freeLocations.includes(f.location)) e.location = `${f.location} is no longer free. Choose another location.`;
  return e;
}

const empty: Fields = { pallet_number: '', barcode: '', product_name: '', quantity: '', location: '' };

interface Props {
  open: boolean;
  initialLocation: string | null;
  freeLocations: string[];
  onClose: () => void;
  onLoaded: (result: OperationResult) => void;
}

export default function LoadDialog({ open, initialLocation, freeLocations, onClose, onLoaded }: Props) {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const load = useLoad();
  const [fields, setFields] = useState<Fields>(empty);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setFields({ ...empty, location: initialLocation && freeLocations.includes(initialLocation) ? initialLocation : '' });
      setErrors({});
      setFormError(null);
      load.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only when the dialog opens
  }, [open]);

  const set = (key: keyof Fields) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setFields((f) => ({ ...f, [key]: e.target.value }));
    setErrors((er) => ({ ...er, [key]: undefined }));
  };

  // Destination taken in another session while the dialog is open.
  const destinationLost = Boolean(fields.location) && !freeLocations.includes(fields.location);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const v = validateLoad(fields, freeLocations);
    setErrors(v);
    setFormError(null);
    if (Object.keys(v).length) return;
    const input: LoadInput = {
      pallet_number: fields.pallet_number.trim(),
      barcode: fields.barcode.trim(),
      product_name: fields.product_name.trim(),
      quantity: Number(fields.quantity),
      location: fields.location,
    };
    try {
      const result = await load.mutateAsync(input);
      onLoaded(result);
    } catch (err) {
      if (err instanceof ApiError) {
        const fe: Errors = {};
        for (const [k, msgs] of Object.entries(err.fieldErrors)) {
          if (k in empty) fe[k as keyof Fields] = msgs[0];
        }
        setErrors(fe);
        setFormError(`Load failed: ${err.message}`);
      } else {
        setFormError('Load failed: unexpected error.');
      }
    }
  }

  return (
    <Dialog open={open} onClose={load.isPending ? undefined : onClose} fullScreen={fullScreen} fullWidth maxWidth="sm">
      <form onSubmit={submit} noValidate aria-label="Load pallet">
        <DialogTitle>Load pallet</DialogTitle>
        <DialogContent>
          <Alert severity="info" variant="outlined" sx={{ mb: 2 }}>
            The pallet is palletised at A1, then the shuttle transfers it to the destination.
          </Alert>
          {formError && (
            <Alert severity="error" sx={{ mb: 2 }} role="alert" data-testid="load-error">
              {formError}
            </Alert>
          )}
          {destinationLost && !errors.location && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              {fields.location} was just filled in another session. Choose another destination.
            </Alert>
          )}
          <Stack spacing={2}>
            <TextField label="Pallet number" required value={fields.pallet_number} onChange={set('pallet_number')}
              error={!!errors.pallet_number} helperText={errors.pallet_number ?? 'e.g. PLT-2001'}
              slotProps={{ htmlInput: { maxLength: 32, autoCapitalize: 'characters' } }} autoFocus />
            <TextField label="Barcode" required value={fields.barcode} onChange={set('barcode')}
              error={!!errors.barcode} helperText={errors.barcode ?? 'Scan or type the pallet barcode'}
              slotProps={{ htmlInput: { maxLength: 64, inputMode: 'text' } }} />
            <TextField label="Item / product name" required value={fields.product_name} onChange={set('product_name')}
              error={!!errors.product_name} helperText={errors.product_name}
              slotProps={{ htmlInput: { maxLength: 120 } }} />
            <TextField label="Quantity" required value={fields.quantity} onChange={set('quantity')}
              error={!!errors.quantity} helperText={errors.quantity ?? 'Units on the pallet'}
              slotProps={{ htmlInput: { inputMode: 'numeric', pattern: '[0-9]*' } }} />
            <TextField select label="Destination storage location" required value={destinationLost ? '' : fields.location}
              onChange={set('location')} error={!!errors.location}
              helperText={errors.location ?? `${freeLocations.length} free location(s)`}
              disabled={freeLocations.length === 0} data-testid="destination-select">
              {freeLocations.map((code) => (
                <MenuItem key={code} value={code}>
                  {code}
                </MenuItem>
              ))}
            </TextField>
            {freeLocations.length === 0 && <Alert severity="warning">The warehouse is full. Unload a pallet first.</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={onClose} disabled={load.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={load.isPending || freeLocations.length === 0}>
            {load.isPending ? 'Loading…' : 'Load pallet'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
