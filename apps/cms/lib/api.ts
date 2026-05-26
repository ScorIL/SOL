import type { AdminCapabilities } from '@sol/shared'

const API_BASE = process.env.CMS_API_BASE_URL ?? 'http://127.0.0.1:3200'

export function apiBaseUrl() {
  return API_BASE.replace(/\/$/, '')
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit & { token?: string | null } = {},
): Promise<T> {
  const { token, ...rest } = init
  const headers = new Headers(rest.headers)
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (rest.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const res = await fetch(`${apiBaseUrl()}${path}`, { ...rest, headers, cache: 'no-store' })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(text || `API ${res.status}`)
  }
  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}

export type { AdminCapabilities }
