import type { Pool } from 'pg'
import type { CmsGrantKey } from '@sol/shared'

const GRANT_SET = new Set<string>([
  'dashboard:read',
  'users:read',
  'users:write',
  'audit:read',
  'venues:read',
  'venues:write',
  'offers:read',
  'offers:write',
  'offers:publish',
  'catalog:read',
  'catalog:write',
  'orders:read',
  'wallet:read',
  'dashboard:widget:outbox_pending',
  'dashboard:widget:feature_flags_enabled',
  'cms:access:manage',
  'jwt:mint',
])

export function isCmsGrantKey(v: string): v is CmsGrantKey {
  return GRANT_SET.has(v)
}

export async function resolveCmsGrants(pool: Pool, userId: string): Promise<Set<string> | null> {
  const access = await pool.query<{ enabled: boolean }>(
    `SELECT enabled FROM cms_user_access WHERE user_id = $1`,
    [userId],
  )
  if (access.rows.length === 0 || !access.rows[0]!.enabled) return null

  const rolePerms = await pool.query<{ permission: string }>(
    `
      SELECT DISTINCT rp.permission
      FROM cms_user_role ur
      JOIN cms_role_permission rp ON rp.role_id = ur.role_id
      WHERE ur.user_id = $1
    `,
    [userId],
  )

  const overrides = await pool.query<{ permission: string; effect: string }>(
    `SELECT permission, effect FROM cms_user_permission WHERE user_id = $1`,
    [userId],
  )

  const grants = new Set<string>()
  for (const row of rolePerms.rows) {
    if (isCmsGrantKey(row.permission)) grants.add(row.permission)
  }
  for (const row of overrides.rows) {
    if (!isCmsGrantKey(row.permission)) continue
    if (row.effect === 'allow') grants.add(row.permission)
    else grants.delete(row.permission)
  }
  return grants
}

export function hasGrant(grants: Set<string> | null, key: CmsGrantKey): boolean {
  if (!grants) return false
  return grants.has(key)
}

export function hasAllGrants(grants: Set<string> | null, keys: readonly CmsGrantKey[]): boolean {
  if (!grants) return false
  return keys.every((k) => grants.has(k))
}
