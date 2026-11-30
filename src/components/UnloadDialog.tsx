import { useEffect, useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from '@mui/material';
import { ApiError } from '../api/client';
import { useUnload } from '../api/hooks';
import type { OperationResult, Pallet } from '../api/types';

interface Props {
  open: boolean;
  location: string | null;
  pallet: Pallet | null;
  onClose: () => void;
  onUnloaded: (result: OperationResult) => void;
}

export default function UnloadDialog({ open, location, pallet, onClose, onUnloaded }: Props) {
  const unload = useUnload();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setError(null);
      unload.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function confirm() {
    if (!location || !pallet) return;
    try {
      onUnloaded(await unload.mutateAsync({ location, pallet_id: pallet.id }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unload failed.');
    }
  }

  return (
    <Dialog open={open} onClose={unload.isPending ? undefined : onClose} maxWidth="xs" fullWidth>
      <DialogTitle>Unload pallet?</DialogTitle>
      <DialogContent>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }} role="alert" data-testid="unload-error">
            Unload failed: {error}
          </Alert>
        )}
        {pallet ? (
          <DialogContentText>
            The shuttle will return pallet <strong>{pallet.pallet_number}</strong> ({pallet.product_name}, qty{' '}
            {pallet.quantity}) from <strong>{location}</strong> to A1. It then leaves warehouse stock and {location}{' '}
            becomes free.
          </DialogContentText>
        ) : (
          <DialogContentText>This location no longer holds a pallet.</DialogContentText>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={unload.isPending}>
          {error ? 'Close' : 'Cancel'}
        </Button>
        {!error && (
          <Button variant="contained" color="error" onClick={confirm} disabled={unload.isPending || !pallet}>
            {unload.isPending ? 'Unloading…' : 'Confirm unload'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
