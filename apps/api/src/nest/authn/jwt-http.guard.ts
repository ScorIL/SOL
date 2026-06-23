import type { CanActivate, ExecutionContext } from '@nestjs/common'
import { Inject, Injectable, UnauthorizedException } from '@nestjs/common'
import type { Request } from 'express'
import type { Pool } from 'pg'
import type { AuthContext } from '../authz/authz.types'
import { PG_POOL } from '../tokens'
import { getBearerTokenFromAuthHeader, verifyJwtToAuthContext } from './jwt'

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>()
    const token = getBearerTokenFromAuthHeader(req.header('authorization'))
    if (!token) throw new UnauthorizedException('Missing bearer token')

    try {
      const auth = await verifyJwtToAuthContext(token)
      const exists = await this.pool.query<{ ok: boolean }>(
        `SELECT EXISTS(SELECT 1 FROM app_user WHERE id = $1) AS ok`,
        [auth.userId],
      )
      if (!exists.rows[0]?.ok) {
        throw new UnauthorizedException(
          'JWT user is not registered (stale token?). Run `yarn seed:dev` and paste a fresh customer token in the client app.',
        )
      }
      ;(req as any).auth = auth satisfies AuthContext
      return true
    } catch (e) {
      if (e instanceof UnauthorizedException) throw e
      throw new UnauthorizedException('Invalid token')
    }
  }
}
