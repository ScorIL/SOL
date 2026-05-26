export type AuditChangeOp = 'add' | 'set' | 'remove'

export type AuditChange = Readonly<{
  field: string
  op: AuditChangeOp
  before: unknown
  after: unknown
}>

export type AuditDataDelta = Readonly<{
  old_data: Record<string, unknown>
  new_data: Record<string, unknown>
}>

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function valuesEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (a === null || b === null || a === undefined || b === undefined) return a === b
  return JSON.stringify(a) === JSON.stringify(b)
}

/** Field-level diff — computed at read time for CMS (not stored in DB). */
export function diffRecords(
  before: Record<string, unknown> | null | undefined,
  after: Record<string, unknown> | null | undefined,
  fields?: readonly string[],
): AuditChange[] {
  const keys =
    fields ??
    [...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])].sort()

  const changes: AuditChange[] = []
  for (const field of keys) {
    const prev = before?.[field] ?? null
    const next = after?.[field] ?? null
    if (valuesEqual(prev, next)) continue

    if (prev === null && next !== null) {
      changes.push({ field, op: 'add', before: null, after: next })
    } else if (prev !== null && next === null) {
      changes.push({ field, op: 'remove', before: prev, after: null })
    } else {
      changes.push({ field, op: 'set', before: prev, after: next })
    }
  }
  return changes
}

/**
 * Delta-only storage for Postgres (pgAdmin/DBeaver friendly):
 * only changed keys in old_data / new_data — never full entity snapshots.
 */
export function buildDataDelta(
  before: Record<string, unknown> | null | undefined,
  after: Record<string, unknown> | null | undefined,
): AuditDataDelta {
  const old_data: Record<string, unknown> = {}
  const new_data: Record<string, unknown> = {}

  for (const change of diffRecords(before, after)) {
    if (change.before !== null) old_data[change.field] = change.before
    if (change.after !== null) new_data[change.field] = change.after
  }

  return { old_data, new_data }
}

export function parseAuditDataDelta(payload: unknown): AuditDataDelta {
  if (!isPlainObject(payload)) {
    return { old_data: {}, new_data: {} }
  }

  if ('old_data' in payload || 'new_data' in payload) {
    return {
      old_data: isPlainObject(payload.old_data) ? payload.old_data : {},
      new_data: isPlainObject(payload.new_data) ? payload.new_data : {},
    }
  }

  // Legacy rows written with payload.changes[]
  if (Array.isArray(payload.changes)) {
    const old_data: Record<string, unknown> = {}
    const new_data: Record<string, unknown> = {}
    for (const item of payload.changes) {
      if (!isPlainObject(item)) continue
      const field = item.field
      if (typeof field !== 'string' || !field.trim()) continue
      if (item.before !== null && item.before !== undefined) old_data[field] = item.before
      if (item.after !== null && item.after !== undefined) new_data[field] = item.after
    }
    return { old_data, new_data }
  }

  return { old_data: {}, new_data: {} }
}

/** CMS/API: derive changes[] from stored old_data/new_data. */
export function parseAuditChanges(payload: unknown): AuditChange[] {
  const { old_data, new_data } = parseAuditDataDelta(payload)
  return diffRecords(old_data, new_data)
}

/** Strip delta keys from payload — meta only (ledgerId, etc.). */
export function extractAuditMeta(payload: unknown): Record<string, unknown> {
  if (!isPlainObject(payload)) return {}
  const { old_data: _o, new_data: _n, changes: _c, ...meta } = payload
  return meta
}
