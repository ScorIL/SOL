import type { Request } from 'express'
import crypto from 'node:crypto'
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
  const incoming = (
    req.header('x-request-id') ??
    req.header('x-trace-id') ??
    req.header('x-correlation-id') ??
    ''
  ).trim()
  const traceId = safeTraceId(incoming) ?? crypto.randomUUID()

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

function safeTraceId(v: string): string | null {
  if (!v) return null
  if (v.length > 128) return null
  if (!/^[A-Za-z0-9._:-]+$/.test(v)) return null
  return v
}

declare module 'express-serve-static-core' {
  interface Request {
    ctx?: RequestContext
  }
}

