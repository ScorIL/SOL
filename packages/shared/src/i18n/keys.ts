/**
 * Keep keys stable. Apps provide concrete dictionaries.
 * This file exists to strongly-type translation usage across apps.
 */
export const I18nKeys = {
  common: {
    continue: 'common.continue',
    cancel: 'common.cancel',
    save: 'common.save',
    close: 'common.close',
  },
  auth: {
    signIn: 'auth.signIn',
    signOut: 'auth.signOut',
    phone: 'auth.phone',
    email: 'auth.email',
  },
  offers: {
    title: 'offers.title',
    activeNow: 'offers.activeNow',
  },
} as const

type LeafValues<T> = T extends string
  ? T
  : T extends Record<string, unknown>
    ? { [K in keyof T]: LeafValues<T[K]> }[keyof T]
    : never

export type I18nKey = LeafValues<typeof I18nKeys>
