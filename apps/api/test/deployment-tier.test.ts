import { describe, expect, it } from 'vitest'
import { isEntityDeploymentVisible, visibleDeploymentTiers } from '@sol/shared'

describe('deployment tiers', () => {
  it('production API sees only production rows', () => {
    expect(isEntityDeploymentVisible('production', 'production')).toBe(true)
    expect(isEntityDeploymentVisible('qa', 'production')).toBe(false)
    expect(visibleDeploymentTiers('production')).toEqual(['production'])
  })

  it('development API sees all tiers', () => {
    expect(visibleDeploymentTiers('development')).toEqual([
      'production',
      'staging',
      'qa',
      'development',
    ])
    expect(isEntityDeploymentVisible('development', 'development')).toBe(true)
  })
})
