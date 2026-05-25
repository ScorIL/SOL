export const AuditAction = {
  WalletLedgerPosted: 'wallet_ledger.posted',
  OrderSessionCreated: 'order_session.created',
  OrderSessionConfirmed: 'order_session.confirmed',
  OrderSessionCancelled: 'order_session.cancelled',
  OfferCreated: 'offer.created',
  OfferPublished: 'offer.published',
  OfferArchived: 'offer.archived',
  PromotionEmitted: 'promotion.emitted',
  PromotionViewed: 'promotion.viewed',
  PromotionDeclined: 'promotion.declined',
  PromotionApplied: 'promotion.applied',
  CmsPageUpdated: 'cms_page.updated',
  CmsPagePublished: 'cms_page.published',
  SocialSubmissionApproved: 'social_submission.approved',
} as const

export type AuditActionValue = (typeof AuditAction)[keyof typeof AuditAction]
