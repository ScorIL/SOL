import { Module } from '@nestjs/common'
import { InfraModule } from '../infra.module'
import { DomainTxService } from './domain-tx.service'

@Module({
  imports: [InfraModule],
  providers: [DomainTxService],
  exports: [DomainTxService],
})
export class DomainTxModule {}
