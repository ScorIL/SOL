import { Controller, Get, UseGuards } from '@nestjs/common'
import { Req } from '@nestjs/common'
import type { Request } from 'express'
import { JwtAuthGuard } from './authn/jwt-http.guard'

@Controller()
@UseGuards(JwtAuthGuard)
export class MeController {
  @Get('/me')
  me(@Req() req: Request) {
    return { userId: req.auth?.userId, role: req.auth?.role, dataScope: req.auth?.dataScope }
  }
}
