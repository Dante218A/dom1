import { getAccessToken } from '@/lib/supabase-auth'
import { getSupabaseEnv } from '@/lib/auth-session'

export interface ContactRequest {
  id: string
  created_at: string
  kind: 'consultation' | 'booking'
  name: string
  phone: string
  email: string | null
  project_type: string | null
  message: string | null
  booking_date: string | null
  booking_time: string | null
  meeting_format: 'online' | 'offline' | null
  status: 'new' | 'done'
  deleted_at?: string | null
}

// Latest form requests for staff. Returns null when the migration has not
// been run yet or the request fails.
export async function getContactRequests(): Promise<ContactRequest[] | null> {
  const env = getSupabaseEnv()
  const token = await getAccessToken()
  if (!env || !token) return null
  try {
    const response = await fetch(
      `${env.url}/rest/v1/contact_requests?select=*&order=created_at.desc&limit=200`,
      { headers: { apikey: env.key, Authorization: `Bearer ${token}` }, cache: 'no-store' },
    )
    if (!response.ok) return null
    return await response.json() as ContactRequest[]
  } catch {
    return null
  }
}
