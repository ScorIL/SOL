import type { CanActivate, ExecutionContext } from '@nestjs/common'
import { ForbiddenException, Inject, Injectable, UnauthorizedException } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import type { Request } from 'express'
import { AuthorizationService } from '../authz/authorization.service'
import type { AdminPolicyName } from '../authz/authorization.service'
import { ADMIN_POLICY_KEY } from './admin-policy.decorator'

@Injectable()
export class AdminPolicyGuard implements CanActivate {
  constructor(
    @Inject(AuthorizationService) private readonly authz: AuthorizationService,
    @Inject(Reflector) private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const policy = this.reflector.getAllAndOverride<AdminPolicyName | undefined>(
      ADMIN_POLICY_KEY,
      [context.getHandler(), context.getClass()],
    )
    if (!policy) return true

    const req = context.switchToHttp().getRequest<Request>()
    const auth = req.auth
    if (!auth) throw new UnauthorizedException()

    const checker = this.authz[policy]
    if (typeof checker !== 'function') {
      throw new ForbiddenException('Unknown admin policy')
    }

    const ok = await (checker as (a: typeof auth) => Promise<boolean>).call(this.authz, auth)
    if (!ok) throw new ForbiddenException()
    return true
  }
}
