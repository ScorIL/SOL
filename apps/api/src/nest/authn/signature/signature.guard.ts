import type { CanActivate, ExecutionContext } from '@nestjs/common'
import { Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common'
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
    const ts = Number.parseInt(headers.ts, 10)
    if (!Number.isFinite(ts)) throw new UnauthorizedException('Invalid signature timestamp')
    const skew = Math.abs(now - ts)
    if (skew > this.env.SIGNATURE_MAX_SKEW_SECONDS) {
      throw new UnauthorizedException('Signature timestamp skew too large')
    }

    const method = req.method.toUpperCase()
    if (method !== 'GET' && method !== 'HEAD') {
      const ct = (req.header('content-type') ?? '').toLowerCase()
      if (!ct.includes('application/json')) {
        throw new UnauthorizedException('Signed requests must use application/json')
      }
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

    // anti-replay: ensure nonce unique (do not include ts to avoid replay-by-ts-variation)
    const nonceKey = `sig:${headers.keyId}:${headers.callerId}:${headers.nonce}`
    const ok = await withTimeout(
      this.redis.set(nonceKey, '1', 'EX', this.env.SIGNATURE_MAX_SKEW_SECONDS * 2, 'NX'),
      1200,
    ).catch(() => {
      throw new ServiceUnavailableException('Signature replay store unavailable')
    })
    if (ok !== 'OK') throw new UnauthorizedException('Replay detected')

    ;(req as any).caller = {
      callerId: headers.callerId,
      keyId: headers.keyId,
    } satisfies SignatureCaller

    return true
  }
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms)
    p.then(
      (v) => {
        clearTimeout(t)
        resolve(v)
      },
      (e) => {
        clearTimeout(t)
        reject(e)
      },
    )
  })
}

declare module 'express-serve-static-core' {
  interface Request {
    caller?: SignatureCaller
    rawBody?: Buffer
  }
}

