import { Platform } from 'react-native'
import * as SecureStore from 'expo-secure-store'

/** Per-app key so client and venue do not share JWT (Expo Go / shared dev storage). */
const JWT_KEY = 'sol.jwt.client'
const LEGACY_JWT_KEY = 'sol.jwt'

function webLocalStorage(): Storage | null {
  if (typeof window === 'undefined') return null
  return window.localStorage
}

async function getItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    return webLocalStorage()?.getItem(key) ?? null
  }
  if (!(await SecureStore.isAvailableAsync())) return null
  return SecureStore.getItemAsync(key)
}

async function setItem(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    webLocalStorage()?.setItem(key, value)
    return
  }
  if (!(await SecureStore.isAvailableAsync())) return
  await SecureStore.setItemAsync(key, value)
}

async function removeItem(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    webLocalStorage()?.removeItem(key)
    return
  }
  if (!(await SecureStore.isAvailableAsync())) return
  await SecureStore.deleteItemAsync(key)
}

async function readJwt(): Promise<string | null> {
  let token = await getItem(JWT_KEY)
  if (token) return token
  const legacy = await getItem(LEGACY_JWT_KEY)
  if (!legacy) return null
  await setItem(JWT_KEY, legacy)
  await removeItem(LEGACY_JWT_KEY)
  return legacy
}

export async function getJwt(): Promise<string | null> {
  return readJwt()
}

export async function setJwt(token: string): Promise<void> {
  await setItem(JWT_KEY, token)
}

export async function clearJwt(): Promise<void> {
  await removeItem(JWT_KEY)
  await removeItem(LEGACY_JWT_KEY)
}
