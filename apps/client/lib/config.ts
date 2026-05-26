// For dev we default to localhost; on device use your LAN IP if needed.
export const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://127.0.0.1:3200'
export const SOL_ORIGIN = 'client_app' as const
