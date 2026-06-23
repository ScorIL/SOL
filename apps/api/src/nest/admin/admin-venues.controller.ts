import { BadRequestException, Body, Controller, Get, Inject, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common'
import type { Request } from 'express'
import type { AuthContext } from '../authz/authz.types'
import { JwtAuthGuard } from '../authn/jwt-http.guard'
import { DataScopePolicyService } from '../features/data-scope-policy.service'
import { parseLimitOffset } from '../pagination'
import { AdminDataService } from './admin-data.service'
import { AdminPolicy } from './admin-policy.decorator'
import { AdminPolicyGuard } from './admin-policy.guard'

@Controller('/admin/venues')
@UseGuards(JwtAuthGuard, AdminPolicyGuard)
export class AdminVenuesController {
  constructor(
    @Inject(DataScopePolicyService) private readonly dataScopePolicy: DataScopePolicyService,
    @Inject(AdminDataService) private readonly data: AdminDataService,
  ) {}

  @Get()
  @AdminPolicy('canAdminListVenues')
  async list(@Req() req: Request, @Query('limit') limitRaw?: string, @Query('offset') offsetRaw?: string) {
    const auth = req.auth as AuthContext
    const { limit, offset } = parseLimitOffset(limitRaw, offsetRaw)
    return this.data.listVenues(this.dataScopePolicy.visibleRowScopes(auth), limit, offset)
  }

  @Post()
  @AdminPolicy('canAdminWriteVenues')
  async create(
    @Body()
    body: { ownerUserId?: string; name?: string; timezone?: string; currency?: string; dataScope?: string },
  ) {
    const ownerUserId = body.ownerUserId?.trim()
    const name = body.name?.trim()
    const timezone = body.timezone?.trim()
    const currency = body.currency?.trim()?.toUpperCase()
    const dataScope = body.dataScope?.trim() ?? 'real'
    if (!ownerUserId || !name || !timezone || !currency) {
      throw new BadRequestException('ownerUserId, name, timezone, currency required')
    }
    if (!['real', 'qa', 'dev'].includes(dataScope)) throw new BadRequestException('invalid dataScope')
    return this.data.createVenue({ ownerUserId, name, timezone, currency, dataScope })
  }

  @Get(':id/staff')
  @AdminPolicy('canAdminListVenues')
  async listStaff(@Req() req: Request, @Param('id') id: string) {
    const auth = req.auth as AuthContext
    const staff = await this.data.listVenueStaff(id, this.dataScopePolicy.visibleRowScopes(auth))
    return { staff }
  }

  @Get(':id')
  @AdminPolicy('canAdminListVenues')
  async get(@Req() req: Request, @Param('id') id: string) {
    const auth = req.auth as AuthContext
    return this.data.getVenue(id, this.dataScopePolicy.visibleRowScopes(auth))
  }

  @Patch(':id')
  @AdminPolicy('canAdminWriteVenues')
  async patch(
    @Req() req: Request,
    @Param('id') id: string,
    @Body()
    body: { ownerUserId?: string; name?: string; timezone?: string; currency?: string; dataScope?: string },
  ) {
    const auth = req.auth as AuthContext
    if (body.dataScope !== undefined && !['real', 'qa', 'dev'].includes(body.dataScope.trim())) {
      throw new BadRequestException('invalid dataScope')
    }
    return this.data.patchVenue(id, this.dataScopePolicy.visibleRowScopes(auth), body)
  }
}
