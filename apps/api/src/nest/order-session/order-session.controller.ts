import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  NotFoundException,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common'
import type { Request } from 'express'
import { JwtAuthGuard } from '../authn/jwt-http.guard'
import type { AuthContext } from '../authz/authz.types'
import { OrderSessionAccessGuard } from '../authz/authz-http.guards'
import { OrderSessionService } from './order-session.service'

@Controller('/order-sessions')
@UseGuards(JwtAuthGuard)
export class OrderSessionController {
  constructor(@Inject(OrderSessionService) private readonly orders: OrderSessionService) {}

  @Post()
  async create(@Req() req: Request, @Body() body: { offerClaimId?: string }) {
    const offerClaimId = body.offerClaimId?.trim()
    if (!offerClaimId) {
      throw new BadRequestException(
        'offerClaimId required — claim a published offer first, then activate',
      )
    }
    const auth = req.auth as AuthContext
    return this.orders.createFromOfferClaim(auth, offerClaimId)
  }

  @Get('/:orderSessionId')
  @UseGuards(OrderSessionAccessGuard)
  async getOrderSession(@Req() req: Request, @Param('orderSessionId') orderSessionId: string) {
    const auth = req.auth as AuthContext
    const row = await this.orders.getById(auth, orderSessionId)
    if (!row) throw new NotFoundException()
    return row
  }

  @Post('/:orderSessionId/confirm')
  @UseGuards(OrderSessionAccessGuard)
  async confirm(@Req() req: Request, @Param('orderSessionId') orderSessionId: string) {
    const auth = req.auth as AuthContext
    return this.orders.confirm(auth, orderSessionId)
  }

  @Post('/:orderSessionId/cancel')
  @UseGuards(OrderSessionAccessGuard)
  async cancel(@Req() req: Request, @Param('orderSessionId') orderSessionId: string) {
    const auth = req.auth as AuthContext
    return this.orders.cancel(auth, orderSessionId)
  }
}
