// Web always uses light unless you add prefers-color-scheme handling.
export type AppColorScheme = 'light' | 'dark'

export function useColorScheme(): AppColorScheme {
  return 'light'
}
