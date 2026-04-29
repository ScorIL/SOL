import { z } from 'zod'
import type { SignatureHeaders } from './signature.types'

const HeadersSchema = z.object({
  callerId: z.string().min(1),
  keyId: z.string().min(1),
  ts: z.string().regex(/^\d+$/),
  nonce: z.string().min(8),
  bodySha256: z.string().regex(/^[a-f0-9]{64}$/),
  sig: z.string().min(16),
})

export function readSignatureHeaders(h: Record<string, unknown>): SignatureHeaders | null {
  const raw = {
    callerId: String(h['x-sol-caller-id'] ?? ''),
    keyId: String(h['x-sol-key-id'] ?? ''),
    ts: String(h['x-sol-ts'] ?? ''),
    nonce: String(h['x-sol-nonce'] ?? ''),
    bodySha256: String(h['x-sol-body-sha256'] ?? ''),
    sig: String(h['x-sol-sig'] ?? ''),
  }

  const parsed = HeadersSchema.safeParse(raw)
  return parsed.success ? parsed.data : null
}

