import type { CanActivate, ExecutionContext } from '@nestjs/common'
import { Injectable, UnauthorizedException } from '@nestjs/common'
import type { Request } from 'express'
import { loadEnv } from '../../../env'
import { canonicalString } from './signature.canonical'
import { parseSignatureKeys } from './signature.keys'
import { readSignatureHeaders } from './signature-headers'
import { hmacSha256Base64Url, sha256Hex, timingSafeEqual } from './signature.util'
import type { SignatureCaller } from './signature.types'
import { createRedis } from '../../../redis'

@Injectable()
export class SignatureAuthGuard implements CanActivate {
  private readonly env = loadEnv(process.env)
  private readonly keys = parseSignatureKeys()
  private readonly redis = createRedis(this.env)

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>()

    const headers = readSignatureHeaders(req.headers as any)
    if (!headers) throw new UnauthorizedException('Missing signature headers')

    const secret = this.keys.get(headers.keyId)
    if (!secret) throw new UnauthorizedException('Unknown key id')

    const now = Math.floor(Date.now() / 1000)
    const ts = Number(headers.ts)
    const skew = Math.abs(now - ts)
    if (skew > this.env.SIGNATURE_MAX_SKEW_SECONDS) {
      throw new UnauthorizedException('Signature timestamp skew too large')
    }

    const rawBody: Buffer | undefined = (req as any).rawBody
    const computedBodySha = sha256Hex(rawBody ?? '')
    if (computedBodySha !== headers.bodySha256) {
      throw new UnauthorizedException('Body hash mismatch')
    }

    const bodySha = computedBodySha
    const pathWithQuery = req.originalUrl || req.url
    const canon = canonicalString({
      method: req.method,
      pathWithQuery,
      callerId: headers.callerId,
      keyId: headers.keyId,
      ts: headers.ts,
      nonce: headers.nonce,
      bodySha256: bodySha,
    })

    const expected = hmacSha256Base64Url(secret, canon)
    if (!timingSafeEqual(expected, headers.sig)) {
      throw new UnauthorizedException('Invalid signature')
    }

    // anti-replay: ensure nonce unique for key+ts+nonce
    const nonceKey = `sig:${headers.keyId}:${headers.ts}:${headers.nonce}`
    const ok = await this.redis.set(nonceKey, '1', 'NX', 'EX', this.env.SIGNATURE_MAX_SKEW_SECONDS * 2)
    if (ok !== 'OK') throw new UnauthorizedException('Replay detected')

    ;(req as any).caller = {
      callerId: headers.callerId,
      keyId: headers.keyId,
    } satisfies SignatureCaller

    return true
  }
}

declare module 'express-serve-static-core' {
  interface Request {
    caller?: SignatureCaller
    rawBody?: Buffer
  }
}

