import { useRef } from 'react'
import { StyleSheet, View } from 'react-native'
import { CameraView, useCameraPermissions } from 'expo-camera'
import { Stack, router, type Href } from 'expo-router'
import { Button } from '@expo/ui'
import { parseOrderSessionDeeplink } from '@sol/shared'

import { SolScreen } from '@/components/SolScreen'
import { SolText } from '@/components/SolText'

export default function ScanOrderQrScreen() {
  const [permission, requestPermission] = useCameraPermissions()
  const handled = useRef(false)

  function onScanned(data: string) {
    if (handled.current) return
    const id = parseOrderSessionDeeplink(data)
    if (!id) return
    handled.current = true
    router.replace(`/order/${id}` as Href)
  }

  if (!permission) {
    return (
      <>
        <Stack.Screen options={{ title: 'Scan QR' }} />
        <SolScreen>
          <SolText>Checking camera permission…</SolText>
        </SolScreen>
      </>
    )
  }

  if (!permission.granted) {
    return (
      <>
        <Stack.Screen options={{ title: 'Scan QR' }} />
        <SolScreen title="Camera access">
          <SolText>Allow camera to scan customer order QR codes.</SolText>
          <Button label="Allow camera" onPress={() => void requestPermission()} />
        </SolScreen>
      </>
    )
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Scan QR' }} />
      <View style={styles.cameraWrap}>
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={({ data }) => onScanned(data)}
        />
        <View style={styles.hint}>
          <SolText textStyle={{ textAlign: 'center' }}>Point at customer order QR</SolText>
        </View>
      </View>
    </>
  )
}

const styles = StyleSheet.create({
  cameraWrap: { flex: 1, backgroundColor: '#000' },
  hint: {
    position: 'absolute',
    bottom: 48,
    left: 16,
    right: 16,
    padding: 12,
    borderRadius: 8,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
})
