import path from 'node:path'
import { SignJWT } from 'jose'
import { TextEncoder } from 'node:util'
import { createPgPool } from '../db'
import { hydrateProcessEnvFromFiles, loadEnv } from '../env'

/** Dev helper: ensure a CMS dev_admin exists and print a JWT for CMS login. */
async function main() {
  hydrateProcessEnvFromFiles(path.join(__dirname, '../..'))
  const env = loadEnv(process.env)
  if (!env.JWT_SECRET) throw new Error('JWT_SECRET is required')

  const pool = createPgPool(env)

  let userId: string
  const existing = await pool.query<{ id: string }>(
    `SELECT u.id FROM app_user u
     JOIN cms_user_access a ON a.user_id = u.id AND a.enabled = true
     JOIN cms_user_role r ON r.user_id = u.id AND r.role_id = 'dev_admin'
     ORDER BY u.created_at LIMIT 1`,
  )

  if (existing.rows[0]?.id) {
    userId = existing.rows[0].id
    process.stderr.write(`Using existing CMS dev_admin user ${userId}\n`)
  } else {
    const created = await pool.query<{ id: string }>(
      `INSERT INTO app_user(role, locale, currency) VALUES ('moderator','ru','RUB') RETURNING id`,
    )
    userId = created.rows[0]!.id
    await pool.query(
      `INSERT INTO cms_user_access(user_id, enabled) VALUES ($1, true)
       ON CONFLICT (user_id) DO UPDATE SET enabled = true`,
      [userId],
    )
    await pool.query(`DELETE FROM cms_user_role WHERE user_id = $1`, [userId])
    await pool.query(
      `INSERT INTO cms_user_role(user_id, role_id) VALUES ($1, 'dev_admin')`,
      [userId],
    )
    process.stderr.write(`Created CMS dev_admin user ${userId}\n`)
  }

  const secret = new TextEncoder().encode(env.JWT_SECRET)
  const jwt = await new SignJWT({ role: 'moderator' })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime('7d')
    .setIssuer(env.JWT_ISSUER ?? 'sol')
    .setAudience(env.JWT_AUDIENCE ?? 'sol')
    .sign(secret)

  process.stderr.write('Paste this token at http://localhost:8280/login\n\n')
  process.stdout.write(jwt + '\n')
  await pool.end()
}

main().catch((err) => {
  const msg = err instanceof Error ? `${err.stack ?? err.message}` : String(err)
  process.stderr.write(msg + '\n')
  process.exit(1)
})
