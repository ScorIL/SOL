import { useState } from 'react'
import { Stack, router } from 'expo-router'
import { Button } from '@expo/ui'

import { SolScreen } from '@/components/SolScreen'
import { SolText } from '@/components/SolText'
import { apiGet } from '@/lib/api'

export default function TabOneScreen() {
  const [health, setHealth] = useState<string>('—')
  const [me, setMe] = useState<string>('—')
  const [error, setError] = useState<string | null>(null)

  async function load() {
    setError(null)
    try {
      const res = await apiGet<{ ok: boolean }>('/health')
      setHealth(JSON.stringify(res))
    } catch (e: any) {
      setError(String(e?.message ?? e))
    }
  }

  async function loadMe() {
    setError(null)
    try {
      const res = await apiGet<{ userId: string; role: string }>('/me')
      setMe(JSON.stringify(res))
    } catch (e: any) {
      setError(String(e?.message ?? e))
    }
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: 'API',
          headerRight: () => (
            <Button label="Info" variant="text" onPress={() => router.push('/modal')} />
          ),
        }}
      />
      <SolScreen>
        <Button label="Load /health" onPress={load} />
        <Button label="Load /me (JWT)" variant="outlined" onPress={loadMe} />
        <SolText>{`Response: ${health}`}</SolText>
        <SolText>{`Me: ${me}`}</SolText>
        {error ? <SolText textStyle={{ color: '#ef4444' }}>{`Error: ${error}`}</SolText> : null}
      </SolScreen>
    </>
  )
}
