import { Module } from '@nestjs/common'
import { AuditModule } from '../audit/audit.module'
import { AuthzModule } from '../authz/authz.module'
import { DomainTxModule } from '../domain/domain-tx.module'
import { InfraModule } from '../infra.module'
import { LedgerModule } from '../ledger/ledger.module'
import { OrderSessionController } from './order-session.controller'
import { OrderSessionService } from './order-session.service'

@Module({
  imports: [InfraModule, AuthzModule, AuditModule, DomainTxModule, LedgerModule],
  controllers: [OrderSessionController],
  providers: [OrderSessionService],
  exports: [OrderSessionService],
})
export class OrderSessionModule {}
