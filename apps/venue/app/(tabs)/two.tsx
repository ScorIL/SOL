import { useState } from 'react'
import { Stack } from 'expo-router'
import { Button, TextInput, useNativeState } from '@expo/ui'

import { SolScreen } from '@/components/SolScreen'
import { SolText } from '@/components/SolText'
import { apiGet } from '@/lib/api'

export default function TabTwoScreen() {
  const orderSessionIdState = useNativeState('')
  const [data, setData] = useState<string>('—')
  const [error, setError] = useState<string | null>(null)

  async function load() {
    setError(null)
    try {
      const res = await apiGet<any>(`/order-sessions/${orderSessionIdState.value}`)
      setData(JSON.stringify(res))
    } catch (e: any) {
      setError(String(e?.message ?? e))
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Sessions' }} />
      <SolScreen>
        <TextInput
          value={orderSessionIdState}
          placeholder="orderSessionId (uuid)"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Button label="Load /order-sessions/:id" onPress={load} />
        <SolText>{`Response: ${data}`}</SolText>
        {error ? <SolText textStyle={{ color: '#ef4444' }}>{`Error: ${error}`}</SolText> : null}
      </SolScreen>
    </>
  )
}
