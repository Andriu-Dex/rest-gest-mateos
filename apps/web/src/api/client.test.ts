import { afterEach, describe, expect, it, vi } from 'vitest'
import { authApi } from './client'

afterEach(() => vi.restoreAllMocks())

describe('authApi', () => {
  it('logs in with cookies enabled and returns the safe user', async () => {
    const user = { id: '1', username: 'admin', firstName: 'Ana', lastName: 'Admin', role: 'ADMIN', isActive: true, branches: [] }
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(user), { status: 200, headers: { 'Content-Type': 'application/json' } }))
    await expect(authApi.login({ username: 'admin', password: 'SecurePassword123' })).resolves.toEqual(user)
    expect(fetchMock).toHaveBeenCalledWith('/api/auth/login', expect.objectContaining({ method: 'POST', credentials: 'include' }))
  })

  it('surfaces the generic login error returned by the API', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ message: 'Usuario o contraseña incorrectos.' }), { status: 401, headers: { 'Content-Type': 'application/json' } }))
    await expect(authApi.login({ username: 'admin', password: 'WrongPassword123' })).rejects.toThrow('Usuario o contraseña incorrectos.')
  })
})
