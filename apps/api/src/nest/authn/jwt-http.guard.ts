import type { CanActivate, ExecutionContext } from '@nestjs/common'
import { Injectable, UnauthorizedException } from '@nestjs/common'
import type { Request } from 'express'
import type { AuthContext } from '../authz/authz.types'
import { getBearerTokenFromAuthHeader, verifyJwtToAuthContext } from './jwt'

@Injectable()
export class JwtAuthGuard implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>()
    const token = getBearerTokenFromAuthHeader(req.header('authorization'))
    if (!token) throw new UnauthorizedException('Missing bearer token')

    try {
      const auth = await verifyJwtToAuthContext(token)
      ;(req as any).auth = auth satisfies AuthContext
      return true
    } catch (e) {
      throw new UnauthorizedException('Invalid token')
    }
  }
}
