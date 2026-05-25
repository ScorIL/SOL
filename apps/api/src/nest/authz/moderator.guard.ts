import type { CanActivate, ExecutionContext } from '@nestjs/common'
import { ForbiddenException, Injectable } from '@nestjs/common'
import type { Request } from 'express'

@Injectable()
export class ModeratorGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>()
    const auth = req.auth
    if (!auth || auth.role !== 'moderator') {
      throw new ForbiddenException('Moderator role required')
    }
    return true
  }
}
