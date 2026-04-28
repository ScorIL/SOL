import { Module } from '@nestjs/common'
import type { Pool } from 'pg'
import { createPgPool } from '../db'
import { loadEnv } from '../env'
import { PG_POOL } from './tokens'

@Module({
  providers: [
    {
      provide: PG_POOL,
      useFactory: (): Pool => {
        const env = loadEnv(process.env)
        return createPgPool(env)
      },
    },
  ],
  exports: [PG_POOL],
})
export class InfraModule {}

