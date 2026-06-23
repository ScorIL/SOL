export type VenueRow = Readonly<{
  id: string
  name: string
  timezone: string
  currency: string
  owner_user_id: string
  data_scope: string
  created_at: string
}>

export type OfferTierRuleView = Readonly<{
  customer_tier: number
  max_claims: number | null
  max_budget_minor: number | null
  compensation_minor: number
  claims_used: number
  tier_budget_used: number
}>

export type OfferRow = Readonly<{
  id: string
  venue_id: string
  title: string
  description: string | null
  status: string
  min_customer_tier: number
  budget_cap_minor: number | null
  budget_total_minor: number | null
  budget_committed_minor: number
  max_total_claims: number | null
  total_claims_used?: number
  data_scope: string
  created_at: string
  updated_at: string
  tier_rules?: OfferTierRuleView[]
}>

export type OfferClaimRow = Readonly<{
  id: string
  offer_id: string
  customer_user_id: string
  customer_tier: number | null
  compensation_minor: number | null
  currency: string | null
  status: string
  order_session_id: string | null
  created_at: string
  updated_at: string
}>

export type DiscoveredOfferRow = OfferRow & Readonly<{
  venue_name: string
  venue_currency: string
  venue_timezone?: string
}>

export type OrderSessionRow = Readonly<{
  id: string
  customer_user_id: string
  venue_id: string
  venue_name?: string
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
