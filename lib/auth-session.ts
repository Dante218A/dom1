import type { NextResponse } from 'next/server'

// Shared by route handlers and proxy.ts, so nothing here may use next/headers.

export const ACCESS_COOKIE = 'dom1_access_token'
export const REFRESH_COOKIE = 'dom1_refresh_token'

// How long a visitor stays signed in without activity. Every refresh
// restarts this period.
export const REFRESH_MAX_AGE = 60 * 60 * 24 * 30

export interface SupabaseSession {
  access_token?: string
  refresh_token?: string
  expires_in?: number
}

function cookieOptions(secure: boolean, maxAge: number) {
  return { httpOnly: true, secure, sameSite: 'lax' as const, path: '/', maxAge }
}

export function accessMaxAge(session: SupabaseSession) {
  return Math.min(Math.max(session.expires_in ?? 3600, 60), 3600)
}

export function setSessionCookies(response: NextResponse, session: SupabaseSession, secure: boolean) {
  if (!session.access_token) return
  response.cookies.set(ACCESS_COOKIE, session.access_token, cookieOptions(secure, accessMaxAge(session)))
  if (session.refresh_token) {
    response.cookies.set(REFRESH_COOKIE, session.refresh_token, cookieOptions(secure, REFRESH_MAX_AGE))
  }
}

export function clearSessionCookies(response: NextResponse, secure: boolean) {
  response.cookies.set(ACCESS_COOKIE, '', cookieOptions(secure, 0))
  response.cookies.set(REFRESH_COOKIE, '', cookieOptions(secure, 0))
}

// Seconds until the JWT expires, or 0 if it cannot be read.
export function secondsUntilExpiry(token: string | undefined) {
  if (!token) return 0
  try {
    const payload = token.split('.')[1]
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'))
    const exp = (JSON.parse(json) as { exp?: number }).exp
    return typeof exp === 'number' ? exp - Math.floor(Date.now() / 1000) : 0
  } catch {
    return 0
  }
}

export function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) return null
  return { url: url.replace(/\/$/, ''), key }
}
