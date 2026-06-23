import { describe, expect, it } from 'vitest'
import { buildOrderSessionDeeplink, parseOrderSessionDeeplink } from '@sol/shared'

const UUID = 'a1b2c3d4-e5f6-4789-a012-3456789abcde'

describe('order session deeplink', () => {
  it('round-trips venue://order/<uuid>', () => {
    const link = buildOrderSessionDeeplink(UUID)
    expect(link).toBe(`venue://order/${UUID}`)
    expect(parseOrderSessionDeeplink(link)).toBe(UUID)
  })

  it('parses bare uuid', () => {
    expect(parseOrderSessionDeeplink(UUID)).toBe(UUID)
  })

  it('rejects wrong scheme', () => {
    expect(parseOrderSessionDeeplink(`client://order/${UUID}`)).toBeNull()
  })
})
