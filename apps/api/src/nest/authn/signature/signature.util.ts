import crypto from 'node:crypto'

export function sha256Hex(data: string | Buffer): string {
  return crypto.createHash('sha256').update(data).digest('hex')
}

export function hmacSha256Base64Url(secret: Buffer, data: string): string {
  const h = crypto.createHmac('sha256', secret).update(data).digest()
  return h.toString('base64url')
}

export function timingSafeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a)
  const bb = Buffer.from(b)
  if (ab.length !== bb.length) return false
  return crypto.timingSafeEqual(ab, bb)
}

