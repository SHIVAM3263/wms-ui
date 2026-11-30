import { createTheme } from '@mui/material/styles';

// Map state colours. Text labels + icons accompany them everywhere, so colour
// is never the only signal. Contrast checked against the dark text used.
export const stateColors = {
  free: { bg: '#dcf5e3', border: '#2e7d32', text: '#1b5e20' },
  occupied: { bg: '#fde0de', border: '#c62828', text: '#8e1b1b' },
  transfer: { bg: '#e3ecf7', border: '#1e3a5f', text: '#1e3a5f' },
};

export const theme = createTheme({
  palette: {
    primary: { main: '#1e3a5f' },
    secondary: { main: '#00897b' },
    success: { main: '#2e7d32' },
    error: { main: '#c62828' },
    background: { default: '#f4f6f9' },
  },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    h1: { fontSize: '1.6rem', fontWeight: 700 },
    h2: { fontSize: '1.2rem', fontWeight: 650 },
  },
  components: {
    MuiButton: { defaultProps: { disableElevation: true }, styleOverrides: { root: { textTransform: 'none' } } },
    MuiPaper: { defaultProps: { variant: 'outlined' } },
  },
});
