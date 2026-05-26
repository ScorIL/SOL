import { describe, expect, it } from 'vitest'
import {
  buildDataDelta,
  diffRecords,
  parseAuditChanges,
  parseAuditDataDelta,
} from '../src/nest/audit/audit-diff'

describe('audit-diff', () => {
  it('buildDataDelta stores only changed keys in old_data/new_data', () => {
    expect(
      buildDataDelta({ status: 'draft', title: 'A' }, { status: 'published', title: 'A' }),
    ).toEqual({
      old_data: { status: 'draft' },
      new_data: { status: 'published' },
    })
  })

  it('create event: empty old_data, new_data has initial fields', () => {
    expect(buildDataDelta(null, { amountMinor: 500, currency: 'RUB' })).toEqual({
      old_data: {},
      new_data: { amountMinor: 500, currency: 'RUB' },
    })
  })

  it('parseAuditChanges derives changes from old_data/new_data at read time', () => {
    const payload = {
      ledgerId: 'x',
      old_data: { status: 'draft' },
      new_data: { status: 'published' },
    }
    expect(parseAuditChanges(payload)).toEqual([
      { field: 'status', op: 'set', before: 'draft', after: 'published' },
    ])
  })

  it('parseAuditDataDelta supports legacy payload.changes[]', () => {
    expect(
      parseAuditDataDelta({
        changes: [{ field: 'status', op: 'set', before: 'a', after: 'b' }],
      }),
    ).toEqual({ old_data: { status: 'a' }, new_data: { status: 'b' } })
  })

  it('diffRecords unchanged for CMS display', () => {
    expect(diffRecords({ x: 1 }, { x: 2 })).toEqual([
      { field: 'x', op: 'set', before: 1, after: 2 },
    ])
  })
})
