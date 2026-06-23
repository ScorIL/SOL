import type { ReactNode } from 'react'
import { Pressable, View, type ViewStyle } from 'react-native'
import { Column } from '@expo/ui'

import SolTheme from '@/constants/SolTheme'
import { useColorScheme } from '@/components/useColorScheme'

type Props = Readonly<{
  children: ReactNode
  onPress?: () => void
  style?: ViewStyle
}>

export function SolCard({ children, onPress, style }: Props) {
  const scheme = useColorScheme()
  const theme = SolTheme[scheme]

  const card = (
    <View
      style={[
        {
          width: '100%',
          padding: 14,
          borderRadius: 12,
          borderWidth: 1,
          backgroundColor: theme.card,
          borderColor: theme.cardBorder,
        },
        style,
      ]}
    >
      <Column spacing={8} style={{ width: '100%' }}>
        {children}
      </Column>
    </View>
  )

  if (onPress) {
    return (
      <Pressable onPress={onPress} accessibilityRole="button">
        {card}
      </Pressable>
    )
  }

  return card
}
