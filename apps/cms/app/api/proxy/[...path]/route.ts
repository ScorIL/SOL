import { NextRequest, NextResponse } from 'next/server'
import { apiFetch, apiBaseUrl } from '@/lib/api'
import { getJwtFromCookie } from '@/lib/auth'

async function forward(req: NextRequest, path: string) {
  const token = await getJwtFromCookie()
  if (!token) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const url = `${apiBaseUrl()}${path}${req.nextUrl.search}`
  const init: RequestInit = {
    method: req.method,
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    const body = await req.text()
    if (body) {
      init.body = body
      ;(init.headers as Record<string, string>)['Content-Type'] =
        req.headers.get('content-type') ?? 'application/json'
    }
  }

  const res = await fetch(url, init)
  const text = await res.text()
  return new NextResponse(text, {
    status: res.status,
    headers: { 'Content-Type': res.headers.get('content-type') ?? 'application/json' },
  })
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params
  return forward(req, `/admin/${path.join('/')}`)
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params
  return forward(req, `/admin/${path.join('/')}`)
}

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params
  return forward(req, `/admin/${path.join('/')}`)
}
