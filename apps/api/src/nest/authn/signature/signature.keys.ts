import { loadEnv } from '../../../env'

export function parseSignatureKeys(): Map<string, Buffer> {
  const env = loadEnv(process.env)
  const raw = env.SIGNATURE_KEYS?.trim()
  const map = new Map<string, Buffer>()
  if (!raw) return map

  for (const part of raw.split(',')) {
    const p = part.trim()
    if (!p) continue
    const idx = p.indexOf(':')
    if (idx <= 0) continue
    const kid = p.slice(0, idx).trim()
    const secret = p.slice(idx + 1).trim()
    if (!kid || !secret) continue
    // secret is base64url
    map.set(kid, Buffer.from(secret, 'base64url'))
  }

  return map
}

