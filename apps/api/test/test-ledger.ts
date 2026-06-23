import { AuditService } from '../src/nest/audit/audit.service'
import { createLedgerAuditWriter } from '../src/nest/audit/ledger-audit.adapter'
import { LedgerService } from '../src/ledger/ledger.service'
import type { Pool } from 'pg'

export function testLedgerService(pool: Pool): LedgerService {
  const audit = new AuditService(pool)
  return new LedgerService(pool, createLedgerAuditWriter(audit))
}
