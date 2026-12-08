import { NextResponse, type NextRequest } from 'next/server'
import { ACCESS_COOKIE, clearSessionCookies, getSupabaseEnv } from '@/lib/auth-session'

export async function POST(request: NextRequest) {
  // Revoke the session at Supabase too, so the refresh token stops working.
  const accessToken = request.cookies.get(ACCESS_COOKIE)?.value
  const env = getSupabaseEnv()
  if (accessToken && env) {
    try {
      await fetch(`${env.url}/auth/v1/logout`, {
        method: 'POST',
        headers: { apikey: env.key, Authorization: `Bearer ${accessToken}` },
        cache: 'no-store',
      })
    } catch {
      // Cookies are cleared below regardless.
    }
  }

  const response = NextResponse.redirect(new URL('/login', request.url), { status: 303 })
  clearSessionCookies(response, process.env.NODE_ENV === 'production')
  return response
}
