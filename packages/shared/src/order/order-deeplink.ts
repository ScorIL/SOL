/** Venue app deep link: staff scanner / OS opens `venue://order/<uuid>`. */
export const ORDER_SESSION_DEEPLINK_SCHEME = 'venue' as const

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export function buildOrderSessionDeeplink(orderSessionId: string): string {
  return `${ORDER_SESSION_DEEPLINK_SCHEME}://order/${orderSessionId}`
}

/**
 * Parse QR / pasted text / deep link URL into an order session id.
 * Accepts `venue://order/<uuid>` or a bare uuid.
 */
export function parseOrderSessionDeeplink(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed) return null

  const direct = trimmed.match(
    new RegExp(`^${ORDER_SESSION_DEEPLINK_SCHEME}://order/(${UUID_RE.source.slice(1, -1)})`, 'i'),
  )
  if (direct?.[1]) return direct[1]

  try {
    if (trimmed.includes('://')) {
      const url = new URL(trimmed)
      if (url.protocol.replace(':', '') !== ORDER_SESSION_DEEPLINK_SCHEME) return null
      if (url.hostname === 'order') {
        const id = url.pathname.replace(/^\/+/, '').split('/')[0] ?? ''
        if (UUID_RE.test(id)) return id
      }
      const parts = url.pathname.replace(/^\/+/, '').split('/')
      if (parts[0] === 'order' && parts[1] && UUID_RE.test(parts[1])) return parts[1]
    }
  } catch {
    // not a URL
  }

  if (UUID_RE.test(trimmed)) return trimmed
  return null
}
