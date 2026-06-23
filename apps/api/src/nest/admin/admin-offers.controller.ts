import { BadRequestException, Body, Controller, Get, Inject, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common'
import type { Request } from 'express'
import type { AuthContext } from '../authz/authz.types'
import { JwtAuthGuard } from '../authn/jwt-http.guard'
import { DataScopePolicyService } from '../features/data-scope-policy.service'
import { parseLimitOffset } from '../pagination'
import { parseOptionalOfferLimit, parseTierRules } from '../offer/offer-tier-rules'
import { AdminDataService } from './admin-data.service'
import { AdminPolicy } from './admin-policy.decorator'
import { AdminPolicyGuard } from './admin-policy.guard'

@Controller('/admin/offers')
@UseGuards(JwtAuthGuard, AdminPolicyGuard)
export class AdminOffersController {
  constructor(
    @Inject(DataScopePolicyService) private readonly dataScopePolicy: DataScopePolicyService,
    @Inject(AdminDataService) private readonly data: AdminDataService,
  ) {}

  @Get()
  @AdminPolicy('canAdminListOffers')
  async list(
    @Req() req: Request,
    @Query('venue_id') venueId?: string,
    @Query('status') status?: string,
    @Query('limit') limitRaw?: string,
    @Query('offset') offsetRaw?: string,
  ) {
    const auth = req.auth as AuthContext
    const { limit, offset } = parseLimitOffset(limitRaw, offsetRaw)
    if (status?.trim() && !['draft', 'published', 'archived'].includes(status.trim())) {
      throw new BadRequestException('invalid status')
    }
    return this.data.listOffers(this.dataScopePolicy.visibleRowScopes(auth), {
      ...(venueId?.trim() ? { venueId: venueId.trim() } : {}),
      ...(status?.trim() ? { status: status.trim() } : {}),
      limit,
      offset,
    })
  }

  @Post()
  @AdminPolicy('canAdminWriteOffers')
  async create(
    @Body()
    body: {
      venueId?: string
      title?: string
      dataScope?: string
      description?: string
      budgetTotalMinor?: number | null
      maxTotalClaims?: number | null
      tierRules?: unknown
    },
  ) {
    const venueId = body.venueId?.trim()
    const title = body.title?.trim()
    const dataScope = body.dataScope?.trim() ?? 'real'
    if (!venueId || !title) throw new BadRequestException('venueId and title required')
    if (!['real', 'qa', 'dev'].includes(dataScope)) throw new BadRequestException('invalid dataScope')
    let tierRules
    try {
      tierRules = parseTierRules(body.tierRules)
    } catch (e: unknown) {
      throw new BadRequestException(e instanceof Error ? e.message : 'invalid tierRules')
    }
    let maxTotalClaims: number | null | undefined
    try {
      maxTotalClaims = parseOptionalOfferLimit(body.maxTotalClaims, 'maxTotalClaims')
    } catch (e: unknown) {
      throw new BadRequestException(e instanceof Error ? e.message : 'invalid maxTotalClaims')
    }
    return this.data.createOffer({
      venueId,
      title,
      dataScope,
      description: body.description,
      budgetTotalMinor: body.budgetTotalMinor,
      maxTotalClaims: maxTotalClaims ?? null,
      tierRules,
    })
  }

  @Get(':id')
  @AdminPolicy('canAdminListOffers')
  async get(@Req() req: Request, @Param('id') id: string) {
    const auth = req.auth as AuthContext
    return this.data.getOffer(id, this.dataScopePolicy.visibleRowScopes(auth))
  }

  @Patch(':id')
  @AdminPolicy('canAdminWriteOffers')
  async patch(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: { title?: string; dataScope?: string },
  ) {
    const auth = req.auth as AuthContext
    if (body.dataScope !== undefined && !['real', 'qa', 'dev'].includes(body.dataScope.trim())) {
      throw new BadRequestException('invalid dataScope')
    }
    return this.data.patchOffer(id, this.dataScopePolicy.visibleRowScopes(auth), body)
  }

  @Post(':id/publish')
  @AdminPolicy('canAdminPublishOffer')
  async publish(@Req() req: Request, @Param('id') id: string) {
    const auth = req.auth as AuthContext
    return this.data.publishOffer(id, this.dataScopePolicy.visibleRowScopes(auth))
  }

  @Post(':id/archive')
  @AdminPolicy('canAdminPublishOffer')
  async archive(@Req() req: Request, @Param('id') id: string) {
    const auth = req.auth as AuthContext
    return this.data.archiveOffer(id, this.dataScopePolicy.visibleRowScopes(auth))
  }
}
