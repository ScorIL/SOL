import { Body, Controller, Get, Inject, Post, UseGuards } from '@nestjs/common'
import { money, SupportedLocales, assertIanaTimezone } from '@sol/shared'
import { LedgerService } from '../ledger/ledger.service'
import { z } from 'zod'
import { JwtAuthGuard } from './authn/jwt-http.guard'

@Controller('/debug')
export class DebugController {
  constructor(@Inject(LedgerService) private readonly ledger: LedgerService) {}

  @Get('/shared')
  shared() {
    assertIanaTimezone('Europe/Moscow')
    return {
      locales: SupportedLocales,
      sampleMoney: money(19900, 'RUB'),
    }
  }

  @Post('/credit')
  @UseGuards(JwtAuthGuard)
  async credit(@Body() body: unknown) {
    const schema = z.object({
      userId: z.string().uuid(),
      currency: z.string().length(3),
      amountMinor: z.number().int(),
      idempotencyKey: z.string().min(1),
    })
    const parsed = schema.parse(body)

    const res = await this.ledger.creditBonus(parsed)
    return {
      ledgerId: res.ledger.id,
      outboxId: res.outbox.id,
      outboxStatus: res.outbox.status,
    }
  }
}
