import { describe, expect, it, beforeEach, afterEach } from 'vitest'
import { canonicalString } from '../src/nest/authn/signature/signature.canonical'
import { readSignatureHeaders } from '../src/nest/authn/signature/signature-headers'
import { parseSignatureKeys } from '../src/nest/authn/signature/signature.keys'
import { hmacSha256Base64Url, sha256Hex } from '../src/nest/authn/signature/signature.util'

describe('request signature', () => {
  const prevEnv = { ...process.env }

  beforeEach(() => {
    process.env = { ...prevEnv }
  })

  afterEach(() => {
    process.env = { ...prevEnv }
  })

  it('canonicalizes input stably', () => {
    const s = canonicalString({
      method: 'post',
      pathWithQuery: '/internal/whoami?x=1&y=2',
      callerId: 'cms',
      keyId: 'k1',
      ts: '1710000000',
      nonce: 'abc12345xyz',
      bodySha256: sha256Hex('{"a":1}'),
    })

    expect(s).toContain('method:POST')
    expect(s).toContain('path:/internal/whoami?x=1&y=2')
    expect(s).toContain('callerId:cms')
    expect(s).toContain('keyId:k1')
  })

  it('parses signature headers', () => {
    const h = readSignatureHeaders({
      'x-sol-caller-id': 'cms',
      'x-sol-key-id': 'k1',
      'x-sol-ts': '1710000000',
      'x-sol-nonce': 'abc12345xyz',
      'x-sol-body-sha256': sha256Hex(''),
      'x-sol-sig': 'abcdabcdabcdabcd',
    })

    expect(h?.callerId).toBe('cms')
    expect(h?.keyId).toBe('k1')
  })

  it('parses SIGNATURE_KEYS and produces verifiable HMAC', () => {
    const secret = Buffer.from('supersecret', 'utf8').toString('base64url')
    process.env.SIGNATURE_KEYS = `k1:${secret}`

    const keys = parseSignatureKeys()
    const k1 = keys.get('k1')
    expect(k1).toBeInstanceOf(Buffer)

    const canon = canonicalString({
      method: 'GET',
      pathWithQuery: '/internal/whoami',
      callerId: 'cms',
      keyId: 'k1',
      ts: '1710000000',
      nonce: 'abc12345xyz',
      bodySha256: sha256Hex(''),
    })

    const sig = hmacSha256Base64Url(k1!, canon)
    expect(sig).toMatch(/^[A-Za-z0-9_-]+$/)
  })
})

