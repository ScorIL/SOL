import type { ReactNode } from 'react'
import { StyleSheet } from 'react-native'
import { Column, Host, ScrollView } from '@expo/ui'

import Colors from '@/constants/Colors'
import { useColorScheme } from '@/components/useColorScheme'
import { SolText } from '@/components/SolText'

type Props = {
  title?: string
  children: ReactNode
}

/** Scrollable screen shell backed by @expo/ui (SwiftUI / Compose on native). */
export function SolScreen({ title, children }: Props) {
  const scheme = useColorScheme()
  const backgroundColor = Colors[scheme].background

  return (
    <Host style={[styles.host, { backgroundColor }]}>
      <ScrollView
        style={{ backgroundColor, padding: 16, paddingBottom: 48 }}
        showsIndicators
      >
        <Column spacing={12} style={{ width: '100%' }}>
          {title ? (
            <SolText textStyle={{ fontSize: 22, fontWeight: '700' }}>{title}</SolText>
          ) : null}
          {children}
        </Column>
      </ScrollView>
    </Host>
  )
}

const styles = StyleSheet.create({
  host: { flex: 1 },
})
