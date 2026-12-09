import { getAccessToken } from '@/lib/supabase-auth'

export type ProjectStatus = 'planning' | 'in_progress' | 'review' | 'completed' | 'paused'
export type StageStatus = 'upcoming' | 'in_progress' | 'review' | 'completed'

export interface ProjectStage {
  id: string
  title: string
  description: string | null
  status: StageStatus
  position: number
  due_date: string | null
}
export interface ProjectFile {
  id: string
  file_name: string
  file_type: string | null
  file_size: number | null
  category: string
  created_at: string
}
export interface ProjectComment {
  id: string
  author_id: string
  body: string
  created_at: string
  client_profiles: { full_name: string; role: string } | null
}
export interface ProjectPayment {
  id: string
  description: string
  amount: number
  currency: string
  status: 'pending' | 'paid' | 'cancelled'
  paid_at: string | null
  created_at: string
}
export interface ProjectMember {
  user_id: string
  member_role: 'client' | 'manager'
  client_profiles: { full_name: string } | null
}
export interface Project {
  id: string
  title: string
  location: string | null
  area: number | null
  project_type: string | null
  status: ProjectStatus
  progress: number
  total_amount: number | null
  currency: string
  start_date: string | null
  target_date: string | null
  project_stages: ProjectStage[]
  project_files: ProjectFile[]
  project_comments: ProjectComment[]
  project_payments: ProjectPayment[]
  project_members: ProjectMember[]
}

const SELECT = [
  'id,title,location,area,project_type,status,progress,total_amount,currency,start_date,target_date',
  'project_stages(id,title,description,status,position,due_date)',
  'project_files(id,file_name,file_type,file_size,category,created_at)',
  'project_comments(id,author_id,body,created_at,client_profiles(full_name,role))',
  'project_payments(id,description,amount,currency,status,paid_at,created_at)',
  'project_members(user_id,member_role,client_profiles(full_name))',
].join(',')

const byDate = (a: { created_at: string }, b: { created_at: string }) => a.created_at.localeCompare(b.created_at)

// Projects visible to the signed-in user. RLS limits clients to projects
// they are members of; staff see every project. Returns null on failure.
export async function getProjects(): Promise<Project[] | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  const token = await getAccessToken()
  if (!url || !key || !token) return null

  try {
    const response = await fetch(`${url.replace(/\/$/, '')}/rest/v1/client_projects?select=${SELECT}&order=created_at.desc`, {
      headers: { apikey: key, Authorization: `Bearer ${token}` },
      cache: 'no-store',
    })
    if (!response.ok) return null
    const projects = await response.json() as Project[]
    return projects.map((project) => ({
      ...project,
      project_stages: [...(project.project_stages ?? [])].sort((a, b) => a.position - b.position),
      project_files: [...(project.project_files ?? [])].sort(byDate).reverse(),
      project_comments: [...(project.project_comments ?? [])].sort(byDate),
      project_payments: [...(project.project_payments ?? [])].sort(byDate),
      project_members: project.project_members ?? [],
    }))
  } catch {
    return null
  }
}

export interface ClientOption {
  id: string
  full_name: string
}

// Everyone with a client account, for the "client" picker in /admin. RLS lets only staff list other profiles.
export async function getClientOptions(): Promise<ClientOption[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  const token = await getAccessToken()
  if (!url || !key || !token) return []
  try {
    const response = await fetch(`${url.replace(/\/$/, '')}/rest/v1/client_profiles?select=id,full_name&role=eq.client&order=full_name.asc`, {
      headers: { apikey: key, Authorization: `Bearer ${token}` },
      cache: 'no-store',
    })
    return response.ok ? await response.json() as ClientOption[] : []
  } catch {
    return []
  }
}
