import { Controller, Get, Inject, Req, UseGuards } from '@nestjs/common'
import type { Request } from 'express'
import type { AuthContext } from '../authz/authz.types'
import { JwtAuthGuard } from '../authn/jwt-http.guard'
import { AuthorizationService } from '../authz/authorization.service'
import { AdminPolicy } from './admin-policy.decorator'
import { AdminPolicyGuard } from './admin-policy.guard'

@Controller('/admin/me')
@UseGuards(JwtAuthGuard, AdminPolicyGuard)
export class AdminMeController {
  constructor(@Inject(AuthorizationService) private readonly authz: AuthorizationService) {}

  @Get('/capabilities')
  @AdminPolicy('canAccessCms')
  async capabilities(@Req() req: Request) {
    return this.authz.getAdminCapabilities(req.auth as AuthContext)
  }
}
