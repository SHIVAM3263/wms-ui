import { Alert, Box, Chip, CircularProgress, LinearProgress, Paper, Stack, Typography } from '@mui/material';
import BatteryChargingFullIcon from '@mui/icons-material/BatteryFull';
import { useShuttle } from '../api/hooks';
import { formatDateTime } from '../format';

const statusColor: Record<string, 'success' | 'warning' | 'error' | 'info' | 'default'> = {
  idle: 'success',
  busy: 'info',
  charging: 'warning',
  maintenance: 'warning',
  offline: 'default',
  error: 'error',
};

export default function ShuttlePage() {
  const { data, error, isPending } = useShuttle();
  if (isPending) return <CircularProgress aria-label="Loading shuttle" />;
  if (!data) return <Alert severity="error">Could not load shuttle status: {error?.message}</Alert>;

  const battery = data.battery_percent;
  const batteryColor = battery < 20 ? 'error' : battery < 50 ? 'warning' : 'success';

  return (
    <Stack spacing={2} sx={{ maxWidth: 640 }}>
      <Typography variant="h1">Shuttle status</Typography>
      <Paper sx={{ p: 3 }} data-testid="shuttle-card">
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
          <Box>
            <Typography variant="overline" color="text.secondary">
              Identifier
            </Typography>
            <Typography variant="h2" data-testid="shuttle-identifier">
              {data.identifier}
            </Typography>
          </Box>
          <Chip label={data.status_label} color={statusColor[data.status] ?? 'default'} data-testid="shuttle-status" />
        </Stack>
        <Typography variant="overline" color="text.secondary">
          Battery
        </Typography>
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <BatteryChargingFullIcon color={batteryColor} />
          <LinearProgress
            variant="determinate"
            value={battery}
            color={batteryColor}
            sx={{ flexGrow: 1, height: 10, borderRadius: 5 }}
            aria-label="Battery level"
          />
          <Typography sx={{ fontWeight: 700, minWidth: 48 }} data-testid="shuttle-battery">
            {battery}%
          </Typography>
        </Stack>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, mt: 3 }}>
          <Box>
            <Typography variant="overline" color="text.secondary">
              Last operation
            </Typography>
            <Typography>{formatDateTime(data.last_operation_at)}</Typography>
          </Box>
          <Box>
            <Typography variant="overline" color="text.secondary">
              Operations today
            </Typography>
            <Typography>{data.operations_today}</Typography>
          </Box>
        </Box>
        {!data.can_operate && (
          <Alert severity="warning" sx={{ mt: 2 }}>
            Load and unload are paused until the shuttle is idle.
          </Alert>
        )}
      </Paper>
      <Typography variant="body2" color="text.secondary">
        Values are read from the database and refresh automatically. Status and battery are not simulated; operations
        complete instantly, so the shuttle returns to idle immediately.
      </Typography>
    </Stack>
  );
}
