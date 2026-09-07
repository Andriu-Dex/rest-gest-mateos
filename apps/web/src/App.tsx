import { zodResolver } from '@hookform/resolvers/zod'
import { Alert, AppBar, Box, Button, Checkbox, CircularProgress, Container, FormControl, InputLabel, MenuItem, Paper, Select, Stack, TextField, Toolbar, Typography } from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { authApi, branchesApi, usersApi, type Branch, type User } from './api/client'
import { canAccessRoute, navigationForRole } from './auth-policy'
import './App.css'

const loginSchema = z.object({ username: z.string().min(3), password: z.string().min(10).max(128) })
const userSchema = z.object({ username: z.string().min(3).max(50).regex(/^[a-z0-9._-]+$/), firstName: z.string().min(1).max(80), lastName: z.string().min(1).max(80), role: z.enum(['ADMIN', 'STAFF']), password: z.string().min(10).max(128) })
const branchSchema = z.object({ code: z.string().min(2).max(30).regex(/^[A-Z0-9_-]+$/), name: z.string().min(1).max(120), address: z.string().max(250).optional() })
type LoginValues = z.infer<typeof loginSchema>; type UserValues = z.infer<typeof userSchema>; type BranchValues = z.infer<typeof branchSchema>

function LoginPage() {
  const navigate = useNavigate(); const client = useQueryClient()
  const { register, handleSubmit, formState: { errors } } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) })
  const login = useMutation({ mutationFn: authApi.login, onSuccess: (user) => { client.setQueryData(['session'], user); navigate('/') } })
  return <Container maxWidth="xs" component="main" sx={{ py: 10 }}><Paper sx={{ p: 4 }}><Stack component="form" spacing={2} onSubmit={handleSubmit((value) => login.mutate({ ...value, username: value.username.toLowerCase() }))}>
    <Typography variant="h4" component="h1">RestGest Mateos</Typography><TextField label="Usuario" autoComplete="username" {...register('username')} error={!!errors.username} helperText={errors.username && 'Ingrese un usuario válido.'} /><TextField label="Contraseña" type="password" autoComplete="current-password" {...register('password')} error={!!errors.password} helperText={errors.password && 'Mínimo 10 caracteres.'} />{login.error && <Alert severity="error">{login.error.message}</Alert>}<Button variant="contained" type="submit" disabled={login.isPending}>{login.isPending ? 'Ingresando…' : 'Iniciar sesión'}</Button>
  </Stack></Paper></Container>
}

function ProtectedLayout({ admin = false }: { admin?: boolean }) {
  const navigate = useNavigate(); const client = useQueryClient(); const session = useQuery({ queryKey: ['session'], queryFn: authApi.me, retry: false })
  const logout = useMutation({ mutationFn: authApi.logout, onSettled: () => { client.clear(); navigate('/login') } })
  if (session.isPending) return <Box sx={{ display: 'grid', placeItems: 'center', minHeight: '100vh' }}><CircularProgress /></Box>
  if (session.isError) return <Navigate to="/login" replace />
  if (admin && !canAccessRoute(session.data.role, window.location.pathname)) return <Navigate to="/" replace />
  return <><AppBar position="static"><Toolbar sx={{ gap: 2 }}><Typography sx={{ flexGrow: 1 }}>RestGest Mateos</Typography>{navigationForRole(session.data.role).map((item) => <Button key={item.path} color="inherit" component={Link} to={item.path}>{item.label}</Button>)}<Button color="inherit" onClick={() => logout.mutate()}>Cerrar sesión</Button></Toolbar></AppBar><Container component="main" sx={{ py: 4 }}><Outlet /></Container></>
}

function HomePage() {
  const session = useQuery<User>({ queryKey: ['session'], queryFn: authApi.me }); const branches = useQuery({ queryKey: ['branches'], queryFn: branchesApi.list })
  return <Stack spacing={2}><Typography variant="h4">Bienvenido, {session.data?.firstName}</Typography><Typography>Rol: {session.data?.role === 'ADMIN' ? 'Administrador' : 'Mesero / Empleado'}</Typography><Typography variant="h6">Sucursales disponibles</Typography>{branches.data?.map((branch) => <Paper key={branch.id} sx={{ p: 2 }}>{branch.name}</Paper>)}</Stack>
}

function UsersPage() {
  const client = useQueryClient(); const users = useQuery({ queryKey: ['users'], queryFn: usersApi.list }); const branches = useQuery({ queryKey: ['branches'], queryFn: branchesApi.list }); const invalidate = () => client.invalidateQueries({ queryKey: ['users'] })
  const create = useMutation({ mutationFn: usersApi.create, onSuccess: invalidate }); const update = useMutation({ mutationFn: ({ id, body }: { id: string; body: Parameters<typeof usersApi.update>[1] }) => usersApi.update(id, body), onSuccess: invalidate }); const assign = useMutation({ mutationFn: ({ id, ids }: { id: string; ids: string[] }) => usersApi.branches(id, ids), onSuccess: invalidate }); const resetPassword = useMutation({ mutationFn: ({ id, password }: { id: string; password: string }) => usersApi.resetPassword(id, password) })
  const { register, handleSubmit, reset, formState: { errors } } = useForm<UserValues>({ resolver: zodResolver(userSchema), defaultValues: { role: 'STAFF' } })
  const edit = (user: User) => { const firstName = window.prompt('Nombres', user.firstName); const lastName = window.prompt('Apellidos', user.lastName); if (firstName && lastName) update.mutate({ id: user.id, body: { firstName, lastName } }) }
  const resetUserPassword = (user: User) => { const password = window.prompt(`Nueva contraseña para ${user.username}`); if (password) resetPassword.mutate({ id: user.id, password }) }
  return <Stack spacing={3}><Typography variant="h4">Usuarios</Typography><Paper sx={{ p: 3 }}><Stack component="form" spacing={2} onSubmit={handleSubmit((value) => create.mutate(value, { onSuccess: () => reset() }))}><Typography variant="h6">Crear usuario</Typography><TextField label="Usuario" {...register('username')} error={!!errors.username} /><TextField label="Nombres" {...register('firstName')} error={!!errors.firstName} /><TextField label="Apellidos" {...register('lastName')} error={!!errors.lastName} /><TextField select label="Rol" defaultValue="STAFF" {...register('role')}><MenuItem value="ADMIN">Administrador</MenuItem><MenuItem value="STAFF">Mesero / Empleado</MenuItem></TextField><TextField label="Contraseña inicial" type="password" {...register('password')} error={!!errors.password} />{create.error && <Alert severity="error">{create.error.message}</Alert>}<Button type="submit" variant="contained">Crear usuario</Button></Stack></Paper>
    {users.data?.map((user) => <Paper key={user.id} sx={{ p: 2 }}><Stack spacing={1}><Typography variant="h6">{user.firstName} {user.lastName} ({user.username})</Typography><Typography>{user.role === 'ADMIN' ? 'Administrador' : 'Mesero / Empleado'} · {user.isActive ? 'Activo' : 'Inactivo'}</Typography><Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}><Button onClick={() => edit(user)}>Editar nombre</Button><Button onClick={() => update.mutate({ id: user.id, body: { role: user.role === 'ADMIN' ? 'STAFF' : 'ADMIN' } })}>Cambiar rol</Button><Button onClick={() => update.mutate({ id: user.id, body: { isActive: !user.isActive } })}>{user.isActive ? 'Desactivar' : 'Activar'}</Button><Button onClick={() => resetUserPassword(user)}>Restablecer contraseña</Button></Stack><FormControl><InputLabel>Sucursales</InputLabel><Select multiple label="Sucursales" value={user.branches.map((branch) => branch.id)} onChange={(event) => assign.mutate({ id: user.id, ids: event.target.value as string[] })}>{branches.data?.map((branch) => <MenuItem key={branch.id} value={branch.id}><Checkbox checked={user.branches.some((item) => item.id === branch.id)} />{branch.name}</MenuItem>)}</Select></FormControl></Stack></Paper>)}</Stack>
}

function BranchesPage() {
  const client = useQueryClient(); const branches = useQuery({ queryKey: ['branches'], queryFn: branchesApi.list }); const invalidate = () => client.invalidateQueries({ queryKey: ['branches'] }); const create = useMutation({ mutationFn: branchesApi.create, onSuccess: invalidate }); const update = useMutation({ mutationFn: ({ id, body }: { id: string; body: Parameters<typeof branchesApi.update>[1] }) => branchesApi.update(id, body), onSuccess: invalidate }); const { register, handleSubmit, reset, formState: { errors } } = useForm<BranchValues>({ resolver: zodResolver(branchSchema) })
  const edit = (branch: Branch) => { const name = window.prompt('Nombre de la sucursal', branch.name); const address = window.prompt('Dirección', branch.address ?? ''); if (name) update.mutate({ id: branch.id, body: { name, address } }) }
  return <Stack spacing={3}><Typography variant="h4">Sucursales</Typography><Paper sx={{ p: 3 }}><Stack component="form" spacing={2} onSubmit={handleSubmit((value) => create.mutate(value, { onSuccess: () => reset() }))}><Typography variant="h6">Crear sucursal</Typography><TextField label="Código" {...register('code')} error={!!errors.code} /><TextField label="Nombre" {...register('name')} error={!!errors.name} /><TextField label="Dirección" {...register('address')} />{create.error && <Alert severity="error">{create.error.message}</Alert>}<Button type="submit" variant="contained">Crear sucursal</Button></Stack></Paper>{branches.data?.map((branch) => <Paper key={branch.id} sx={{ p: 2 }}><Typography variant="h6">{branch.code} — {branch.name}</Typography><Typography>{branch.address || 'Sin dirección'} · {branch.isActive ? 'Activa' : 'Inactiva'}</Typography><Button onClick={() => edit(branch)}>Editar</Button><Button onClick={() => update.mutate({ id: branch.id, body: { isActive: !branch.isActive } })}>{branch.isActive ? 'Desactivar' : 'Activar'}</Button></Paper>)}</Stack>
}

export default function App() {
  return <BrowserRouter><Routes><Route path="/login" element={<LoginPage />} /><Route element={<ProtectedLayout />}><Route path="/" element={<HomePage />} /></Route><Route element={<ProtectedLayout admin />}><Route path="/admin/users" element={<UsersPage />} /><Route path="/admin/branches" element={<BranchesPage />} /></Route><Route path="*" element={<Navigate to="/" replace />} /></Routes></BrowserRouter>
}
