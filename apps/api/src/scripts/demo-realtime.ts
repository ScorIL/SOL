import 'reflect-metadata'

import { execSync } from 'node:child_process'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

import { NestFactory } from '@nestjs/core'
import { io } from 'socket.io-client'
import { SignJWT } from 'jose'
import { TextEncoder } from 'node:util'

import { createPgPool } from '../db'
import { loadEnv } from '../env'
import { runMigrations } from '../migrations/migrator'
import { AppModule } from '../nest/app.module'

process.stdout.write('demo:realtime starting…\n')

async function main() {
  // Use docker-compose.test.yml defaults
  process.env.POSTGRES_PORT = process.env.POSTGRES_PORT ?? '5332'
  process.env.POSTGRES_DB = process.env.POSTGRES_DB ?? 'sol_test'
  process.env.REDIS_PORT = process.env.REDIS_PORT ?? '6379'
  // Enable debug auth for the demo flow (never do this in production).
  process.env.ALLOW_INSECURE_DEBUG_AUTH = 'true'
  // dotenvx may inject API_SERVICE_PORT=3200 from .env.shared; force a demo port by default.
  const demoApiPort = process.env.DEMO_API_PORT ?? '3201'
  process.env.API_SERVICE_PORT = demoApiPort

  const apiPort = Number(process.env.API_SERVICE_PORT)
  const baseUrl = `http://127.0.0.1:${apiPort}`

  const composeFile = path.resolve(__dirname, '../../docker-compose.test.yml')

  const skipDocker = process.env.SKIP_DOCKER === '1'
  if (!skipDocker) {
    process.stdout.write(`demo: starting docker compose via ${composeFile}\n`)
    try {
      execSync(`docker compose -f "${composeFile}" up -d`, { stdio: 'inherit' })
    } catch (e) {
      throw new Error(
        [
          'Failed to start docker compose services.',
          'Start Docker Desktop (or ensure docker daemon is running), then re-run:',
          '  yarn workspace @sol/api demo:realtime',
          '',
          'If you already run Postgres/Redis yourself, run with:',
          '  SKIP_DOCKER=1 yarn workspace @sol/api demo:realtime',
          '',
          `Original error: ${String(e)}`,
        ].join('\n'),
      )
    }
  }

  process.stdout.write('demo: connecting to postgres\n')
  const env = loadEnv(process.env)
  const pool = createPgPool(env)

  // Wait a bit for postgres container healthcheck; keep it simple for MVP.
  for (let i = 0; i < 30; i++) {
    try {
      await pool.query('SELECT 1')
      break
    } catch {
      await sleep(250)
    }
  }

  process.stdout.write('demo: running migrations\n')
  const migrationsDir = path.resolve(__dirname, '../../migrations')
  await runMigrations(pool, migrationsDir)

  // Create a demo customer.
  process.stdout.write('demo: creating demo user\n')
  const userRes = await pool.query<{ id: string }>(
    `INSERT INTO app_user(role, locale, currency) VALUES ('customer','ru','RUB') RETURNING id`,
  )
  const userId = userRes.rows[0]!.id

  if (!env.JWT_SECRET) {
    throw new Error('JWT_SECRET is required for the demo (to call JWT-protected endpoints)')
  }
  const jwtSecret = new TextEncoder().encode(env.JWT_SECRET)
  const token = await new SignJWT({ role: 'customer', sol_ds: 'real' })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime('1h')
    .setIssuer(env.JWT_ISSUER ?? 'sol')
    .setAudience(env.JWT_AUDIENCE ?? 'sol')
    .sign(jwtSecret)

  process.stdout.write(`demo: creating api app\n`)
  let app
  try {
    app = await NestFactory.create(AppModule, { logger: ['error', 'warn', 'log'] })
  } catch (e) {
    const msg = e instanceof Error ? `${e.stack ?? e.message}` : String(e)
    process.stderr.write(`demo: NestFactory.create failed\n${msg}\n`)
    throw e
  }
  process.stdout.write(`demo: listening on port ${apiPort}\n`)
  await app.listen(apiPort, '0.0.0.0')
  process.stdout.write(`demo: api is up at ${baseUrl}\n`)

  // Connect to realtime namespace and join the user room.
  process.stdout.write('demo: connecting socket.io client\n')
  const socket = io(`${baseUrl}/realtime`, {
    auth: { token },
    transports: ['websocket'],
  })

  await new Promise<void>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('socket connect timeout')), 5000)
    socket.once('connect', () => {
      clearTimeout(t)
      resolve()
    })
    socket.once('connect_error', (err) => reject(err))
  })

  const joinAck = await socket.emitWithAck('join', { room: `user:${userId}` })
  if (!joinAck?.ok) throw new Error(`join failed: ${JSON.stringify(joinAck)}`)

  process.stdout.write('demo: triggering /debug/credit and waiting for wallet_changed\n')
  const signalPromise = new Promise<any>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('did not receive wallet_changed signal')), 5000)
    socket.on('msg', (msg: any) => {
      if (msg?.kind === 'signal' && msg?.type === 'wallet_changed') {
        clearTimeout(t)
        resolve(msg)
      }
    })
  })

  // Trigger ledger + outbox write via HTTP
  const res = await fetch(`${baseUrl}/debug/credit`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: JSON.stringify({
      userId,
      currency: 'RUB',
      amountMinor: 500,
      idempotencyKey: `demo-${Date.now()}`,
    }),
  })
  if (!res.ok) throw new Error(`credit failed: ${res.status} ${await res.text()}`)

  await signalPromise

  process.stdout.write(`OK: received wallet_changed for user ${userId}\n`)

  socket.close()
  await app.close()
  await pool.end()
}

main().catch((err) => {
  const msg = err instanceof Error ? `${err.stack ?? err.message}` : String(err)
  process.stderr.write(`demo: failed\n${msg}\n`)
  process.exit(1)
})
