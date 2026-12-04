import { NextResponse } from 'next/server'
import { AUTH_COOKIE_NAME } from '@/lib/supabase-auth'

const allowedTypes = new Set(['invite', 'signup', 'email', 'recovery', 'magiclink', 'email_change'])

function getSiteUrl(requestUrl: URL) {
  const configuredUrl = process.env.NEXT_PUBLIC_SITE_URL
  if (!configuredUrl) return requestUrl.origin

  try {
    const parsed = new URL(configuredUrl)
    if (parsed.protocol !== 'https:' && parsed.hostname !== 'localhost') return requestUrl.origin
    return parsed.origin
  } catch {
    return requestUrl.origin
  }
}

export async function GET(request: Request) {
  const requestUrl = new URL(request.url)
  const siteUrl = getSiteUrl(requestUrl)
  const tokenHash = requestUrl.searchParams.get('token_hash')
  const type = requestUrl.searchParams.get('type') || 'invite'

  if (!tokenHash || !allowedTypes.has(type)) {
    return NextResponse.redirect(new URL('/login?error=invalid_invite', siteUrl))
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!supabaseUrl || !publishableKey) {
    return NextResponse.redirect(new URL('/login?error=auth_not_configured', siteUrl))
  }

  try {
    const response = await fetch(`${supabaseUrl.replace(/\/$/, '')}/auth/v1/verify`, {
      method: 'POST',
      headers: { apikey: publishableKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ token_hash: tokenHash, type }),
      cache: 'no-store',
    })

    if (!response.ok) {
      return NextResponse.redirect(new URL('/login?error=invite_expired', siteUrl))
    }

    const session = await response.json() as { access_token?: string; expires_in?: number }
    if (!session.access_token) {
      return NextResponse.redirect(new URL('/login?error=invalid_session', siteUrl))
    }

    const result = NextResponse.redirect(new URL('/admin', siteUrl))
    result.cookies.set(AUTH_COOKIE_NAME, session.access_token, {
      httpOnly: true,
      secure: siteUrl.startsWith('https://'),
      sameSite: 'lax',
      path: '/',
      maxAge: Math.min(Math.max(session.expires_in ?? 3600, 60), 3600),
    })
    return result
  } catch {
    return NextResponse.redirect(new URL('/login?error=auth_unavailable', siteUrl))
  }
}
