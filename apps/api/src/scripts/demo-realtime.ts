import 'reflect-metadata'

import { execSync } from 'node:child_process'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

import { NestFactory } from '@nestjs/core'
import { io } from 'socket.io-client'

import { createPgPool } from '../db'
import { loadEnv } from '../env'
import { runMigrations } from '../migrations/migrator'
import { AppModule } from '../nest/app.module'

async function main() {
  // Use docker-compose.test.yml defaults
  process.env.POSTGRES_PORT = process.env.POSTGRES_PORT ?? '5332'
  process.env.POSTGRES_DB = process.env.POSTGRES_DB ?? 'sol_test'
  process.env.REDIS_PORT = process.env.REDIS_PORT ?? '6379'
  process.env.API_SERVICE_PORT = process.env.API_SERVICE_PORT ?? '3201'

  const apiPort = Number(process.env.API_SERVICE_PORT)
  const baseUrl = `http://127.0.0.1:${apiPort}`

  const composeFile = path.resolve(__dirname, '../../docker-compose.test.yml')

  const skipDocker = process.env.SKIP_DOCKER === '1'
  if (!skipDocker) {
    try {
      execSync(`docker compose -f "${composeFile}" up -d`, { stdio: 'inherit' })
    } catch (e) {
      throw new Error(
        [
          'Failed to start docker compose services.',
          'Start Docker Desktop (or ensure docker daemon is running), then re-run:',
          '  pnpm -C apps/api demo:realtime',
          '',
          'If you already run Postgres/Redis yourself, run with:',
          '  SKIP_DOCKER=1 pnpm -C apps/api demo:realtime',
          '',
          `Original error: ${String(e)}`,
        ].join('\n'),
      )
    }
  }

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

  const migrationsDir = path.resolve(__dirname, '../../migrations')
  await runMigrations(pool, migrationsDir)

  // Create a demo customer.
  const userRes = await pool.query<{ id: string }>(
    `INSERT INTO app_user(role, locale, currency) VALUES ('customer','ru','RUB') RETURNING id`,
  )
  const userId = userRes.rows[0]!.id

  const app = await NestFactory.create(AppModule, { logger: false })
  await app.listen(apiPort, '0.0.0.0')

  // Connect to realtime namespace and join the user room.
  const socket = io(`${baseUrl}/realtime`, {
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
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      userId,
      currency: 'RUB',
      amountMinor: 500,
      idempotencyKey: `demo-${Date.now()}`,
    }),
  })
  if (!res.ok) throw new Error(`credit failed: ${res.status} ${await res.text()}`)

  await signalPromise

  // eslint-disable-next-line no-console
  console.log(`OK: received wallet_changed for user ${userId}`)

  socket.close()
  await app.close()
  await pool.end()
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err)
  process.exit(1)
})
