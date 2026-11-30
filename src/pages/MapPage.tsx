import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Box, Button, Chip, CircularProgress, Paper, Snackbar, Stack, Typography } from '@mui/material';
import AddBoxIcon from '@mui/icons-material/AddBox';
import SyncIcon from '@mui/icons-material/Sync';
import { useWarehouse } from '../api/hooks';
import type { OperationResult, Pallet } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { canOperateStock } from '../auth/roles';
import WarehouseGrid, { Legend } from '../components/WarehouseGrid';
import LocationPanel from '../components/LocationPanel';
import LoadDialog from '../components/LoadDialog';
import UnloadDialog from '../components/UnloadDialog';

function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

export default function MapPage() {
  const { user } = useAuth();
  const canOperate = canOperateStock(user?.role);
  const { data, error, isPending, dataUpdatedAt, isFetching } = useWarehouse();
  const now = useNow();

  const [selected, setSelected] = useState<string | null>(null);
  const [loadOpen, setLoadOpen] = useState(false);
  const [loadTarget, setLoadTarget] = useState<string | null>(null);
  // Snapshot of the pallet the user chose to unload. Deliberately not live:
  // the API refuses if the location now holds a different pallet.
  const [unloadTarget, setUnloadTarget] = useState<{ location: string; pallet: Pallet } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  function select(code: string) {
    setSelected(code);
    // On narrow screens the details panel sits below the grid: bring it into view.
    if (window.matchMedia('(max-width: 899px)').matches) {
      requestAnimationFrame(() => panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
  }

  const selectedLocation = data?.locations.find((l) => l.code === selected) ?? null;
  const freeLocations = useMemo(
    () => (data?.locations ?? []).filter((l) => l.kind === 'storage' && !l.pallet).map((l) => l.code),
    [data],
  );

  if (isPending) {
    return (
      <Box sx={{ display: 'grid', placeItems: 'center', minHeight: 300 }}>
        <CircularProgress aria-label="Loading warehouse" />
      </Box>
    );
  }
  if (!data) {
    return <Alert severity="error">Could not load the warehouse: {error?.message}</Alert>;
  }

  const secondsAgo = Math.max(0, Math.round((now - dataUpdatedAt) / 1000));

  function onLoaded(result: OperationResult) {
    setLoadOpen(false);
    setSelected(result.pallet.location);
    setToast(result.message);
  }
  function onUnloaded(result: OperationResult) {
    setUnloadTarget(null);
    setToast(result.message);
  }

  return (
    <Stack spacing={2}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }} justifyContent="space-between">
        <Box>
          <Typography variant="h1">Warehouse map</Typography>
          <Stack direction="row" spacing={1} sx={{ mt: 1, flexWrap: 'wrap', rowGap: 1 }} data-testid="map-summary">
            <Chip color="error" variant="outlined" label={`Occupied: ${data.summary.occupied}`} data-testid="summary-occupied" />
            <Chip color="success" variant="outlined" label={`Free: ${data.summary.free}`} data-testid="summary-free" />
            <Chip variant="outlined" label={`Storage: ${data.summary.total}`} />
          </Stack>
        </Box>
        {canOperate && (
          <Button
            variant="contained"
            size="large"
            startIcon={<AddBoxIcon />}
            onClick={() => {
              setLoadTarget(selectedLocation && !selectedLocation.pallet && selectedLocation.kind === 'storage' ? selectedLocation.code : null);
              setLoadOpen(true);
            }}
          >
            Load
          </Button>
        )}
      </Stack>

      {error && (
        <Alert severity="warning">Live updates interrupted: {error.message} Showing the last known state.</Alert>
      )}

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '7fr 5fr' }, alignItems: 'start' }}>
        <Paper sx={{ p: { xs: 1.5, sm: 2.5 } }}>
          <WarehouseGrid locations={data.locations} selected={selected} onSelect={select} />
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            justifyContent="space-between"
            spacing={1}
            sx={{ mt: 2 }}
          >
            <Legend />
            <Typography variant="caption" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <SyncIcon fontSize="inherit" sx={{ animation: isFetching ? 'spin 1s linear infinite' : 'none', '@keyframes spin': { to: { transform: 'rotate(360deg)' } } }} />
              Live · updated {secondsAgo}s ago
            </Typography>
          </Stack>
        </Paper>
        <div ref={panelRef} style={{ scrollMarginTop: 72 }}>
        <LocationPanel
          location={selectedLocation}
          canOperate={canOperate}
          onUnload={() =>
            selectedLocation?.pallet && setUnloadTarget({ location: selectedLocation.code, pallet: selectedLocation.pallet })
          }
          onLoadHere={() => {
            setLoadTarget(selectedLocation?.code ?? null);
            setLoadOpen(true);
          }}
        />
        </div>
      </Box>

      {canOperate && (
        <>
          <LoadDialog
            open={loadOpen}
            initialLocation={loadTarget}
            freeLocations={freeLocations}
            onClose={() => setLoadOpen(false)}
            onLoaded={onLoaded}
          />
          <UnloadDialog
            open={unloadTarget !== null}
            location={unloadTarget?.location ?? null}
            pallet={unloadTarget?.pallet ?? null}
            onClose={() => setUnloadTarget(null)}
            onUnloaded={onUnloaded}
          />
        </>
      )}

      <Snackbar open={toast !== null} autoHideDuration={6000} onClose={() => setToast(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity="success" variant="filled" onClose={() => setToast(null)} data-testid="toast-success">
          {toast}
        </Alert>
      </Snackbar>
    </Stack>
  );
}
