import { jwtVerify } from 'jose'
import { TextEncoder } from 'node:util'
import { z } from 'zod'
import { loadEnv } from '../../env'
import type { AuthContext } from '../authz/authz.types'

const ClaimsSchema = z.object({
  sub: z.string().uuid(),
  role: z.enum(['customer', 'venue_owner', 'venue_staff', 'moderator']),
  sol_ds: z.enum(['real', 'qa', 'dev']).optional(),
})

export async function verifyJwtToAuthContext(token: string): Promise<AuthContext> {
  const env = loadEnv(process.env)
  if (!env.JWT_SECRET) {
    throw new Error('JWT auth is not configured (JWT_SECRET missing)')
  }

  const secret = new TextEncoder().encode(env.JWT_SECRET)
  const options: Parameters<typeof jwtVerify>[2] = {}
  if (env.JWT_ISSUER) options.issuer = env.JWT_ISSUER
  if (env.JWT_AUDIENCE) options.audience = env.JWT_AUDIENCE

  const { payload } = await jwtVerify(token, secret, options)

  const parsed = ClaimsSchema.parse(payload)
  return {
    userId: parsed.sub,
    role: parsed.role,
    dataScope: parsed.sol_ds ?? 'real',
  }
}

export function getBearerTokenFromAuthHeader(v: string | undefined | null): string | null {
  if (!v) return null
  const s = v.trim()
  if (!s.toLowerCase().startsWith('bearer ')) return null
  return s.slice('bearer '.length).trim() || null
}
