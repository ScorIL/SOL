import { z } from 'zod'
import type { SignatureHeaders } from './signature.types'

const HeadersSchema = z.object({
  callerId: z.string().regex(/^[A-Za-z0-9._-]{1,32}$/),
  keyId: z.string().regex(/^[A-Za-z0-9._-]{1,64}$/),
  // Unix seconds. Keep it strict to avoid unsafe integer parsing edge cases.
  ts: z.string().regex(/^\d{10}$/),
  // Base64url-ish nonce; generated client-side.
  nonce: z.string().regex(/^[A-Za-z0-9_-]{8,128}$/),
  bodySha256: z.string().regex(/^[a-f0-9]{64}$/),
  // base64url
  sig: z.string().regex(/^[A-Za-z0-9_-]{16,}$/),
})

export function readSignatureHeaders(h: Record<string, unknown>): SignatureHeaders | null {
  const first = (v: unknown): string => {
    if (Array.isArray(v)) return String(v[0] ?? '')
    return String(v ?? '')
  }

  const raw = {
    callerId: first(h['x-sol-caller-id']),
    keyId: first(h['x-sol-key-id']),
    ts: first(h['x-sol-ts']),
    nonce: first(h['x-sol-nonce']),
    bodySha256: first(h['x-sol-body-sha256']),
    sig: first(h['x-sol-sig']),
  }

  const parsed = HeadersSchema.safeParse(raw)
  return parsed.success ? parsed.data : null
}

