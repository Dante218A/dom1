import { randomUUID } from 'node:crypto'
import { NextResponse } from 'next/server'

const VISITOR_COOKIE = 'dom1_vid'
const BOT_PATTERN = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse/i
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Records one page view. The visitor cookie is a random id used only to
// count distinct visitors; it carries no personal data.
export async function POST(request: Request) {
  const origin = request.headers.get('origin')
  const host = request.headers.get('host')
  if (origin && host && new URL(origin).host !== host) {
    return new NextResponse(null, { status: 403 })
  }
  if (BOT_PATTERN.test(request.headers.get('user-agent') ?? '')) {
    return new NextResponse(null, { status: 204 })
  }

  let path = ''
  try {
    const body = await request.json() as { path?: unknown }
    path = typeof body.path === 'string' ? body.path : ''
  } catch {
    return new NextResponse(null, { status: 400 })
  }
  if (!path.startsWith('/') || path.length > 300 || path.startsWith('/api/')) {
    return new NextResponse(null, { status: 400 })
  }

  const cookieHeader = request.headers.get('cookie') ?? ''
  const existing = cookieHeader.split(/;\s*/).find((part) => part.startsWith(`${VISITOR_COOKIE}=`))?.slice(VISITOR_COOKIE.length + 1)
  const visitorId = existing && UUID_PATTERN.test(existing) ? existing : randomUUID()

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (url && key) {
    try {
      await fetch(`${url.replace(/\/$/, '')}/rest/v1/page_views`, {
        method: 'POST',
        headers: { apikey: key, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify({ path, visitor_id: visitorId }),
        cache: 'no-store',
      })
    } catch {
      // A failed count must never break the page.
    }
  }

  const response = new NextResponse(null, { status: 204 })
  if (visitorId !== existing) {
    response.cookies.set(VISITOR_COOKIE, visitorId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 365,
    })
  }
  return response
}
