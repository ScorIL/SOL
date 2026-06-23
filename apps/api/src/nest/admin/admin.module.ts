import { Module } from '@nestjs/common'
import { JwtMintService } from '../authn/jwt-mint.service'
import { AuditModule } from '../audit/audit.module'
import { AuthzModule } from '../authz/authz.module'
import { DomainTxModule } from '../domain/domain-tx.module'
import { InfraModule } from '../infra.module'
import { AdminCatalogController } from './admin-catalog.controller'
import { AdminCmsAccessController } from './admin-cms-access.controller'
import { AdminDashboardController } from './admin-dashboard.controller'
import { AdminDashboardService } from './admin-dashboard.service'
import { AdminMeController } from './admin-me.controller'
import { AdminOffersController } from './admin-offers.controller'
import { AdminPolicyGuard } from './admin-policy.guard'
import { AdminService } from './admin.service'
import { AdminDataService } from './admin-data.service'
import { AdminUsersController } from './admin-users.controller'
import { AdminVenuesController } from './admin-venues.controller'

@Module({
  imports: [InfraModule, AuthzModule, AuditModule, DomainTxModule],
  controllers: [
    AdminUsersController,
    AdminVenuesController,
    AdminOffersController,
    AdminCatalogController,
    AdminDashboardController,
    AdminMeController,
    AdminCmsAccessController,
  ],
  providers: [
    AdminPolicyGuard,
    AdminService,
    AdminDataService,
    AdminDashboardService,
    JwtMintService,
  ],
})
export class AdminModule {}
