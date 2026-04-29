import { useState } from 'react'
import { StyleSheet, TextInput } from 'react-native'

import { Text, View } from '@/components/Themed'
import { apiGet } from '@/lib/api'

export default function TabOneScreen() {
  const [health, setHealth] = useState<string>('—')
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

  return (
    <View style={styles.container}>
      <Text style={styles.title}>API</Text>
      <View style={styles.separator} lightColor="#eee" darkColor="rgba(255,255,255,0.1)" />
      <Text onPress={load} style={styles.button}>
        Load /health
      </Text>
      <Text>Response: {health}</Text>
      {error ? <Text style={styles.error}>Error: {error}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  separator: {
    marginVertical: 30,
    height: 1,
    width: '80%',
  },
  button: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: '#2563eb',
    color: 'white',
    borderRadius: 8,
    overflow: 'hidden',
  },
  error: { color: '#ef4444' },
})
