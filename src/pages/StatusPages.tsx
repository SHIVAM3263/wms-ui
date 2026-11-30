import { Alert, Box, Button } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';

export function ForbiddenPage() {
  return (
    <Box sx={{ maxWidth: 560 }}>
      <Alert severity="warning" data-testid="forbidden">
        Your role does not have access to this page.
      </Alert>
      <Button component={RouterLink} to="/" sx={{ mt: 2 }}>
        Back to warehouse map
      </Button>
    </Box>
  );
}

export function NotFoundPage() {
  return (
    <Box sx={{ maxWidth: 560 }}>
      <Alert severity="info">Page not found.</Alert>
      <Button component={RouterLink} to="/" sx={{ mt: 2 }}>
        Back to warehouse map
      </Button>
    </Box>
  );
}
