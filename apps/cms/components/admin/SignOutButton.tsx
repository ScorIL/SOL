'use client'

import { useRouter } from 'next/navigation'

export function SignOutButton() {
  const router = useRouter()
  return (
    <button
      type="button"
      className="text-sm text-slate-500 hover:text-slate-300"
      onClick={async () => {
        await fetch('/api/auth', { method: 'DELETE' })
        router.push('/login')
        router.refresh()
      }}
    >
      Sign out
    </button>
  )
}
