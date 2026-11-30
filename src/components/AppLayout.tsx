import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  AppBar,
  Box,
  Button,
  Chip,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import GridViewIcon from '@mui/icons-material/GridView';
import LocalShippingIcon from '@mui/icons-material/PrecisionManufacturing';
import InsightsIcon from '@mui/icons-material/Insights';
import GroupIcon from '@mui/icons-material/Group';
import LogoutIcon from '@mui/icons-material/Logout';
import { useAuth } from '../auth/AuthContext';
import { canManageUsers, canViewDashboard, roleLabel } from '../auth/roles';

export default function AppLayout() {
  const { user, logout } = useAuth();
  const theme = useTheme();
  const mobile = useMediaQuery(theme.breakpoints.down('md'));
  const [open, setOpen] = useState(false);

  const links = [
    { to: '/', label: 'Warehouse map', icon: <GridViewIcon />, show: true },
    { to: '/shuttle', label: 'Shuttle', icon: <LocalShippingIcon />, show: true },
    { to: '/dashboard', label: 'Dashboard', icon: <InsightsIcon />, show: canViewDashboard(user?.role) },
    { to: '/users', label: 'Users', icon: <GroupIcon />, show: canManageUsers(user?.role) },
  ].filter((l) => l.show);

  const nav = (
    <Box component="nav" aria-label="Main navigation" sx={{ display: 'flex', gap: 0.5 }}>
      {links.map((l) => (
        <Button
          key={l.to}
          component={NavLink}
          to={l.to}
          end
          color="inherit"
          startIcon={l.icon}
          sx={{ opacity: 0.85, '&.active': { opacity: 1, bgcolor: 'rgba(255,255,255,0.15)' } }}
        >
          {l.label}
        </Button>
      ))}
    </Box>
  );

  return (
    <Box sx={{ minHeight: '100vh' }}>
      <AppBar position="sticky" elevation={0}>
        <Toolbar sx={{ gap: 1 }}>
          {mobile && (
            <IconButton color="inherit" edge="start" aria-label="Open menu" onClick={() => setOpen(true)}>
              <MenuIcon />
            </IconButton>
          )}
          <Typography variant="h6" component="div" sx={{ fontWeight: 700, mr: 2, whiteSpace: 'nowrap' }}>
            WMS
          </Typography>
          {!mobile && nav}
          <Box sx={{ flexGrow: 1 }} />
          {user && (
            <Chip
              data-testid="current-user"
              label={`${user.username} · ${roleLabel[user.role]}`}
              sx={{ color: 'inherit', borderColor: 'rgba(255,255,255,0.5)', maxWidth: { xs: 170, sm: 'none' } }}
              variant="outlined"
              size="small"
            />
          )}
          {!mobile && (
            <Button color="inherit" startIcon={<LogoutIcon />} onClick={logout}>
              Sign out
            </Button>
          )}
        </Toolbar>
      </AppBar>
      <Drawer open={open} onClose={() => setOpen(false)}>
        <Box sx={{ width: 260 }} role="presentation" onClick={() => setOpen(false)}>
          <Typography sx={{ p: 2, fontWeight: 700 }}>Warehouse Management</Typography>
          <Divider />
          <List component="nav" aria-label="Main navigation">
            {links.map((l) => (
              <ListItemButton key={l.to} component={NavLink} to={l.to} end>
                <ListItemIcon>{l.icon}</ListItemIcon>
                <ListItemText primary={l.label} />
              </ListItemButton>
            ))}
            <Divider sx={{ my: 1 }} />
            <ListItemButton onClick={logout}>
              <ListItemIcon>
                <LogoutIcon />
              </ListItemIcon>
              <ListItemText primary="Sign out" />
            </ListItemButton>
          </List>
        </Box>
      </Drawer>
      <Box component="main" sx={{ p: { xs: 1.5, sm: 3 }, maxWidth: 1280, mx: 'auto' }}>
        <Outlet />
      </Box>
    </Box>
  );
}
