import * as SecureStore from 'expo-secure-store'

const JWT_KEY = 'sol.jwt'

export async function getJwt(): Promise<string | null> {
  return await SecureStore.getItemAsync(JWT_KEY)
}

export async function setJwt(token: string): Promise<void> {
  await SecureStore.setItemAsync(JWT_KEY, token)
}

export async function clearJwt(): Promise<void> {
  await SecureStore.deleteItemAsync(JWT_KEY)
}
