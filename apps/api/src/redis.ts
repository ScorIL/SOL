import Redis from 'ioredis'
import type { Env } from './env'

export function createRedis(env: Env) {
  return new Redis({
    host: env.REDIS_HOST,
    port: env.REDIS_PORT,
    maxRetriesPerRequest: null,
  })
}
