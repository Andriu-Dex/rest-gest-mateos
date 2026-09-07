export type UserRole = 'ADMIN' | 'STAFF'
export interface Branch { id: string; code: string; name: string; address: string | null; isActive: boolean }
export interface User { id: string; username: string; firstName: string; lastName: string; role: UserRole; isActive: boolean; branches: Branch[] }

async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, { credentials: 'include', headers: { 'Content-Type': 'application/json', ...options?.headers }, ...options })
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { message?: string | string[] }
    throw new Error(Array.isArray(body.message) ? body.message.join(' ') : body.message ?? 'No se pudo completar la operación.')
  }
  return response.json() as Promise<T>
}

export const authApi = {
  me: () => api<User>('/auth/me'),
  login: (body: { username: string; password: string }) => api<User>('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  logout: () => api<{ message: string }>('/auth/logout', { method: 'POST' }),
}
export const usersApi = {
  list: () => api<User[]>('/users'),
  create: (body: { username: string; firstName: string; lastName: string; role: UserRole; password: string }) => api<User>('/users', { method: 'POST', body: JSON.stringify(body) }),
  update: (id: string, body: Partial<Pick<User, 'firstName' | 'lastName' | 'role' | 'isActive'>>) => api<User>(`/users/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  branches: (id: string, branchIds: string[]) => api<User>(`/users/${id}/branches`, { method: 'PUT', body: JSON.stringify({ branchIds }) }),
  resetPassword: (id: string, password: string) => api<{ message: string }>(`/users/${id}/reset-password`, { method: 'POST', body: JSON.stringify({ password }) }),
}
export const branchesApi = {
  list: () => api<Branch[]>('/branches'),
  create: (body: { code: string; name: string; address?: string }) => api<Branch>('/branches', { method: 'POST', body: JSON.stringify(body) }),
  update: (id: string, body: Partial<Pick<Branch, 'name' | 'address' | 'isActive'>>) => api<Branch>(`/branches/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
}
