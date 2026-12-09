import { NextResponse, type NextRequest } from 'next/server'
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  REFRESH_MAX_AGE,
  accessMaxAge,
  getSupabaseEnv,
  secondsUntilExpiry,
  type SupabaseSession,
} from '@/lib/auth-session'

const PKCE_COOKIE = 'dom1_pkce_verifier'

// Keeps visitors signed in: when the one-hour access token is missing or
// about to expire, swaps the long-lived refresh token for a new pair.
export async function proxy(request: NextRequest) {
  // Google sign-in: when Supabase sends the visitor back to the home page (or any
  // other page) with the one-time code instead of to /auth/callback, finish the
  // sign-in there. Only when this browser started a Google sign-in itself.
  const { searchParams, pathname } = request.nextUrl
  if (!pathname.startsWith('/auth/') && request.cookies.has(PKCE_COOKIE)
    && (searchParams.has('code') || searchParams.has('error_description'))) {
    const callback = new URL('/auth/callback', request.url)
    for (const key of ['code', 'error', 'error_code', 'error_description']) {
      const value = searchParams.get(key)
      if (value) callback.searchParams.set(key, value)
    }
    return NextResponse.redirect(callback)
  }

  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value
  if (!refreshToken) return NextResponse.next()
  if (secondsUntilExpiry(request.cookies.get(ACCESS_COOKIE)?.value) > 120) return NextResponse.next()

  const env = getSupabaseEnv()
  if (!env) return NextResponse.next()

  const secure = request.nextUrl.protocol === 'https:'
  const options = (maxAge: number) => ({ httpOnly: true, secure, sameSite: 'lax' as const, path: '/', maxAge })

  let response: Response
  try {
    response = await fetch(`${env.url}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: { apikey: env.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refreshToken }),
      cache: 'no-store',
    })
  } catch {
    // Network trouble: let the page decide; try again on the next request.
    return NextResponse.next()
  }

  if (!response.ok) {
    if (response.status >= 400 && response.status < 500) {
      // Revoked or expired: forget it so we stop retrying.
      request.cookies.delete(REFRESH_COOKIE)
      const next = NextResponse.next({ request: { headers: request.headers } })
      next.cookies.set(REFRESH_COOKIE, '', options(0))
      return next
    }
    return NextResponse.next()
  }

  const session = await response.json() as SupabaseSession
  if (!session.access_token || !session.refresh_token) return NextResponse.next()

  // Make the fresh token visible to this request's server components…
  request.cookies.set(ACCESS_COOKIE, session.access_token)
  request.cookies.set(REFRESH_COOKIE, session.refresh_token)
  const next = NextResponse.next({ request: { headers: request.headers } })
  // …and store it in the browser for the following requests.
  next.cookies.set(ACCESS_COOKIE, session.access_token, options(accessMaxAge(session)))
  next.cookies.set(REFRESH_COOKIE, session.refresh_token, options(REFRESH_MAX_AGE))
  return next
}

export const config = {
  matcher: [
    // Pages and API routes; skip static files, images, sign-in callbacks and visit tracking.
    '/((?!_next/static|_next/image|auth/|api/track|api/auth/|favicon|icon|apple-icon|og-image|.*\\.(?:png|jpg|jpeg|svg|webp|ico|txt|xml)$).*)',
  ],
}
