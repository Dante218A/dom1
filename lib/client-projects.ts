import { getAccessToken } from '@/lib/supabase-auth'

export interface ClientStage {
  title: string
  status: 'upcoming' | 'in_progress' | 'review' | 'completed'
  position: number
  due_date: string | null
}
export interface ClientProject {
  id: string
  title: string
  location: string | null
  area: number | null
  project_type: string | null
  status: 'planning' | 'in_progress' | 'review' | 'completed' | 'paused'
  progress: number
  target_date: string | null
  project_stages: ClientStage[]
}

// Projects visible to the signed-in user; RLS limits clients to their own.
// Returns null when the request fails, [] when there are none.
export async function getClientProjects(): Promise<ClientProject[] | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  const token = await getAccessToken()
  if (!url || !key || !token) return null

  const select = 'id,title,location,area,project_type,status,progress,target_date,project_stages(title,status,position,due_date)'
  try {
    const response = await fetch(`${url.replace(/\/$/, '')}/rest/v1/client_projects?select=${select}&order=created_at.desc`, {
      headers: { apikey: key, Authorization: `Bearer ${token}` },
      cache: 'no-store',
    })
    if (!response.ok) return null
    const projects = await response.json() as ClientProject[]
    return projects.map((project) => ({
      ...project,
      project_stages: [...(project.project_stages ?? [])].sort((a, b) => a.position - b.position),
    }))
  } catch {
    return null
  }
}

export interface AdminProject extends ClientProject {
  total_amount: number | null
  currency: string
  project_members: Array<{ member_role: 'client' | 'manager'; client_profiles: { full_name: string } | null }>
  project_payments: Array<{ amount: number; status: 'pending' | 'paid' | 'cancelled' }>
}

// All projects for staff (RLS lets staff read every project), with members
// and payments for the admin overview.
export async function getAdminProjects(): Promise<AdminProject[] | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  const token = await getAccessToken()
  if (!url || !key || !token) return null

  const select = [
    'id,title,location,area,project_type,status,progress,target_date,total_amount,currency',
    'project_stages(title,status,position,due_date)',
    'project_members(member_role,client_profiles(full_name))',
    'project_payments(amount,status)',
  ].join(',')
  try {
    const response = await fetch(`${url.replace(/\/$/, '')}/rest/v1/client_projects?select=${select}&order=created_at.desc`, {
      headers: { apikey: key, Authorization: `Bearer ${token}` },
      cache: 'no-store',
    })
    if (!response.ok) return null
    const projects = await response.json() as AdminProject[]
    return projects.map((project) => ({
      ...project,
      project_stages: [...(project.project_stages ?? [])].sort((a, b) => a.position - b.position),
    }))
  } catch {
    return null
  }
}
