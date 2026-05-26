import { Module } from '@nestjs/common'
import { AuthzModule } from '../authz/authz.module'
import { InfraModule } from '../infra.module'
import { AdminCatalogController } from './admin-catalog.controller'
import { AdminCmsAccessController } from './admin-cms-access.controller'
import { AdminDashboardController } from './admin-dashboard.controller'
import { AdminDashboardService } from './admin-dashboard.service'
import { AdminMeController } from './admin-me.controller'
import { AdminOffersController } from './admin-offers.controller'
import { AdminPolicyGuard } from './admin-policy.guard'
import { AdminService } from './admin.service'
import { AdminUsersController } from './admin-users.controller'
import { AdminVenuesController } from './admin-venues.controller'

@Module({
  imports: [InfraModule, AuthzModule],
  controllers: [
    AdminUsersController,
    AdminVenuesController,
    AdminOffersController,
    AdminCatalogController,
    AdminDashboardController,
    AdminMeController,
    AdminCmsAccessController,
  ],
  providers: [AdminPolicyGuard, AdminService, AdminDataService, AdminDashboardService],
})
export class AdminModule {}
