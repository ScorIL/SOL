import { useEffect } from 'react'
import { Alert } from 'react-native'
import { Stack } from 'expo-router'
import { Button, TextInput, useNativeState } from '@expo/ui'

import { SolScreen } from '@/components/SolScreen'
import { SolText } from '@/components/SolText'
import { clearJwt, getJwt, setJwt } from '@/lib/auth'
import { t } from '@/lib/i18n'

export default function AccountTab() {
  const tokenState = useNativeState('')

  useEffect(() => {
    void (async () => {
      const existing = await getJwt()
      tokenState.value = existing ?? ''
    })()
  }, [tokenState])

  async function onSave() {
    await setJwt(tokenState.value.trim())
    Alert.alert(t('common.save'), 'JWT saved')
  }

  async function onClear() {
    await clearJwt()
    tokenState.value = ''
    Alert.alert(t('common.close'), 'JWT cleared')
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Account' }} />
      <SolScreen>
        <SolText>Paste JWT token to authorize API requests.</SolText>
        <TextInput
          value={tokenState}
          placeholder="JWT"
          autoCapitalize="none"
          autoCorrect={false}
          multiline
        />
        <Button label={t('common.save')} onPress={onSave} />
        <Button label="Clear" variant="outlined" onPress={onClear} />
      </SolScreen>
    </>
  )
}
