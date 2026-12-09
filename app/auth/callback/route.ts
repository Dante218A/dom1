import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { setSessionCookies, type SupabaseSession } from '@/lib/auth-session'
import { recordLoginEvent } from '@/lib/supabase-auth'
import { getSiteUrl } from '@/lib/site-url'

const PKCE_COOKIE_NAME = 'dom1_pkce_verifier'

function errorCodeFor(description: string | null) {
  // Supabase rejects unknown Google accounts while public sign-ups are off.
  if (description && /signup|sign up|not allowed/i.test(description)) return 'google_no_account'
  return 'google_failed'
}

// Completes Google sign-in: exchanges the one-time code for a session and
// stores the access token the same way as password sign-in.
export async function GET(request: Request) {
  const requestUrl = new URL(request.url)
  const siteUrl = getSiteUrl(requestUrl)
  const redirectTo = (path: string) => {
    const response = NextResponse.redirect(new URL(path, siteUrl))
    response.cookies.set(PKCE_COOKIE_NAME, '', { path: '/', maxAge: 0 })
    response.cookies.set(PKCE_COOKIE_NAME, '', { path: '/auth', maxAge: 0 })
    return response
  }

  const providerError = requestUrl.searchParams.get('error')
  if (providerError) {
    if (providerError === 'access_denied' && !requestUrl.searchParams.get('error_code')) {
      return redirectTo('/login?error=google_cancelled')
    }
    return redirectTo(`/login?error=${errorCodeFor(requestUrl.searchParams.get('error_description'))}`)
  }

  const code = requestUrl.searchParams.get('code')
  const verifier = (await cookies()).get(PKCE_COOKIE_NAME)?.value
  if (!code || !verifier) return redirectTo('/login?error=google_failed')

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!supabaseUrl || !publishableKey) return redirectTo('/login?error=auth_not_configured')

  try {
    const response = await fetch(`${supabaseUrl.replace(/\/$/, '')}/auth/v1/token?grant_type=pkce`, {
      method: 'POST',
      headers: { apikey: publishableKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ auth_code: code, code_verifier: verifier }),
      cache: 'no-store',
    })
    if (!response.ok) return redirectTo('/login?error=google_failed')

    const session = await response.json() as SupabaseSession
    if (!session.access_token) return redirectTo('/login?error=invalid_session')

    await recordLoginEvent(session.access_token, 'google')
    const result = redirectTo('/admin')
    setSessionCookies(result, session, siteUrl.startsWith('https://'))
    return result
  } catch {
    return redirectTo('/login?error=auth_unavailable')
  }
}
