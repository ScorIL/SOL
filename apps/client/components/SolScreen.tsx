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
    <Host style={[styles.host, { backgroundColor }]} matchContents>
      <ScrollView style={{ backgroundColor }}>
        <Column spacing={12} style={{ ...styles.column, backgroundColor }}>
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
  column: { padding: 16, flex: 1 },
})
