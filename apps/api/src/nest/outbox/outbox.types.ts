export type OutboxStatus = 'pending' | 'published' | 'failed'

export type OutboxRow = Readonly<{
  id: string
  type: string
  payload: unknown
  status: OutboxStatus
  dedupe_key: string | null
  created_at: string
  published_at: string | null
  last_error: string | null
}>

