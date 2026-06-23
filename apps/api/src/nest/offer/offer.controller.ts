import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common'
import type { Request } from 'express'
import { JwtAuthGuard } from '../authn/jwt-http.guard'
import type { AuthContext } from '../authz/authz.types'
import { parseLimitOffset } from '../pagination'
import { OfferDiscoveryService } from './offer-discovery.service'
import { parseOptionalOfferLimit, parseTierRules } from './offer-tier-rules'
import { OfferClaimService } from './offer-claim.service'
import { VenueOfferService } from './venue-offer.service'

@Controller()
@UseGuards(JwtAuthGuard)
export class OfferController {
  constructor(
    @Inject(VenueOfferService) private readonly venueOffers: VenueOfferService,
    @Inject(OfferClaimService) private readonly claims: OfferClaimService,
    @Inject(OfferDiscoveryService) private readonly discovery: OfferDiscoveryService,
  ) {}

  @Get('/offers')
  async discover(
    @Req() req: Request,
    @Query('limit') limitRaw?: string,
    @Query('offset') offsetRaw?: string,
    @Query('timezone') timezone?: string,
    @Query('openNow') openNowRaw?: string,
  ) {
    const auth = req.auth as AuthContext
    const { limit, offset } = parseLimitOffset(limitRaw, offsetRaw)
    const openNow = openNowRaw === 'true' || openNowRaw === '1'
    return this.discovery.listPublished(auth, { limit, offset, timezone, openNow })
  }

  @Post('/venues/:venueId/offers')
  async createOffer(
    @Req() req: Request,
    @Param('venueId') venueId: string,
    @Body()
    body: {
      title?: string
      description?: string
      budgetTotalMinor?: number | null
      maxTotalClaims?: number | null
      tierRules?: unknown
    },
  ) {
    const title = body.title?.trim()
    if (!title) throw new BadRequestException('title required')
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
    const auth = req.auth as AuthContext
    return this.venueOffers.createDraft(auth, venueId, {
      title,
      description: body.description,
      budgetTotalMinor: body.budgetTotalMinor,
      maxTotalClaims: maxTotalClaims ?? null,
      tierRules,
    })
  }

  @Post('/offers/:offerId/publish')
  async publish(@Req() req: Request, @Param('offerId') offerId: string) {
    const auth = req.auth as AuthContext
    return this.venueOffers.publish(auth, offerId)
  }

  @Post('/offers/:offerId/claims')
  async claim(@Req() req: Request, @Param('offerId') offerId: string) {
    const auth = req.auth as AuthContext
    return this.claims.claim(auth, offerId)
  }

  @Post('/offer-claims/:claimId/activate')
  async activate(@Req() req: Request, @Param('claimId') claimId: string) {
    const auth = req.auth as AuthContext
    return this.claims.activate(auth, claimId)
  }

  @Post('/offer-claims/:claimId/cancel')
  async cancelClaim(@Req() req: Request, @Param('claimId') claimId: string) {
    const auth = req.auth as AuthContext
    return this.claims.cancel(auth, claimId)
  }
}
