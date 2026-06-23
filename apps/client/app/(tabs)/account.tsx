import { useEffect, useState } from 'react'
import { Alert } from 'react-native'
import { Stack } from 'expo-router'
import { Button, TextInput, useNativeState } from '@expo/ui'

import { SolScreen } from '@/components/SolScreen'
import { SolText } from '@/components/SolText'
import { apiGet } from '@/lib/api'
import { clearJwt, getJwt, setJwt } from '@/lib/auth'
import { t } from '@/lib/i18n'

type MeProfile = Readonly<{
  userId: string
  role: string
  customerTier: number
  currency: string
}>

type WalletResponse = Readonly<{
  balances: ReadonlyArray<{ currency: string; amountMinor: number }>
}>

export default function AccountTab() {
  const tokenState = useNativeState('')
  const [profile, setProfile] = useState<MeProfile | null>(null)
  const [wallet, setWallet] = useState<WalletResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void (async () => {
      const existing = await getJwt()
      tokenState.value = existing ?? ''
    })()
  }, [tokenState])

  async function loadProfile() {
    setError(null)
    try {
      const [me, wal] = await Promise.all([
        apiGet<MeProfile>('/me'),
        apiGet<WalletResponse>('/me/wallet'),
      ])
      setProfile(me)
      setWallet(wal)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  async function onSave() {
    await setJwt(tokenState.value.trim())
    Alert.alert(t('common.save'), 'JWT saved')
    void loadProfile()
  }

  async function onClear() {
    await clearJwt()
    tokenState.value = ''
    setProfile(null)
    setWallet(null)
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
        <Button label="Load profile & wallet" variant="outlined" onPress={loadProfile} />
        {profile ? (
          <SolText>{`Tier ${profile.customerTier} · ${profile.role} · pref ${profile.currency}`}</SolText>
        ) : null}
        {wallet?.balances.length ? (
          wallet.balances.map((b) => (
            <SolText key={b.currency}>{`${b.currency}: ${b.amountMinor} minor`}</SolText>
          ))
        ) : wallet ? (
          <SolText>Wallet empty</SolText>
        ) : null}
        {error ? <SolText textStyle={{ color: '#ef4444' }}>{error}</SolText> : null}
      </SolScreen>
    </>
  )
}
