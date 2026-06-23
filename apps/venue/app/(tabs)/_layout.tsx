import { NativeTabs } from 'expo-router/unstable-native-tabs'

import Colors from '@/constants/Colors'
import { useColorScheme } from '@/components/useColorScheme'

export default function TabLayout() {
  const colorScheme = useColorScheme()
  const tint = Colors[colorScheme].tint

  return (
    <NativeTabs
      tintColor={tint}
      minimizeBehavior="onScrollDown"
      sidebarAdaptable
      blurEffect="systemMaterial"
    >
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>API</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="antenna.radiowaves.left.and.right" md="wifi" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="offers">
        <NativeTabs.Trigger.Label>Offers</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="tag" md="local_offer" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="two">
        <NativeTabs.Trigger.Label>Sessions</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="doc.text" md="description" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="account">
        <NativeTabs.Trigger.Label>Account</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.circle" md="person" />
      </NativeTabs.Trigger>
    </NativeTabs>
  )
}
