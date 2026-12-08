import { getAccessToken } from '@/lib/supabase-auth'

export interface VisitPeriod { views: number; visitors: number }
export interface VisitStats {
  today: VisitPeriod
  week: VisitPeriod
  month: VisitPeriod
  total: VisitPeriod
  top_pages: Array<{ path: string; views: number }>
}
export interface LoginStat {
  email: string
  logins: number
  last_login: string
  last_provider: 'password' | 'google' | 'invite'
}

async function callRpc<T>(name: string): Promise<T | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  const token = await getAccessToken()
  if (!url || !key || !token) return null

  try {
    const response = await fetch(`${url.replace(/\/$/, '')}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: '{}',
      cache: 'no-store',
    })
    if (!response.ok) return null
    return await response.json() as T
  } catch {
    return null
  }
}

// Both return null when the analytics migration has not been run yet.
export const getVisitStats = () => callRpc<VisitStats>('admin_visit_stats')
export const getLoginStats = () => callRpc<LoginStat[]>('admin_login_stats')
