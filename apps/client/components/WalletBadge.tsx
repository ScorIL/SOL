import { View } from 'react-native'
import { formatMoneyMinor } from '@sol/shared'

import { SolText } from '@/components/SolText'
import SolTheme from '@/constants/SolTheme'
import { useColorScheme } from '@/components/useColorScheme'

type Props = Readonly<{
  balances: ReadonlyArray<{ currency: string; amountMinor: number }>
}>

export function WalletBadge({ balances }: Props) {
  const scheme = useColorScheme()
  const theme = SolTheme[scheme]

  if (balances.length === 0) {
    return (
      <View
        style={{
          padding: 12,
          borderRadius: 10,
          backgroundColor: theme.card,
          borderWidth: 1,
          borderColor: theme.cardBorder,
        }}
      >
        <SolText textStyle={{ color: theme.muted }}>Wallet empty</SolText>
      </View>
    )
  }

  return (
    <View
      style={{
        padding: 12,
        borderRadius: 10,
        backgroundColor: theme.successMuted,
        borderWidth: 1,
        borderColor: theme.success,
      }}
    >
      {balances.map((b) => (
        <SolText key={b.currency} textStyle={{ fontSize: 20, fontWeight: '700', color: theme.success }}>
          {formatMoneyMinor(b.amountMinor, b.currency)}
        </SolText>
      ))}
    </View>
  )
}
