/** Row / entity label: visibility is driven by viewer context (e.g. JWT `sol_ds`), not by which API host you call. */
export const DataScopesOrdered = ['real', 'qa', 'dev'] as const

export type DataScope = (typeof DataScopesOrdered)[number]

const rank: Record<DataScope, number> = {
  real: 0,
  qa: 1,
  dev: 2,
}

/**
 * Which row `data_scope` values a viewer with JWT claim `sol_ds=<viewer>` may read
 * (prefix of the ordered list: real-only → +qa → +dev).
 */
export function visibleDataScopesForViewer(viewer: DataScope): DataScope[] {
  const i = DataScopesOrdered.indexOf(viewer)
  if (i === -1) throw new Error(`Unknown data scope: ${String(viewer)}`)
  return DataScopesOrdered.slice(0, i + 1)
}

export function isRowScopeVisibleForViewer(rowScope: DataScope, viewer: DataScope): boolean {
  return rank[rowScope] <= rank[viewer]
}
