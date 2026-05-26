import { Module } from '@nestjs/common'
import type { Pool } from 'pg'
import { PG_POOL } from '../tokens'
import { LedgerService } from '../../ledger/ledger.service'
import { InfraModule } from '../infra.module'
import { AuditModule } from '../audit/audit.module'
import { DomainTxModule } from '../domain/domain-tx.module'
import { AuditService } from '../audit/audit.service'
import { createLedgerAuditWriter } from '../audit/ledger-audit.adapter'

@Module({
  imports: [InfraModule, AuditModule, DomainTxModule],
  providers: [
    {
      provide: LedgerService,
      useFactory: (pool: Pool, audit: AuditService) =>
        new LedgerService(pool, createLedgerAuditWriter(audit)),
      inject: [PG_POOL, AuditService],
    },
  ],
  exports: [LedgerService],
})
export class LedgerModule {}
