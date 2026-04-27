export const SupportedLocales = ['ru', 'en'] as const
export type SupportedLocale = (typeof SupportedLocales)[number]

export const DefaultLocale: SupportedLocale = 'ru'
