import path from 'node:path'
import { CmsRoleIds, type CmsRoleId } from '@sol/shared'
import { createPgPool } from '../db'
import { hydrateProcessEnvFromFiles, loadEnv } from '../env'

function arg(name: string): string | null {
  const idx = process.argv.indexOf(`--${name}`)
  if (idx === -1) return null
  return process.argv[idx + 1] ?? null
}

async function main() {
  hydrateProcessEnvFromFiles(path.join(__dirname, '../..'))
  const env = loadEnv(process.env)
  const pool = createPgPool(env)

  const userId = arg('userId')
  const cmsRole = (arg('cmsRole') ?? 'dev_admin') as CmsRoleId

  if (!userId) {
    throw new Error(`Missing --userId <uuid>

Usage:
  yarn workspace @sol/api cms:grant --userId <uuid> [--cmsRole reader|support|dev_admin]

Example:
  yarn workspace @sol/api cms:grant --userId $(psql ... -t -c "SELECT id FROM app_user LIMIT 1")
`)
  }

  if (!CmsRoleIds.includes(cmsRole)) {
    throw new Error(`Invalid --cmsRole. Must be one of: ${CmsRoleIds.join(', ')}`)
  }

  const user = await pool.query<{ id: string }>(`SELECT id FROM app_user WHERE id = $1`, [userId])
  if (user.rows.length === 0) {
    throw new Error(`No app_user with id ${userId}. Create one first (see DEV_ONBOARDING.md).`)
  }

  await pool.query('BEGIN')
  try {
    await pool.query(
      `
        INSERT INTO cms_user_access(user_id, enabled, updated_at)
        VALUES ($1, true, now())
        ON CONFLICT (user_id) DO UPDATE SET enabled = true, updated_at = now()
      `,
      [userId],
    )
    await pool.query(`DELETE FROM cms_user_role WHERE user_id = $1`, [userId])
    await pool.query(`INSERT INTO cms_user_role(user_id, role_id) VALUES ($1, $2)`, [
      userId,
      cmsRole,
    ])
    await pool.query('COMMIT')
  } catch (e) {
    await pool.query('ROLLBACK')
    throw e
  }

  process.stderr.write(`Granted CMS role "${cmsRole}" to user ${userId}\n`)
  process.stderr.write(`Mint JWT: yarn workspace @sol/api mint:jwt --userId ${userId} --role customer\n`)
  await pool.end()
}

main().catch((err) => {
  const msg = err instanceof Error ? `${err.stack ?? err.message}` : String(err)
  process.stderr.write(msg + '\n')
  process.exit(1)
})
