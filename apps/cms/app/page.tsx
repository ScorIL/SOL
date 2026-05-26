import { redirect } from 'next/navigation'
import { getJwtFromCookie } from '@/lib/auth'

export default async function HomePage() {
  const jwt = await getJwtFromCookie()
  redirect(jwt ? '/admin' : '/login')
}
