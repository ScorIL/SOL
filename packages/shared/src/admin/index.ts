/** Internal CMS grant keys — resolved inside AuthorizationService, not controller API. */
export const CmsGrantKeys = [
  'dashboard:read',
  'users:read',
  'users:write',
  'audit:read',
  'venues:read',
  'venues:write',
  'offers:read',
  'offers:write',
  'offers:publish',
  'catalog:read',
  'catalog:write',
  'orders:read',
  'wallet:read',
  'dashboard:widget:outbox_pending',
  'dashboard:widget:feature_flags_enabled',
  'cms:access:manage',
  'jwt:mint',
] as const

export type CmsGrantKey = (typeof CmsGrantKeys)[number]

export const CmsRoleIds = ['reader', 'support', 'dev_admin'] as const
export type CmsRoleId = (typeof CmsRoleIds)[number]

export type AdminUser = Readonly<{
  id: string
  role: string
  locale: string
  currency: string
  dataScope: string
  createdAt: string
}>

export type AdminVenue = Readonly<{
  id: string
  ownerUserId: string
  name: string
  timezone: string
  currency: string
  dataScope: string
  createdAt: string
}>

export type VenueStaffAssignment = Readonly<{
  id: string
  userId: string
  venueId: string
  venueRole: 'waiter' | 'admin'
  userRole: string
  locale: string
  currency: string
  dataScope: string
  activeFrom: string
  activeTo: string | null
}>

export type MintJwtBody = Readonly<{
  role?: string
  dataScope?: string
}>

export type MintJwtResponse = Readonly<{
  token: string
  userId: string
  role: string
  dataScope: string
  expiresIn: string
}>

export type AdminOfferTierRule = Readonly<{
  customerTier: number
  maxClaims: number | null
  maxBudgetMinor: number | null
  compensationMinor: number
  claimsUsed: number
  tierBudgetUsed: number
}>

export type AdminOffer = Readonly<{
  id: string
  venueId: string
  title: string
  description?: string | null
  status: 'draft' | 'published' | 'archived'
  dataScope: string
  budgetTotalMinor?: number | null
  budgetCommittedMinor?: number
  maxTotalClaims?: number | null
  totalClaimsUsed?: number
  tierRules?: AdminOfferTierRule[]
  createdAt: string
  updatedAt: string
}>

export type CreateAdminOfferBody = Readonly<{
  venueId: string
  title: string
  dataScope?: string
  description?: string
  budgetTotalMinor?: number | null
  maxTotalClaims?: number | null
  tierRules: ReadonlyArray<{
    customerTier: number
    compensationMinor: number
    maxClaims?: number | null
    maxBudgetMinor?: number | null
  }>
}>

export type LocaleCatalogEntry = Readonly<{
  code: string
  name: string
  enabled: boolean
  createdAt: string
}>

export type CurrencyCatalogEntry = Readonly<{
  code: string
  name: string
  minorUnits: number
  enabled: boolean
  createdAt: string
}>

export const DashboardWidgetIds = [
  'users_total',
  'users_by_role',
  'venues_total',
  'offers_by_status',
  'orders_by_status',
  'wallet_entries_24h',
  'outbox_pending',
  'feature_flags_enabled',
  'catalog_locales',
  'catalog_currencies',
] as const

export type DashboardWidgetId = (typeof DashboardWidgetIds)[number]

export type DashboardWidgetDefinition = Readonly<{
  id: DashboardWidgetId
  label: string
  category: 'business' | 'system'
  /** Internal grant keys required — used by authz impl only */
  requiredGrants: readonly CmsGrantKey[]
}>

export const DashboardWidgetCatalog: readonly DashboardWidgetDefinition[] = [
  { id: 'users_total', label: 'Users total', category: 'business', requiredGrants: ['users:read'] },
  {
    id: 'users_by_role',
    label: 'Users by role',
    category: 'business',
    requiredGrants: ['users:read'],
  },
  {
    id: 'venues_total',
    label: 'Venues total',
    category: 'business',
    requiredGrants: ['venues:read'],
  },
  {
    id: 'orders_by_status',
    label: 'Orders by status',
    category: 'business',
    requiredGrants: ['orders:read'],
  },
  {
    id: 'wallet_entries_24h',
    label: 'Wallet entries (24h)',
    category: 'business',
    requiredGrants: ['wallet:read'],
  },
  {
    id: 'outbox_pending',
    label: 'Outbox pending',
    category: 'system',
    requiredGrants: ['dashboard:widget:outbox_pending'],
  },
  {
    id: 'feature_flags_enabled',
    label: 'Feature flags enabled',
    category: 'system',
    requiredGrants: ['dashboard:widget:feature_flags_enabled'],
  },
  {
    id: 'catalog_locales',
    label: 'Enabled locales',
    category: 'system',
    requiredGrants: ['catalog:read'],
  },
  {
    id: 'catalog_currencies',
    label: 'Enabled currencies',
    category: 'system',
    requiredGrants: ['catalog:read'],
  },
]

export type DashboardLayout = Readonly<{
  widgetIds: string[]
  hidden?: string[]
}>

export type DashboardSnapshot = Readonly<{
  asOf: string
  widgets: Record<string, { value: unknown }>
}>

export type AdminCapabilities = Readonly<{
  cmsAccess: boolean
  dashboard: boolean
  users: Readonly<{ list: boolean; write: boolean }>
  venues: Readonly<{ list: boolean; write: boolean }>
  offers: Readonly<{ list: boolean; write: boolean; publish: boolean }>
  catalogs: Readonly<{ list: boolean; write: boolean }>
  audit: Readonly<{ read: boolean }>
  jwtMint: boolean
  cmsAccessManage: boolean
  allowedWidgetIds: readonly string[]
}>

export type CmsUserAccess = Readonly<{
  userId: string
  enabled: boolean
  roles: readonly CmsRoleId[]
  permissionOverrides: Readonly<{ permission: string; effect: 'allow' | 'deny' }>[]
  dashboardLayout: DashboardLayout | null
}>

export type UpdateCmsUserAccessBody = Readonly<{
  enabled?: boolean
  roles?: CmsRoleId[]
  permissionOverrides?: { permission: string; effect: 'allow' | 'deny' }[]
}>

export type CreateAdminUserBody = Readonly<{
  role: string
  locale: string
  currency: string
  dataScope?: string
}>

export type UpdateAdminUserBody = Readonly<{
  role?: string
  locale?: string
  currency?: string
  dataScope?: string
}>

export type CreateAdminVenueBody = Readonly<{
  ownerUserId: string
  name: string
  timezone: string
  currency: string
  dataScope?: string
}>

export type UpdateAdminVenueBody = Readonly<{
  name?: string
  timezone?: string
  currency?: string
  dataScope?: string
  ownerUserId?: string
}>

export type UpdateAdminOfferBody = Readonly<{
  title?: string
  dataScope?: string
}>

export type CreateLocaleCatalogBody = Readonly<{
  code: string
  name: string
  enabled?: boolean
}>

export type UpdateLocaleCatalogBody = Readonly<{
  name?: string
  enabled?: boolean
}>

export type CreateCurrencyCatalogBody = Readonly<{
  code: string
  name: string
  minorUnits?: number
  enabled?: boolean
}>

export type UpdateCurrencyCatalogBody = Readonly<{
  name?: string
  minorUnits?: number
  enabled?: boolean
}>

export function dashboardWidgetById(id: string): DashboardWidgetDefinition | undefined {
  return DashboardWidgetCatalog.find((w) => w.id === id)
}

export function widgetRequiredGrants(id: string): readonly CmsGrantKey[] {
  return dashboardWidgetById(id)?.requiredGrants ?? []
}
