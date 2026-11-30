import { Box, ButtonBase, Typography } from '@mui/material';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import Inventory2Icon from '@mui/icons-material/Inventory2';
import SwapVertIcon from '@mui/icons-material/SwapVert';
import type { LocationState } from '../api/types';
import { stateColors } from '../theme';

const COLUMNS = ['A', 'B', 'C', 'D', 'E'];
const ROWS = [1, 2, 3, 4, 5];

export function cellState(loc: LocationState): 'transfer' | 'occupied' | 'free' {
  if (loc.kind === 'transfer') return 'transfer';
  return loc.pallet ? 'occupied' : 'free';
}

const stateText = { transfer: 'Transfer point', occupied: 'Occupied', free: 'Free' };
const stateIcon = {
  transfer: <SwapVertIcon fontSize="small" />,
  occupied: <Inventory2Icon fontSize="small" />,
  free: <CheckCircleOutlineIcon fontSize="small" />,
};

interface Props {
  locations: LocationState[];
  selected: string | null;
  onSelect: (code: string) => void;
}

export default function WarehouseGrid({ locations, selected, onSelect }: Props) {
  const byCode = new Map(locations.map((l) => [l.code, l]));
  return (
    <Box
      role="grid"
      aria-label="Warehouse floor, columns A to E, rows 1 to 5"
      data-testid="warehouse-grid"
      sx={{
        display: 'grid',
        gridTemplateColumns: 'auto repeat(5, minmax(0, 1fr))',
        gap: { xs: 0.5, sm: 1 },
      }}
    >
      <Box />
      {COLUMNS.map((c) => (
        <Typography key={c} role="columnheader" align="center" sx={{ fontWeight: 700, color: 'text.secondary' }}>
          {c}
        </Typography>
      ))}
      {ROWS.map((r) => (
        <Box key={r} role="row" sx={{ display: 'contents' }}>
          <Typography
            role="rowheader"
            sx={{ fontWeight: 700, color: 'text.secondary', alignSelf: 'center', pr: { xs: 0.25, sm: 1 } }}
          >
            {r}
          </Typography>
          {COLUMNS.map((c) => {
            const loc = byCode.get(`${c}${r}`);
            if (!loc) return <Box key={c} />;
            const state = cellState(loc);
            const colors = stateColors[state];
            const isSelected = selected === loc.code;
            const label =
              state === 'occupied'
                ? `${loc.code}, occupied, pallet ${loc.pallet!.pallet_number}`
                : state === 'free'
                  ? `${loc.code}, free`
                  : `${loc.code}, transfer point`;
            return (
              <ButtonBase
                key={c}
                role="gridcell"
                aria-label={label}
                aria-selected={isSelected}
                data-testid={`cell-${loc.code}`}
                data-state={state}
                onClick={() => onSelect(loc.code)}
                sx={{
                  aspectRatio: '1 / 1',
                  minHeight: 52,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 0.25,
                  p: 0.5,
                  borderRadius: 2,
                  bgcolor: colors.bg,
                  color: colors.text,
                  border: '2px solid',
                  borderColor: colors.border,
                  borderStyle: state === 'transfer' ? 'dashed' : 'solid',
                  outline: isSelected ? '3px solid #f9a825' : 'none',
                  outlineOffset: 2,
                  boxShadow: isSelected ? 3 : 0,
                  transition: 'background-color 200ms',
                  overflow: 'hidden',
                }}
              >
                <Typography sx={{ fontWeight: 800, fontSize: { xs: '0.95rem', sm: '1.15rem' }, lineHeight: 1 }}>
                  {loc.code}
                </Typography>
                <Box sx={{ display: { xs: 'none', sm: 'flex' }, alignItems: 'center', gap: 0.5 }}>
                  {stateIcon[state]}
                  <Typography variant="caption" sx={{ fontWeight: 600 }}>
                    {stateText[state]}
                  </Typography>
                </Box>
                <Box sx={{ display: { xs: 'flex', sm: 'none' } }}>{stateIcon[state]}</Box>
                {loc.pallet && (
                  <Typography
                    variant="caption"
                    noWrap
                    sx={{ maxWidth: '100%', display: { xs: 'none', md: 'block' }, opacity: 0.85 }}
                  >
                    {loc.pallet.pallet_number}
                  </Typography>
                )}
              </ButtonBase>
            );
          })}
        </Box>
      ))}
    </Box>
  );
}

export function Legend() {
  const items = (['free', 'occupied', 'transfer'] as const).map((s) => ({
    s,
    text: s === 'free' ? 'Free storage' : s === 'occupied' ? 'Occupied storage' : 'A1 transfer point',
  }));
  return (
    <Box component="ul" aria-label="Legend" sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, p: 0, m: 0, listStyle: 'none' }}>
      {items.map(({ s, text }) => (
        <Box component="li" key={s} sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
          <Box
            sx={{
              width: 22,
              height: 22,
              borderRadius: 1,
              display: 'grid',
              placeItems: 'center',
              bgcolor: stateColors[s].bg,
              color: stateColors[s].text,
              border: `2px ${s === 'transfer' ? 'dashed' : 'solid'} ${stateColors[s].border}`,
              '& svg': { fontSize: 14 },
            }}
          >
            {stateIcon[s]}
          </Box>
          <Typography variant="body2">{text}</Typography>
        </Box>
      ))}
    </Box>
  );
}
