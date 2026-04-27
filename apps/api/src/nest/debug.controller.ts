import { Controller, Get, Post } from '@nestjs/common'
import { money, SupportedLocales, assertIanaTimezone } from '@sol/shared'
import { RealtimeGateway } from './realtime.gateway'

@Controller('/debug')
export class DebugController {
  constructor(private readonly realtime: RealtimeGateway) {}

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
}
