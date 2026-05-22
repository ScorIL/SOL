import { useColorScheme as useRNColorScheme } from 'react-native'

export type AppColorScheme = 'light' | 'dark'

/** RN 0.85+ may report `unspecified`; map to a concrete app theme. */
export function useColorScheme(): AppColorScheme {
  return useRNColorScheme() === 'dark' ? 'dark' : 'light'
}
