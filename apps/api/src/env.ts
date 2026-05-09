import path from 'node:path'
import { config as loadDotenvFile } from 'dotenv'
import { z } from 'zod'

const EnvSchema = z.object({
  API_SERVICE_PORT: z.coerce.number().int().positive().default(3200),

  POSTGRES_HOST: z.string().default('127.0.0.1'),
  POSTGRES_PORT: z.coerce.number().int().positive().default(5432),
  POSTGRES_USER: z.string().default('postgres'),
  POSTGRES_PASSWORD: z.string().default('postgres'),
  POSTGRES_DB: z.string().default('postgres'),

  REDIS_HOST: z.string().default('127.0.0.1'),
  REDIS_PORT: z.coerce.number().int().positive().default(6379),

  // JWT auth (real AuthN). For MVP we support HS256 via JWT_SECRET.
  JWT_SECRET: z.string().min(16).optional(),
  JWT_ISSUER: z.string().optional(),
  JWT_AUDIENCE: z.string().optional(),

  // Request signature auth (caller identity, server-to-server).
  // Format: comma-separated list: "kid1:base64urlsecret,kid2:base64urlsecret"
  SIGNATURE_KEYS: z.string().optional(),
  SIGNATURE_MAX_SKEW_SECONDS: z.coerce.number().int().positive().default(60),

  // Optional ceiling: rows with data_scope outside this tier prefix are never returned.
  DATA_SCOPE_CAP: z.enum(['real', 'qa', 'dev']).optional(),

  // Feature toggles: "flag_a,flag_b" or "flag_a=0,flag_b=1", or JSON {"flag_a":true}.
  FEATURE_FLAGS: z.string().optional(),

  // Development-only: allow websocket join auth via socket.handshake.auth
  ALLOW_INSECURE_DEBUG_AUTH: z.coerce.boolean().default(false),
})

export type Env = z.infer<typeof EnvSchema>

/**
 * Merge repo `.env.shared` then `apps/api/.env` into `process.env` (local overrides).
 * Nest injects env via `ConfigModule.forRoot()`; CLI scripts must call this first.
 */
export function hydrateProcessEnvFromFiles(apiPackageRootDir: string): void {
  const repoRoot = path.resolve(apiPackageRootDir, '..', '..')
  loadDotenvFile({ path: path.join(repoRoot, '.env.shared') })
  loadDotenvFile({ path: path.join(apiPackageRootDir, '.env'), override: true })
}

export function loadEnv(processEnv: NodeJS.ProcessEnv): Env {
  return EnvSchema.parse(processEnv)
}
