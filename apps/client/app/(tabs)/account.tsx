import { useCallback, useEffect, useState } from 'react'
import { Alert } from 'react-native'
import { Stack } from 'expo-router'
import { Button, TextInput, useNativeState } from '@expo/ui'

import { SolScreen } from '@/components/SolScreen'
import { SolText } from '@/components/SolText'
import { WalletBadge } from '@/components/WalletBadge'
import { apiGet } from '@/lib/api'
import { clearJwt, getJwt, setJwt } from '@/lib/auth'
import { useWalletRealtime } from '@/lib/useWalletRealtime'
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
  const [showDevJwt, setShowDevJwt] = useState(__DEV__)
  const [profile, setProfile] = useState<MeProfile | null>(null)
  const [wallet, setWallet] = useState<WalletResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void (async () => {
      const existing = await getJwt()
      tokenState.value = existing ?? ''
      if (existing) void loadProfile()
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount: hydrate saved JWT once
  }, [])

  const loadProfile = useCallback(async () => {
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
  }, [])

  useWalletRealtime(profile?.userId ?? null, loadProfile)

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
      <SolScreen title="Your account">
        {profile ? (
          <>
            <SolText textStyle={{ fontSize: 16 }}>
              {`Tier ${profile.customerTier} · ${profile.role}`}
            </SolText>
            <WalletBadge balances={wallet?.balances ?? []} />
            <Button label="Refresh wallet" variant="outlined" onPress={loadProfile} />
          </>
        ) : (
          <SolText textStyle={{ color: '#64748b' }}>
            Sign in with a dev JWT to see your tier and wallet balance.
          </SolText>
        )}

        {showDevJwt ? (
          <>
            <SolText textStyle={{ fontSize: 13, color: '#64748b' }}>Dev: paste JWT from seed:dev</SolText>
            <TextInput
              value={tokenState}
              placeholder="JWT"
              autoCapitalize="none"
              autoCorrect={false}
              multiline
            />
            <Button label={t('common.save')} onPress={onSave} />
            <Button label="Clear" variant="outlined" onPress={onClear} />
          </>
        ) : (
          <Button label="Show dev JWT settings" variant="text" onPress={() => setShowDevJwt(true)} />
        )}

        {error ? <SolText textStyle={{ color: '#ef4444' }}>{error}</SolText> : null}
      </SolScreen>
    </>
  )
}
