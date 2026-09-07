import { describe, expect, it } from 'vitest'
import { canAccessRoute, navigationForRole } from './auth-policy'

describe('frontend role policy', () => {
  it('allows ADMIN to access administrative routes', () => {
    expect(canAccessRoute('ADMIN', '/admin/users')).toBe(true)
    expect(navigationForRole('ADMIN').map((item) => item.label)).toEqual(['Inicio', 'Usuarios', 'Sucursales'])
  })

  it('redirects STAFF away from administrative routes and hides admin navigation', () => {
    expect(canAccessRoute('STAFF', '/admin/branches')).toBe(false)
    expect(navigationForRole('STAFF')).toEqual([{ label: 'Inicio', path: '/' }])
  })
})
