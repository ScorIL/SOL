import { Body, Controller, Get, Post } from '@nestjs/common'
import { money, SupportedLocales, assertIanaTimezone } from '@sol/shared'
import { RealtimeGateway } from './realtime.gateway'
import { LedgerService } from '../ledger/ledger.service'
import { z } from 'zod'

@Controller('/debug')
export class DebugController {
  constructor(
    private readonly realtime: RealtimeGateway,
    private readonly ledger: LedgerService,
  ) {}

  @Get('/shared')
  shared() {
    assertIanaTimezone('Europe/Moscow')
    return {
      locales: SupportedLocales,
      sampleMoney: money(19900, 'RUB'),
    }
  }

  @Post('/signal')
  signal() {
    this.realtime.emitSignalToUser('demo', { type: 'wallet_changed' })
    this.realtime.emitOrderSessionSnapshot('os_demo', { status: 'CONFIRMED' })
    return { ok: true }
  }

  @Post('/credit')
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
