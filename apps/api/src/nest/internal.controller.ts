import { Controller, Get, Req, UseGuards } from '@nestjs/common'
import type { Request } from 'express'
import { SignatureAuthGuard } from './authn/signature/signature.guard'

@Controller('/internal')
export class InternalController {
  @Get('/whoami')
  @UseGuards(SignatureAuthGuard)
  async whoami(@Req() req: Request) {
    return {
      traceId: req.ctx?.traceId ?? null,
      caller: req.caller ?? null,
    }
  }
}

