import 'reflect-metadata'

import path from 'node:path'
import { createPgPool } from '../db'
import { hydrateProcessEnvFromFiles, loadEnv } from '../env'
import { runMigrations } from '../migrations/migrator'

async function main() {
  hydrateProcessEnvFromFiles(path.join(__dirname, '../..'))
  const env = loadEnv(process.env)
  const pool = createPgPool(env)

  const migrationsDir = path.resolve(__dirname, '../../migrations')
  await runMigrations(pool, migrationsDir)

  await pool.end()
  // eslint-disable-next-line no-console
  console.log('Migrations applied.')
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err)
  process.exit(1)
})
