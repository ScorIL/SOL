import { Module } from '@nestjs/common'
import { AuthzModule } from '../authz/authz.module'
import { AdminPolicyGuard } from '../admin/admin-policy.guard'
import { InfraModule } from '../infra.module'
import { AuditService } from './audit.service'
import { AuditController } from './audit.controller'

@Module({
  imports: [InfraModule, AuthzModule],
  controllers: [AuditController],
  providers: [AuditService, AdminPolicyGuard],
  exports: [AuditService],
})
export class AuditModule {}
