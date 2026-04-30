import Redis from 'ioredis'
import type { Env } from './env'

export function createRedis(env: Env) {
  return new Redis({
    host: env.REDIS_HOST,
    port: env.REDIS_PORT,
    // Fail fast: auth guards and workers should not hang requests on Redis outages.
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    connectTimeout: 1000,
    commandTimeout: 1000,
  })
}
