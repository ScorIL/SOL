import 'reflect-metadata'

import { NestFactory } from '@nestjs/core'
import { AppModule } from './nest/app.module'
import type { Env } from './env'
import { loadEnv } from './env'

async function bootstrap() {
  const env: Env = loadEnv(process.env)

  const app = await NestFactory.create(AppModule, {
    logger: ['log', 'error', 'warn', 'debug', 'verbose'],
  })

  await app.listen(env.API_SERVICE_PORT, '0.0.0.0')
}

bootstrap().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err)
  process.exit(1)
})
