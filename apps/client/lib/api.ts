import { API_BASE_URL } from './config'
import { getJwt } from './auth'

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly bodyText: string,
  ) {
    super(message)
  }
}

function requestId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `req-${Date.now()}`
}

function traceHeaders(): Record<string, string> {
  return { 'x-request-id': requestId() }
}

export async function apiGet<T>(path: string): Promise<T> {
  const jwt = await getJwt()
  const url = `${API_BASE_URL}${path}`

  let res: Response
  try {
    res = await fetch(url, {
      headers: {
        ...traceHeaders(),
        ...(jwt ? { authorization: `Bearer ${jwt}` } : {}),
      },
    })
  } catch (e: unknown) {
    const hint =
      'Network error — is the API running (yarn workspace @sol/api dev)? On a physical device use your Mac LAN IP in EXPO_PUBLIC_API_BASE_URL, not 127.0.0.1.'
    const msg = e instanceof Error ? e.message : String(e)
    throw new ApiError(`${hint} (${msg})`, 0, '')
  }

  const text = await res.text()
  if (!res.ok) {
    throw new ApiError(`GET ${path} failed`, res.status, text)
  }

  return text ? (JSON.parse(text) as T) : (null as T)
}
