import type { CanActivate, ExecutionContext } from '@nestjs/common'
import { Injectable, UnauthorizedException } from '@nestjs/common'
import type { Request } from 'express'
import { z } from 'zod'
import { loadEnv } from '../../env'
import type { AuthContext } from '../authz/authz.types'

const AuthSchema = z.object({
  userId: z.string().uuid(),
  role: z.enum(['customer', 'venue_owner', 'venue_staff', 'moderator']),
  dataScope: z.enum(['real', 'qa', 'dev']).optional(),
})

@Injectable()
export class DebugAuthGuard implements CanActivate {
  private readonly env = loadEnv(process.env)

  canActivate(context: ExecutionContext): boolean {
    if (!this.env.ALLOW_INSECURE_DEBUG_AUTH) {
      throw new UnauthorizedException('Debug auth is disabled')
    }

    const req = context.switchToHttp().getRequest<Request>()
    const userId = req.header('x-debug-user-id') ?? ''
    const role = req.header('x-debug-role') ?? ''
    const ds = (req.header('x-debug-data-scope') ?? '').trim() || undefined

    const auth = AuthSchema.safeParse({
      userId,
      role,
      dataScope: ds === '' ? undefined : ds,
    })
    if (!auth.success) {
      throw new UnauthorizedException('Missing/invalid debug auth headers')
    }

    ;(req as any).auth = {
      userId: auth.data.userId,
      role: auth.data.role,
      dataScope: auth.data.dataScope ?? 'real',
    } satisfies AuthContext
    return true
  }
}

declare module 'express-serve-static-core' {
  interface Request {
    auth?: AuthContext
  }
}
