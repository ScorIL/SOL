import type { CanActivate, ExecutionContext } from '@nestjs/common'
import { Injectable, UnauthorizedException } from '@nestjs/common'
import type { Request } from 'express'
import { z } from 'zod'
import { loadEnv } from '../../env'
import type { AuthContext } from '../authz/authz.types'

const AuthSchema = z.object({
  userId: z.string().uuid(),
  role: z.enum(['customer', 'venue_owner', 'venue_staff', 'moderator']),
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

    const auth = AuthSchema.safeParse({ userId, role })
    if (!auth.success) {
      throw new UnauthorizedException('Missing/invalid debug auth headers')
    }

    ;(req as any).auth = auth.data satisfies AuthContext
    return true
  }
}

declare module 'express-serve-static-core' {
  interface Request {
    auth?: AuthContext
  }
}
