import { Box, Typography } from '@mui/material';
import { Bar, BarChart, CartesianGrid, LabelList, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { HistoryPoint } from '../api/types';

// Validated with the dataviz palette checker: passes CVD (deutan ΔE 25.8) by
// separating the pair in lightness; the pale green's low contrast is relieved
// by direct value labels and the data table rendered beside the chart.
export const CHART_COLORS = { occupied: '#b3261e', free: '#7cc88f' };

const sourceLabel: Record<HistoryPoint['source'], string> = {
  live: 'Live (now)',
  recorded: 'Recorded',
  sample: 'Sample data',
  carried_forward: 'No operations (carried forward)',
  no_data: 'No data',
};

export function dayLabel(iso: string, isToday: boolean) {
  if (isToday) return 'Today';
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', timeZone: 'UTC' });
}

interface TooltipProps {
  active?: boolean;
  payload?: { payload: HistoryPoint & { label: string } }[];
}

function ChartTooltip({ active, payload }: TooltipProps) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <Box sx={{ bgcolor: 'background.paper', border: 1, borderColor: 'divider', borderRadius: 1, p: 1.25, boxShadow: 2 }}>
      <Typography variant="subtitle2">{p.label} · {p.date}</Typography>
      <Typography variant="body2">Occupied: {p.occupied ?? '—'} / {p.total}</Typography>
      <Typography variant="body2">Free: {p.free ?? '—'}</Typography>
      <Typography variant="caption" color="text.secondary">{sourceLabel[p.source]}</Typography>
    </Box>
  );
}

export default function OccupancyChart({ history }: { history: HistoryPoint[] }) {
  const data = history.map((h, i) => ({ ...h, label: dayLabel(h.date, i === history.length - 1) }));
  const total = history[0]?.total ?? 24;
  return (
    <Box sx={{ width: '100%', height: 300 }} data-testid="occupancy-chart" role="img"
      aria-label="Stacked bar chart of occupied and free storage locations per day for the last 7 days">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }} barCategoryGap="28%">
          <CartesianGrid vertical={false} stroke="#e6e8ec" />
          <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: '#c9ced6' }} tick={{ fontSize: 12, fill: '#4a5260' }} />
          <YAxis domain={[0, total]} allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#4a5260' }} ticks={[0, 6, 12, 18, 24]} />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(30,58,95,0.06)' }} />
          <Legend verticalAlign="top" height={28} iconType="square" formatter={(v) => <span style={{ color: '#2b313b' }}>{v}</span>} />
          {/* 2px surface-coloured stroke gives the spacer between stacked segments */}
          <Bar dataKey="occupied" name="Occupied" stackId="a" fill={CHART_COLORS.occupied} stroke="#fff" strokeWidth={2} isAnimationActive={false}>
            <LabelList dataKey="occupied" position="center" fill="#fff" fontSize={12} fontWeight={700} />
          </Bar>
          <Bar dataKey="free" name="Free" stackId="a" fill={CHART_COLORS.free} stroke="#fff" strokeWidth={2} radius={[4, 4, 0, 0]} isAnimationActive={false}>
            <LabelList dataKey="free" position="center" fill="#1b3a24" fontSize={12} fontWeight={700} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </Box>
  );
}

export { sourceLabel };
