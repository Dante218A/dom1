import { getAccessToken } from '@/lib/supabase-auth'
import { getSupabaseEnv } from '@/lib/auth-session'

import type { ConstructionStep, StaffNotification } from '@/lib/construction-shared'

export type { ConstructionStep, StaffNotification }

async function read<T>(path: string): Promise<T | null> {
  const env = getSupabaseEnv()
  const token = await getAccessToken()
  if (!env || !token) return null
  try {
    const response = await fetch(`${env.url}/rest/v1/${path}`, {
      headers: { apikey: env.key, Authorization: `Bearer ${token}` },
      cache: 'no-store',
    })
    return response.ok ? await response.json() as T : null
  } catch {
    return null
  }
}

// Construction steps of every project, in order. Staff see all (RLS).
export async function getConstruction(): Promise<ConstructionStep[]> {
  return await read<ConstructionStep[]>(
    'construction_steps?select=id,project_id,position,title,start_date,end_date,'
    + 'starter:client_profiles!construction_steps_started_by_fkey(full_name),'
    + 'finisher:client_profiles!construction_steps_finished_by_fkey(full_name)'
    + '&order=project_id.asc,position.asc',
  ) ?? []
}

// The signed-in person's own notifications, newest first.
export async function getNotifications(): Promise<StaffNotification[]> {
  return await read<StaffNotification[]>(
    'staff_notifications?select=id,project_id,kind,title,body,created_at,read_at&order=created_at.desc&limit=60',
  ) ?? []
}
