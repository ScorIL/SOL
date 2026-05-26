import { cookies } from 'next/headers'

export const JWT_COOKIE = 'sol.cms.jwt'

export async function getJwtFromCookie(): Promise<string | null> {
  const jar = await cookies()
  return jar.get(JWT_COOKIE)?.value ?? null
}
