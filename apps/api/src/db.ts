import { Pool } from 'pg'
import type { Env } from './env'

export function createPgPool(env: Env) {
  return new Pool({
    host: env.POSTGRES_HOST,
    port: env.POSTGRES_PORT,
    user: env.POSTGRES_USER,
    password: env.POSTGRES_PASSWORD,
    database: env.POSTGRES_DB,
  })
}
