import { useState, type FormEvent } from 'react';
import {
  Alert,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  MenuItem,
  Paper,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import { ApiError } from '../api/client';
import { useCreateUser, useSetPassword, useUpdateUser, useUsers } from '../api/hooks';
import type { Role, User } from '../api/types';
import { roleLabel } from '../auth/roles';
import { formatDateTime } from '../format';

const ASSIGNABLE: Role[] = ['technician', 'auditor'];

export function passwordProblem(pw: string): string | null {
  if (pw.length < 12) return 'At least 12 characters.';
  if (pw.length > 128) return 'At most 128 characters.';
  if (/\s/.test(pw)) return 'No spaces or other whitespace.';
  if (/^\d+$/.test(pw)) return 'Cannot be entirely numeric.';
  return null;
}

function errorText(err: unknown) {
  if (err instanceof ApiError) {
    const fields = Object.values(err.fieldErrors).flat();
    return fields.length ? fields.join(' ') : err.message;
  }
  return 'Request failed.';
}

function CreateUserDialog({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: (msg: string) => void }) {
  const create = useCreateUser();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>('technician');
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  const pwErr = touched ? passwordProblem(password) : null;
  const userErr = touched && username.trim().length < 3 ? 'At least 3 characters.' : null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (passwordProblem(password) || username.trim().length < 3) return;
    setError(null);
    try {
      const u = await create.mutateAsync({ username: username.trim(), password, role });
      setUsername('');
      setPassword('');
      setTouched(false);
      onDone(`User ${u.username} created as ${roleLabel[u.role]}.`);
    } catch (err) {
      setError(errorText(err));
    }
  }

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <form onSubmit={submit} noValidate aria-label="Create user">
        <DialogTitle>Create user</DialogTitle>
        <DialogContent>
          {error && <Alert severity="error" sx={{ mb: 2 }} role="alert">{error}</Alert>}
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Username" required value={username} onChange={(e) => setUsername(e.target.value)} error={!!userErr} helperText={userErr ?? 'Letters, digits and @ . + - _'} autoComplete="off" />
            <TextField label="Initial password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} error={!!pwErr} helperText={pwErr ?? '12-128 characters, no whitespace'} autoComplete="new-password" />
            <TextField select label="Role" value={role} onChange={(e) => setRole(e.target.value as Role)}>
              {ASSIGNABLE.map((r) => <MenuItem key={r} value={r}>{roleLabel[r]}</MenuItem>)}
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={create.isPending}>Create</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

function PasswordDialog({ user, onClose, onDone }: { user: User | null; onClose: () => void; onDone: (msg: string) => void }) {
  const setPw = useSetPassword();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const problem = password ? passwordProblem(password) : null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!user || passwordProblem(password)) return;
    try {
      await setPw.mutateAsync({ id: user.id, password });
      setPassword('');
      onDone(`Password for ${user.username} reset. Their existing sessions were signed out.`);
    } catch (err) {
      setError(errorText(err));
    }
  }

  return (
    <Dialog open={user !== null} onClose={onClose} fullWidth maxWidth="xs">
      <form onSubmit={submit} noValidate aria-label="Reset password">
        <DialogTitle>Reset password · {user?.username}</DialogTitle>
        <DialogContent>
          {error && <Alert severity="error" sx={{ mb: 2 }} role="alert">{error}</Alert>}
          <TextField label="New password" type="password" fullWidth sx={{ mt: 1 }} value={password} onChange={(e) => { setPassword(e.target.value); setError(null); }}
            error={!!problem} helperText={problem ?? '12-128 characters, no whitespace'} autoComplete="new-password" />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setPassword(''); setError(null); onClose(); }}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={!password || !!problem || setPw.isPending}>Set password</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export default function UsersPage() {
  const { data, isPending, error } = useUsers();
  const update = useUpdateUser();
  const [createOpen, setCreateOpen] = useState(false);
  const [pwUser, setPwUser] = useState<User | null>(null);
  const [confirmUser, setConfirmUser] = useState<User | null>(null);
  const [toast, setToast] = useState<{ msg: string; severity: 'success' | 'error' } | null>(null);

  async function patch(user: User, body: { role?: Role; is_active?: boolean }, msg: string) {
    try {
      await update.mutateAsync({ id: user.id, ...body });
      setToast({ msg, severity: 'success' });
    } catch (err) {
      setToast({ msg: errorText(err), severity: 'error' });
    }
  }

  if (isPending) return <CircularProgress aria-label="Loading users" />;
  if (!data) return <Alert severity="error">Could not load users: {error?.message}</Alert>;

  return (
    <Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="h1">Users</Typography>
        <Button variant="contained" startIcon={<PersonAddIcon />} onClick={() => setCreateOpen(true)}>Create user</Button>
      </Stack>
      <Typography variant="body2" color="text.secondary">
        Admins assign technician or auditor roles. Removing access deactivates the account (its history is kept) and
        signs it out everywhere. Admin accounts are managed outside the app and cannot be changed here.
      </Typography>
      <Paper>
        <TableContainer>
          <Table size="small" data-testid="users-table">
            <TableHead>
              <TableRow>
                <TableCell>Username</TableCell><TableCell>Role</TableCell><TableCell>Access</TableCell>
                <TableCell>Last sign-in</TableCell><TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.map((u) => {
                const protectedAdmin = u.role === 'admin';
                return (
                  <TableRow key={u.id} data-testid={`user-row-${u.username}`}>
                    <TableCell sx={{ fontWeight: 600 }}>{u.username}</TableCell>
                    <TableCell>
                      {protectedAdmin ? (
                        <Chip size="small" label="Admin" color="primary" />
                      ) : (
                        <TextField select size="small" value={u.role} disabled={!u.is_active}
                          onChange={(e) => patch(u, { role: e.target.value as Role }, `${u.username} is now ${roleLabel[e.target.value as Role]}.`)}
                          slotProps={{ htmlInput: { 'aria-label': `Role for ${u.username}` } }} sx={{ minWidth: 140 }}>
                          {ASSIGNABLE.map((r) => <MenuItem key={r} value={r}>{roleLabel[r]}</MenuItem>)}
                        </TextField>
                      )}
                    </TableCell>
                    <TableCell>
                      <Chip size="small" variant="outlined" color={u.is_active ? 'success' : 'default'} label={u.is_active ? 'Active' : 'Access removed'} />
                    </TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDateTime(u.last_login)}</TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      {protectedAdmin ? (
                        <Typography variant="caption" color="text.secondary">Protected</Typography>
                      ) : (
                        <>
                          <Button size="small" onClick={() => setPwUser(u)}>Reset password</Button>
                          {u.is_active ? (
                            <Button size="small" color="error" onClick={() => setConfirmUser(u)}>Remove access</Button>
                          ) : (
                            <Button size="small" onClick={() => patch(u, { is_active: true }, `Access restored for ${u.username}.`)}>Restore access</Button>
                          )}
                        </>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <CreateUserDialog open={createOpen} onClose={() => setCreateOpen(false)} onDone={(msg) => { setCreateOpen(false); setToast({ msg, severity: 'success' }); }} />
      <PasswordDialog user={pwUser} onClose={() => setPwUser(null)} onDone={(msg) => { setPwUser(null); setToast({ msg, severity: 'success' }); }} />
      <Dialog open={confirmUser !== null} onClose={() => setConfirmUser(null)} maxWidth="xs">
        <DialogTitle>Remove access?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {confirmUser?.username} will be signed out immediately and can no longer sign in. Their operation history is kept. You can restore access later.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmUser(null)}>Cancel</Button>
          <Button color="error" variant="contained" onClick={() => { const u = confirmUser!; setConfirmUser(null); patch(u, { is_active: false }, `Access removed for ${u.username}.`); }}>Remove access</Button>
        </DialogActions>
      </Dialog>
      <Snackbar open={toast !== null} autoHideDuration={6000} onClose={() => setToast(null)}>
        <Alert severity={toast?.severity ?? 'success'} variant="filled" onClose={() => setToast(null)} data-testid="users-toast">{toast?.msg}</Alert>
      </Snackbar>
    </Stack>
  );
}
