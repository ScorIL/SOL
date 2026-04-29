import type { Request } from 'express'
import type { AuthContext } from './authz/authz.types'
import type { SignatureCaller } from './authn/signature/signature.types'

export type RequestOrigin = 'client_app' | 'venue_app' | 'cms' | 'internal' | 'unknown'

export type RequestContext = Readonly<{
  traceId: string
  now: Date
  ip: string | null
  userAgent: string | null
  origin: RequestOrigin
  auth: AuthContext | null
  caller: SignatureCaller | null
}>

export function buildRequestContext(req: Request): RequestContext {
  const traceId =
    (req.header('x-request-id')?.trim() ||
      req.header('x-trace-id')?.trim() ||
      cryptoRandomId()) ??
    cryptoRandomId()

  const originRaw = (req.header('x-sol-origin') ?? '').trim().toLowerCase()
  const origin: RequestOrigin =
    originRaw === 'client_app' || originRaw === 'venue_app' || originRaw === 'cms' || originRaw === 'internal'
      ? (originRaw as RequestOrigin)
      : 'unknown'

  return {
    traceId,
    now: new Date(),
    ip: req.ip ?? null,
    userAgent: req.header('user-agent') ?? null,
    origin,
    auth: ((req as any).auth as AuthContext | undefined) ?? null,
    caller: ((req as any).caller as SignatureCaller | undefined) ?? null,
  }
}

function cryptoRandomId(): string {
  // Avoid pulling in uuid package for now; this is good enough for tracing/log correlation.
  return Math.random().toString(16).slice(2) + Math.random().toString(16).slice(2)
}

declare module 'express-serve-static-core' {
  interface Request {
    ctx?: RequestContext
  }
}

