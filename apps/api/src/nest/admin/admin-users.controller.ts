import { BadRequestException, Body, Controller, Get, Inject, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common'
import type { Request } from 'express'
import type { AuthContext } from '../authz/authz.types'
import { JwtAuthGuard } from '../authn/jwt-http.guard'
import { DataScopePolicyService } from '../features/data-scope-policy.service'
import { parseLimitOffset } from '../pagination'
import { JwtMintService } from '../authn/jwt-mint.service'
import type { UserRole } from '../authz/authz.types'
import { AdminDataService } from './admin-data.service'
import { AdminPolicy } from './admin-policy.decorator'
import { AdminPolicyGuard } from './admin-policy.guard'

@Controller('/admin/users')
@UseGuards(JwtAuthGuard, AdminPolicyGuard)
export class AdminUsersController {
  constructor(
    @Inject(DataScopePolicyService) private readonly dataScopePolicy: DataScopePolicyService,
    @Inject(AdminDataService) private readonly data: AdminDataService,
    @Inject(JwtMintService) private readonly jwtMint: JwtMintService,
  ) {}

  @Get()
  @AdminPolicy('canAdminListUsers')
  async list(
    @Req() req: Request,
    @Query('role') role?: string,
    @Query('data_scope') dataScope?: string,
    @Query('limit') limitRaw?: string,
    @Query('offset') offsetRaw?: string,
  ) {
    const auth = req.auth as AuthContext
    const { limit, offset } = parseLimitOffset(limitRaw, offsetRaw)
    return this.data.listUsers(this.dataScopePolicy.visibleRowScopes(auth), {
      ...(role?.trim() ? { role: role.trim() } : {}),
      ...(dataScope?.trim() ? { dataScope: dataScope.trim() } : {}),
      limit,
      offset,
    })
  }

  @Post()
  @AdminPolicy('canAdminWriteUsers')
  async create(
    @Body() body: { role?: string; locale?: string; currency?: string; dataScope?: string },
  ) {
    const role = body.role?.trim()
    const locale = body.locale?.trim()
    const currency = body.currency?.trim()?.toUpperCase()
    const dataScope = body.dataScope?.trim() ?? 'real'
    if (!role || !locale || !currency) throw new BadRequestException('role, locale, currency required')
    if (!['customer', 'venue_owner', 'venue_staff', 'moderator'].includes(role)) {
      throw new BadRequestException('invalid role')
    }
    if (!['real', 'qa', 'dev'].includes(dataScope)) throw new BadRequestException('invalid dataScope')
    return this.data.createUser({ role, locale, currency, dataScope })
  }

  @Post(':id/mint-jwt')
  @AdminPolicy('canAdminMintJwt')
  async mintJwt(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: { role?: string; dataScope?: string },
  ) {
    const auth = req.auth as AuthContext
    const user = await this.data.getUser(id, this.dataScopePolicy.visibleRowScopes(auth))
    const role = (body.role?.trim() ?? user.role) as UserRole
    if (!['customer', 'venue_owner', 'venue_staff', 'moderator'].includes(role)) {
      throw new BadRequestException('invalid role')
    }
    const dataScope = (body.dataScope?.trim() ?? user.dataScope) as 'real' | 'qa' | 'dev'
    if (!['real', 'qa', 'dev'].includes(dataScope)) {
      throw new BadRequestException('invalid dataScope')
    }
    return this.jwtMint.mint({ userId: id, role, dataScope })
  }

  @Get(':id')
  @AdminPolicy('canAdminListUsers')
  async get(@Req() req: Request, @Param('id') id: string) {
    const auth = req.auth as AuthContext
    return this.data.getUser(id, this.dataScopePolicy.visibleRowScopes(auth))
  }

  @Patch(':id')
  @AdminPolicy('canAdminWriteUsers')
  async patch(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: { role?: string; locale?: string; currency?: string; dataScope?: string },
  ) {
    const auth = req.auth as AuthContext
    if (body.role !== undefined && !['customer', 'venue_owner', 'venue_staff', 'moderator'].includes(body.role.trim())) {
      throw new BadRequestException('invalid role')
    }
    if (body.dataScope !== undefined && !['real', 'qa', 'dev'].includes(body.dataScope.trim())) {
      throw new BadRequestException('invalid dataScope')
    }
    return this.data.patchUser(id, this.dataScopePolicy.visibleRowScopes(auth), body)
  }
}
