import { createHash, randomBytes } from 'node:crypto'
import { NextResponse } from 'next/server'
import { getSiteUrl } from '@/lib/site-url'

const PKCE_COOKIE_NAME = 'dom1_pkce_verifier'

// Starts Google sign-in through Supabase using the PKCE flow: the verifier
// stays in an HttpOnly cookie and only its hash goes to Supabase.
export async function GET(request: Request) {
  const requestUrl = new URL(request.url)
  const siteUrl = getSiteUrl(requestUrl)

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!supabaseUrl || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    return NextResponse.redirect(new URL('/login?error=auth_not_configured', siteUrl))
  }

  const verifier = randomBytes(32).toString('base64url')
  const challenge = createHash('sha256').update(verifier).digest('base64url')

  const authorizeUrl = new URL(`${supabaseUrl.replace(/\/$/, '')}/auth/v1/authorize`)
  authorizeUrl.searchParams.set('provider', 'google')
  authorizeUrl.searchParams.set('redirect_to', `${siteUrl}/auth/callback`)
  authorizeUrl.searchParams.set('code_challenge', challenge)
  authorizeUrl.searchParams.set('code_challenge_method', 's256')

  const response = NextResponse.redirect(authorizeUrl)
  response.cookies.set(PKCE_COOKIE_NAME, verifier, {
    httpOnly: true,
    secure: siteUrl.startsWith('https://'),
    sameSite: 'lax',
    // Whole site: Supabase may send the visitor back to the home page instead of
    // /auth/callback, and the proxy then forwards the code there.
    path: '/',
    maxAge: 600,
  })
  return response
}
