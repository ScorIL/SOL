import Colors from './Colors'

/** Semantic tokens for investor-grade POC UI (light/dark). */
const SolTheme = {
  light: {
    ...Colors.light,
    primary: '#0284c7',
    primaryMuted: '#e0f2fe',
    card: '#f8fafc',
    cardBorder: '#e2e8f0',
    success: '#16a34a',
    successMuted: '#dcfce7',
    danger: '#dc2626',
    dangerMuted: '#fee2e2',
    muted: '#64748b',
    accent: '#7c3aed',
  },
  dark: {
    ...Colors.dark,
    primary: '#38bdf8',
    primaryMuted: '#0c4a6e',
    card: '#0f172a',
    cardBorder: '#1e293b',
    success: '#4ade80',
    successMuted: '#14532d',
    danger: '#f87171',
    dangerMuted: '#450a0a',
    muted: '#94a3b8',
    accent: '#a78bfa',
  },
} as const

export type SolColorScheme = keyof typeof SolTheme

export default SolTheme
