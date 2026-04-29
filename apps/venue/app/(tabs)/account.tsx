import { useEffect, useState } from 'react'
import { Alert, StyleSheet, TextInput } from 'react-native'

import { Text, View } from '@/components/Themed'
import { clearJwt, getJwt, setJwt } from '@/lib/auth'
import { t } from '@/lib/i18n'

export default function AccountTab() {
  const [token, setToken] = useState('')

  useEffect(() => {
    void (async () => {
      const existing = await getJwt()
      setToken(existing ?? '')
    })()
  }, [])

  async function onSave() {
    await setJwt(token.trim())
    Alert.alert(t('common.save'), 'JWT saved')
  }

  async function onClear() {
    await clearJwt()
    setToken('')
    Alert.alert(t('common.close'), 'JWT cleared')
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Account</Text>
      <Text>Paste JWT token to authorize API requests.</Text>
      <TextInput
        value={token}
        onChangeText={setToken}
        placeholder="JWT"
        autoCapitalize="none"
        autoCorrect={false}
        multiline
        style={styles.input}
      />

      <Text onPress={onSave} style={styles.button}>
        {t('common.save')}
      </Text>
      <Text onPress={onClear} style={styles.buttonSecondary}>
        Clear
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, gap: 12 },
  title: { fontSize: 20, fontWeight: '700' },
  input: {
    minHeight: 120,
    borderWidth: 1,
    borderColor: '#999',
    borderRadius: 8,
    padding: 12,
    fontFamily: 'System',
  },
  button: {
    paddingVertical: 12,
    textAlign: 'center',
    backgroundColor: '#2563eb',
    color: 'white',
    borderRadius: 8,
    overflow: 'hidden',
  },
  buttonSecondary: {
    paddingVertical: 12,
    textAlign: 'center',
    backgroundColor: '#444',
    color: 'white',
    borderRadius: 8,
    overflow: 'hidden',
  },
})
