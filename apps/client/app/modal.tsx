import { Stack, router } from 'expo-router'
import { Button } from '@expo/ui'

import { SolScreen } from '@/components/SolScreen'
import { SolText } from '@/components/SolText'

export default function ModalScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'About SOL' }} />
      <SolScreen>
        <SolText>
          Client app uses Expo SDK 56 native tab bar and @expo/ui controls on iOS and Android.
        </SolText>
        <Button label="Close" variant="outlined" onPress={() => router.back()} />
      </SolScreen>
    </>
  )
}
