import type { CanActivate, ExecutionContext } from '@nestjs/common'
import { Inject, Injectable } from '@nestjs/common'
import type { Request } from 'express'
import { AuthorizationService } from './authorization.service'

@Injectable()
export class VenueAccessGuard implements CanActivate {
  constructor(@Inject(AuthorizationService) private readonly authz: AuthorizationService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>()
    const auth = req.auth
    if (!auth) return false
    const venueId = String(req.params['venueId'] ?? '')
    return await this.authz.canAccessVenue(auth, venueId)
  }
}

@Injectable()
export class OrderSessionAccessGuard implements CanActivate {
  constructor(@Inject(AuthorizationService) private readonly authz: AuthorizationService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>()
    const auth = req.auth
    if (!auth) return false
    const orderSessionId = String(req.params['orderSessionId'] ?? '')
    return await this.authz.canAccessOrderSession(auth, orderSessionId)
  }
}
