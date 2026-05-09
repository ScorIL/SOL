import path from 'node:path'
import { SignJWT } from 'jose'
import { TextEncoder } from 'node:util'
import { hydrateProcessEnvFromFiles, loadEnv } from '../env'
import type { UserRole } from '../nest/authz/authz.types'

function arg(name: string): string | null {
  const idx = process.argv.indexOf(`--${name}`)
  if (idx === -1) return null
  return process.argv[idx + 1] ?? null
}

async function main() {
  hydrateProcessEnvFromFiles(path.join(__dirname, '../..'))
  const env = loadEnv(process.env)
  if (!env.JWT_SECRET) {
    throw new Error('JWT_SECRET is required to mint tokens')
  }

  const userId = arg('userId')
  const role = arg('role') as UserRole | null
  const dataScope = arg('dataScope') as 'real' | 'qa' | 'dev' | null

  if (!userId) throw new Error('Missing --userId <uuid>')
  if (!role) throw new Error('Missing --role <customer|venue_owner|venue_staff|moderator>')

  const secret = new TextEncoder().encode(env.JWT_SECRET)

  const payload: Record<string, unknown> = { role }
  if (dataScope) payload.sol_ds = dataScope

  const jwt = await new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime('7d')
    .setIssuer(env.JWT_ISSUER ?? 'sol')
    .setAudience(env.JWT_AUDIENCE ?? 'sol')
    .sign(secret)

  process.stdout.write(jwt + '\n')
}

main().catch((err) => {
  const msg = err instanceof Error ? `${err.stack ?? err.message}` : String(err)
  process.stderr.write(msg + '\n')
  process.exit(1)
})
