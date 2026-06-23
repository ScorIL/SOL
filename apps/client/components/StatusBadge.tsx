import { View } from 'react-native'

import { SolText } from '@/components/SolText'
import SolTheme from '@/constants/SolTheme'
import { useColorScheme } from '@/components/useColorScheme'

type Tone = 'default' | 'success' | 'danger' | 'primary'

type Props = Readonly<{
  label: string
  tone?: Tone
}>

export function StatusBadge({ label, tone = 'default' }: Props) {
  const scheme = useColorScheme()
  const theme = SolTheme[scheme]

  const colors =
    tone === 'success'
      ? { bg: theme.successMuted, fg: theme.success }
      : tone === 'danger'
        ? { bg: theme.dangerMuted, fg: theme.danger }
        : tone === 'primary'
          ? { bg: theme.primaryMuted, fg: theme.primary }
          : { bg: theme.cardBorder, fg: theme.muted }

  return (
    <View
      style={{
        alignSelf: 'flex-start',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6,
        backgroundColor: colors.bg,
      }}
    >
      <SolText textStyle={{ fontSize: 12, fontWeight: '600', color: colors.fg }}>{label}</SolText>
    </View>
  )
}
