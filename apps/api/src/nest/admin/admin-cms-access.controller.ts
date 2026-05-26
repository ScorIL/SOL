import { Body, Controller, Get, Inject, Param, Patch, UseGuards } from '@nestjs/common'
import { JwtAuthGuard } from '../authn/jwt-http.guard'
import { AuthorizationService } from '../authz/authorization.service'
import { PostgresAuthorizationService } from '../authz/postgres-authorization.service'
import { AdminDataService } from './admin-data.service'
import { AdminPolicy } from './admin-policy.decorator'
import { AdminPolicyGuard } from './admin-policy.guard'
import { AdminService } from './admin.service'

@Controller('/admin/cms-access')
@UseGuards(JwtAuthGuard, AdminPolicyGuard)
export class AdminCmsAccessController {
  constructor(
    @Inject(AdminService) private readonly admin: AdminService,
    @Inject(AdminDataService) private readonly data: AdminDataService,
    @Inject(AuthorizationService) private readonly authz: AuthorizationService,
  ) {}

  @Get(':userId')
  @AdminPolicy('canManageCmsAccess')
  async get(@Param('userId') userId: string) {
    await this.admin.assertUserExists(userId)
    return this.data.loadCmsAccess(userId)
  }

  @Patch(':userId')
  @AdminPolicy('canManageCmsAccess')
  async patch(
    @Param('userId') userId: string,
    @Body()
    body: {
      enabled?: boolean
      roles?: string[]
      permissionOverrides?: Readonly<{ permission: string; effect: 'allow' | 'deny' }>[]
    },
  ) {
    await this.admin.assertUserExists(userId)
    const result = await this.data.patchCmsAccess(userId, body)
    const pgAuthz = this.authz as PostgresAuthorizationService
    if (typeof pgAuthz.invalidateCmsGrantCache === 'function') {
      pgAuthz.invalidateCmsGrantCache(userId)
    }
    return result
  }
}
