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

export async function apiGet<T>(path: string): Promise<T> {
  const jwt = await getJwt()

  const res = await fetch(`${API_BASE_URL}${path}`, {
    headers: jwt ? { authorization: `Bearer ${jwt}` } : undefined,
  })

  const text = await res.text()
  if (!res.ok) {
    throw new ApiError(`GET ${path} failed`, res.status, text)
  }

  return text ? (JSON.parse(text) as T) : (null as T)
}
