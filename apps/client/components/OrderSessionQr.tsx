import { useCallback, useEffect, useState } from 'react'
import { Platform, Pressable, View } from 'react-native'
import * as Clipboard from 'expo-clipboard'
import QRCode from 'react-native-qrcode-svg'
import { Button, Column, Host, RNHostView } from '@expo/ui'
import { buildOrderSessionDeeplink } from '@sol/shared'

import { SolText } from '@/components/SolText'

const QR_SIZE = 180
const COPIED_RESET_MS = 2000

type Props = Readonly<{
  orderSessionId: string
}>

async function copyToClipboard(text: string) {
  if (Platform.OS === 'web') {
    await navigator.clipboard.writeText(text)
    return
  }
  await Clipboard.setStringAsync(text)
}

/** QR encodes `venue://order/<uuid>` for staff scanner (MVP; signing in a later phase). */
export function OrderSessionQr({ orderSessionId }: Props) {
  const [copied, setCopied] = useState(false)
  const deeplink = buildOrderSessionDeeplink(orderSessionId)

  const copyOrderSessionId = useCallback(async () => {
    await copyToClipboard(orderSessionId)
    setCopied(true)
  }, [orderSessionId])

  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), COPIED_RESET_MS)
    return () => clearTimeout(t)
  }, [copied])

  const copyButton = (
    <Button
      label={copied ? 'Copied!' : 'Copy order ID'}
      variant="outlined"
      onPress={() => void copyOrderSessionId()}
    />
  )

  if (Platform.OS === 'web') {
    return (
      <Column spacing={8}>
        <SolText>Show staff this link (QR on native builds):</SolText>
        <SolText textStyle={{ fontSize: 12 }}>{deeplink}</SolText>
        <SolText textStyle={{ fontSize: 12 }}>{`Order ID: ${orderSessionId}`}</SolText>
        {copyButton}
      </Column>
    )
  }

  return (
    <Host>
      <Column spacing={12} alignment="center" style={{ width: '100%', paddingBottom: 24 }}>
        <SolText textStyle={{ textAlign: 'center' }}>Show this QR to venue staff</SolText>
        <Pressable
          onPress={() => void copyOrderSessionId()}
          accessibilityRole="button"
          accessibilityLabel="Copy order ID"
        >
          <Host>
            <RNHostView matchContents>
              <View
                style={{
                  width: QR_SIZE,
                  height: QR_SIZE,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <QRCode value={deeplink} size={QR_SIZE - 8} />
              </View>
            </RNHostView>
          </Host>
        </Pressable>
        <SolText textStyle={{ fontSize: 12, textAlign: 'center' }}>Tap QR to copy order ID</SolText>
        {copyButton}
      </Column>
    </Host>
  )
}
