import { NextResponse } from 'next/server'
import { setSessionCookies, type SupabaseSession } from '@/lib/auth-session'
import { recordLoginEvent } from '@/lib/supabase-auth'
import { getSiteUrl } from '@/lib/site-url'

const allowedTypes = new Set(['invite', 'signup', 'email', 'recovery', 'magiclink', 'email_change'])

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

    const session = await response.json() as SupabaseSession
    if (!session.access_token) {
      return NextResponse.redirect(new URL('/login?error=invalid_session', siteUrl))
    }

    await recordLoginEvent(session.access_token, 'invite')
    const result = NextResponse.redirect(new URL('/admin', siteUrl))
    setSessionCookies(result, session, siteUrl.startsWith('https://'))
    return result
  } catch {
    return NextResponse.redirect(new URL('/login?error=auth_unavailable', siteUrl))
  }
}
