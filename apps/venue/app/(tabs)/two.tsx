import { useState } from 'react'
import { Stack, router, type Href } from 'expo-router'
import { Button, TextInput, useNativeState } from '@expo/ui'

import { SolScreen } from '@/components/SolScreen'
import { SolText } from '@/components/SolText'
import { apiGet } from '@/lib/api'
import type { OrderSessionRow } from '@/lib/types'

export default function SessionsTabScreen() {
  const orderSessionIdState = useNativeState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function openSession() {
    const id = orderSessionIdState.value.trim()
    if (!id) {
      setError('Enter order session id')
      return
    }
    setError(null)
    setBusy(true)
    try {
      await apiGet<OrderSessionRow>(`/order-sessions/${id}`)
      router.push(`/order/${id}` as Href)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Sessions' }} />
      <SolScreen title="Staff order session">
        <SolText>Paste or scan the customer order session id (venue staff JWT).</SolText>
        <TextInput
          value={orderSessionIdState}
          placeholder="order session uuid"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Button label="Open session" onPress={openSession} disabled={busy} />
        <Button label="Scan QR" variant="outlined" onPress={() => router.push('/scan' as Href)} />
        {error ? <SolText textStyle={{ color: '#ef4444' }}>{error}</SolText> : null}
      </SolScreen>
    </>
  )
}
