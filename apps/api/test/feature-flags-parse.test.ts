import { describe, expect, it } from 'vitest'
import { parseFeatureFlagsEnv } from '../src/nest/features/parse-feature-flags-env'

describe('FEATURE_FLAGS parsing', () => {
  it('parses comma list as enabled', () => {
    expect(parseFeatureFlagsEnv('a,B')).toEqual({ a: true, B: true })
  })

  it('parses k=v booleans', () => {
    expect(parseFeatureFlagsEnv('foo=1,bar=off,baz=no,mistyped=disable')).toEqual({
      foo: true,
      bar: false,
      baz: false,
      mistyped: false,
    })
  })

  it('parses JSON object', () => {
    expect(parseFeatureFlagsEnv('{"x":false,"y":true}')).toEqual({ x: false, y: true })
  })

  it('throws on invalid JSON payload', () => {
    expect(() => parseFeatureFlagsEnv('{BAD')).toThrow(/valid JSON/)
  })
})
