import { Module } from '@nestjs/common'
import type { Pool } from 'pg'
import { PG_POOL } from '../tokens'
import { LedgerService } from '../../ledger/ledger.service'
import { InfraModule } from '../infra.module'

@Module({
  imports: [InfraModule],
  providers: [
    {
      provide: LedgerService,
      useFactory: (pool: Pool) => new LedgerService(pool),
      inject: [PG_POOL],
    },
  ],
  exports: [LedgerService],
})
export class LedgerModule {}
