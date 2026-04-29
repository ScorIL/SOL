import * as Localization from 'expo-localization'
import type { SupportedLocale } from '@sol/shared'
import { DefaultLocale, SupportedLocales } from '@sol/shared'
import type { I18nKey } from '@sol/shared'

type Dict = Record<I18nKey, string>

const en: Dict = {
  'common.continue': 'Continue',
  'common.cancel': 'Cancel',
  'common.save': 'Save',
  'common.close': 'Close',
  'auth.signIn': 'Sign in',
  'auth.signOut': 'Sign out',
  'auth.phone': 'Phone',
  'auth.email': 'Email',
  'offers.title': 'Offers',
  'offers.activeNow': 'Active now',
}

const ru: Dict = {
  'common.continue': 'Продолжить',
  'common.cancel': 'Отмена',
  'common.save': 'Сохранить',
  'common.close': 'Закрыть',
  'auth.signIn': 'Вход',
  'auth.signOut': 'Выход',
  'auth.phone': 'Телефон',
  'auth.email': 'Email',
  'offers.title': 'Предложения',
  'offers.activeNow': 'Активно сейчас',
}

const dicts: Record<SupportedLocale, Dict> = { en, ru }

export function detectLocale(): SupportedLocale {
  const tag = Localization.getLocales()[0]?.languageCode
  if (tag && (SupportedLocales as readonly string[]).includes(tag)) return tag as SupportedLocale
  return DefaultLocale
}

export function t(key: I18nKey, locale: SupportedLocale = detectLocale()): string {
  return dicts[locale][key] ?? key
}
