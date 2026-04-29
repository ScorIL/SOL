import { useState } from 'react'
import { StyleSheet, TextInput } from 'react-native'

import { Text, View } from '@/components/Themed'
import { apiGet } from '@/lib/api'

export default function TabTwoScreen() {
  const [orderSessionId, setOrderSessionId] = useState<string>('')
  const [data, setData] = useState<string>('—')
  const [error, setError] = useState<string | null>(null)

  async function load() {
    setError(null)
    try {
      const res = await apiGet<any>(`/order-sessions/${orderSessionId}`)
      setData(JSON.stringify(res))
    } catch (e: any) {
      setError(String(e?.message ?? e))
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Order session lookup</Text>
      <View style={styles.separator} lightColor="#eee" darkColor="rgba(255,255,255,0.1)" />
      <TextInput
        value={orderSessionId}
        onChangeText={setOrderSessionId}
        placeholder="orderSessionId (uuid)"
        autoCapitalize="none"
        autoCorrect={false}
        style={styles.input}
      />
      <Text onPress={load} style={styles.button}>
        Load /order-sessions/:id
      </Text>
      <Text>Response: {data}</Text>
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
  input: {
    width: '80%',
    borderWidth: 1,
    borderColor: '#999',
    borderRadius: 8,
    padding: 10,
  },
  button: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: '#16a34a',
    color: 'white',
    borderRadius: 8,
    overflow: 'hidden',
  },
  error: { color: '#ef4444' },
})
