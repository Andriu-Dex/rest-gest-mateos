import type { UserRole } from './api/client'

export function canAccessRoute(role: UserRole, path: string): boolean {
  return !path.startsWith('/admin/') || role === 'ADMIN'
}

export function navigationForRole(role: UserRole) {
  const common = [{ label: 'Inicio', path: '/' }]
  return role === 'ADMIN'
    ? [...common, { label: 'Usuarios', path: '/admin/users' }, { label: 'Sucursales', path: '/admin/branches' }]
    : common
}
