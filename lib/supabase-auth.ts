import { ACCESS_COOKIE } from '@/lib/auth-session'
import { cookies } from 'next/headers'

export interface AuthenticatedProfile {
  id: string
  email: string
  fullName: string
  role: 'client' | 'staff' | 'admin'
}

const COOKIE_NAME = ACCESS_COOKIE

function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) return null
  return { url: url.replace(/\/$/, ''), key }
}

export type AuthState =
  | { status: 'ok'; profile: AuthenticatedProfile }
  | { status: 'not_configured' | 'signed_out' | 'session_expired' | 'profile_unavailable' | 'no_profile' | 'auth_unavailable' }

export async function getAuthState(): Promise<AuthState> {
  const config = getSupabaseConfig()
  if (!config) return { status: 'not_configured' }

  const cookieStore = await cookies()
  const token = cookieStore.get(COOKIE_NAME)?.value
  if (!token) return { status: 'signed_out' }

  try {
    const userResponse = await fetch(`${config.url}/auth/v1/user`, {
      headers: { apikey: config.key, Authorization: `Bearer ${token}` },
      cache: 'no-store',
    })
    if (!userResponse.ok) return { status: 'session_expired' }

    const user = await userResponse.json() as { id?: string; email?: string }
    if (!user.id || !user.email) return { status: 'session_expired' }

    const profileResponse = await fetch(
      `${config.url}/rest/v1/client_profiles?id=eq.${encodeURIComponent(user.id)}&select=id,full_name,role&limit=1`,
      {
        headers: { apikey: config.key, Authorization: `Bearer ${token}` },
        cache: 'no-store',
      },
    )
    // A missing table (migration not run) or a database error lands here.
    if (!profileResponse.ok) return { status: 'profile_unavailable' }

    const profiles = await profileResponse.json() as Array<{ id: string; full_name: string; role: string }>
    const profile = profiles[0]
    if (!profile || !['client', 'staff', 'admin'].includes(profile.role)) return { status: 'no_profile' }

    return {
      status: 'ok',
      profile: {
        id: profile.id,
        email: user.email,
        fullName: profile.full_name || user.email,
        role: profile.role as AuthenticatedProfile['role'],
      },
    }
  } catch {
    return { status: 'auth_unavailable' }
  }
}

export async function getAuthenticatedProfile(): Promise<AuthenticatedProfile | null> {
  const state = await getAuthState()
  return state.status === 'ok' ? state.profile : null
}

export const AUTH_COOKIE_NAME = COOKIE_NAME

export async function getAccessToken() {
  return (await cookies()).get(COOKIE_NAME)?.value ?? null
}

// Adds a row to the sign-in log. Failures are ignored so that a missing
// table or a network hiccup never blocks the sign-in itself.
export async function recordLoginEvent(accessToken: string, provider: 'password' | 'google' | 'invite') {
  const config = getSupabaseConfig()
  if (!config) return
  try {
    await fetch(`${config.url}/rest/v1/login_events`, {
      method: 'POST',
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({ provider }),
      cache: 'no-store',
    })
  } catch {
    // ignore
  }
}
