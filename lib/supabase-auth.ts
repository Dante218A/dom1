import { cookies } from 'next/headers'

export interface AuthenticatedProfile {
  id: string
  email: string
  fullName: string
  role: 'client' | 'staff' | 'admin'
}

const COOKIE_NAME = 'dom1_access_token'

function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) return null
  return { url: url.replace(/\/$/, ''), key }
}

export async function getAuthenticatedProfile(): Promise<AuthenticatedProfile | null> {
  const config = getSupabaseConfig()
  if (!config) return null

  const cookieStore = await cookies()
  const token = cookieStore.get(COOKIE_NAME)?.value
  if (!token) return null

  try {
    const userResponse = await fetch(`${config.url}/auth/v1/user`, {
      headers: { apikey: config.key, Authorization: `Bearer ${token}` },
      cache: 'no-store',
    })
    if (!userResponse.ok) return null

    const user = await userResponse.json() as { id?: string; email?: string }
    if (!user.id || !user.email) return null

    const profileResponse = await fetch(
      `${config.url}/rest/v1/client_profiles?id=eq.${encodeURIComponent(user.id)}&select=id,full_name,role&limit=1`,
      {
        headers: { apikey: config.key, Authorization: `Bearer ${token}` },
        cache: 'no-store',
      },
    )
    if (!profileResponse.ok) return null

    const profiles = await profileResponse.json() as Array<{ id: string; full_name: string; role: string }>
    const profile = profiles[0]
    if (!profile || !['client', 'staff', 'admin'].includes(profile.role)) return null

    return {
      id: profile.id,
      email: user.email,
      fullName: profile.full_name || user.email,
      role: profile.role as AuthenticatedProfile['role'],
    }
  } catch {
    return null
  }
}

export const AUTH_COOKIE_NAME = COOKIE_NAME
