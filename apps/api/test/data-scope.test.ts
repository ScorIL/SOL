import { describe, expect, it } from 'vitest'
import { isRowScopeVisibleForViewer, visibleDataScopesForViewer } from '@sol/shared'

describe('data scope (row label × viewer JWT sol_ds)', () => {
  it('viewer real: only real rows', () => {
    expect(visibleDataScopesForViewer('real')).toEqual(['real'])
    expect(isRowScopeVisibleForViewer('real', 'real')).toBe(true)
    expect(isRowScopeVisibleForViewer('qa', 'real')).toBe(false)
  })

  it('viewer qa: real and qa rows (e.g. QA venues + prod catalog)', () => {
    expect(visibleDataScopesForViewer('qa')).toEqual(['real', 'qa'])
    expect(isRowScopeVisibleForViewer('qa', 'qa')).toBe(true)
    expect(isRowScopeVisibleForViewer('dev', 'qa')).toBe(false)
  })

  it('viewer dev: all scopes', () => {
    expect(visibleDataScopesForViewer('dev')).toEqual(['real', 'qa', 'dev'])
  })
})
