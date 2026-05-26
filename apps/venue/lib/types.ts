export type VenueRow = Readonly<{
  id: string
  name: string
  timezone: string
  currency: string
  owner_user_id: string
  data_scope: string
  created_at: string
}>

export type OrderSessionRow = Readonly<{
  id: string
  customer_user_id: string
  venue_id: string
  status: string
  currency: string
  subtotal_minor: number | null
  discount_minor: number | null
  total_minor: number | null
  paid_by_bonus_minor: number | null
  created_at: string
  updated_at: string
  data_scope: string
}>
