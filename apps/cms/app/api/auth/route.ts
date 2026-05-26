import { NextResponse } from 'next/server'
import { apiBaseUrl, apiFetch } from '@/lib/api'
import { JWT_COOKIE } from '@/lib/auth'

export async function POST(req: Request) {
  const body = (await req.json()) as { token?: string }
  const token = body.token?.trim()
  if (!token) {
    return NextResponse.json({ error: 'token required' }, { status: 400 })
  }

  try {
    await apiFetch('/admin/me/capabilities', { token })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    if (message.includes('fetch failed') || message.includes('ECONNREFUSED')) {
      return NextResponse.json(
        {
          error: `Cannot reach API at ${apiBaseUrl()}. Start it with: yarn workspace @sol/api dev`,
        },
        { status: 503 },
      )
    }
    if (message.includes('401') || message.includes('Unauthorized')) {
      return NextResponse.json(
        {
          error:
            'Invalid JWT (wrong secret or expired). Mint with: yarn workspace @sol/api cms:dev-token',
        },
        { status: 401 },
      )
    }
    if (message.includes('403') || message.includes('Forbidden')) {
      return NextResponse.json(
        {
          error: `JWT valid but no CMS access for this user. Run: yarn workspace @sol/api cms:grant --userId <sub from JWT>`,
        },
        { status: 403 },
      )
    }
    return NextResponse.json(
      {
        error: `Login failed: ${message}. Try: yarn workspace @sol/api cms:dev-token`,
      },
      { status: 401 },
    )
  }

  const res = NextResponse.json({ ok: true })
  res.cookies.set(JWT_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  })
  return res
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true })
  res.cookies.set(JWT_COOKIE, '', { httpOnly: true, path: '/', maxAge: 0 })
  return res
}
