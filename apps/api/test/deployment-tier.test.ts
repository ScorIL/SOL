import { describe, expect, it } from 'vitest'
import { isEntityDeploymentVisible, visibleDeploymentTiers } from '@sol/shared'

describe('deployment tiers (API instance × row label)', () => {
  it('matches hierarchy: prod ⊂ staging ⊂ qa ⊂ dev', () => {
    const matrix: [api: Parameters<typeof visibleDeploymentTiers>[0], row: Parameters<typeof isEntityDeploymentVisible>[0], expectVisible: boolean][] = [
      ['production', 'production', true],
      ['production', 'staging', false],
      ['production', 'qa', false],
      ['production', 'development', false],
      ['staging', 'production', true],
      ['staging', 'staging', true],
      ['staging', 'qa', false],
      ['qa', 'production', true],
      ['qa', 'staging', true],
      ['qa', 'qa', true],
      ['qa', 'development', false],
      ['development', 'production', true],
      ['development', 'development', true],
    ]

    for (const [apiTier, rowTier, vis] of matrix) {
      expect(isEntityDeploymentVisible(rowTier, apiTier)).toBe(vis)
    }
  })

  it('QA API instance may load prod + staging + qa row labels', () => {
    expect(visibleDeploymentTiers('qa')).toEqual(['production', 'staging', 'qa'])
  })

  it('production API sees only production rows', () => {
    expect(visibleDeploymentTiers('production')).toEqual(['production'])
  })

  it('development API sees all tiers', () => {
    expect(visibleDeploymentTiers('development')).toEqual([
      'production',
      'staging',
      'qa',
      'development',
    ])
  })
})
