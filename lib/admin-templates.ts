import { getAccessToken } from '@/lib/supabase-auth'
import { getSupabaseEnv } from '@/lib/auth-session'
import type { ObjectType } from '@/lib/project-template'

export interface TemplateTask { id: string; title: string; position: number }
export interface TemplateStage {
  id: string
  title: string
  description: string | null
  duration_days: number | null
  position: number
  template_tasks: TemplateTask[]
}
export interface ProjectTemplate {
  id: string
  title: string
  description: string | null
  object_type: ObjectType | null
  tagline: string | null
  sort_order: number
  updated_at: string
  template_stages: TemplateStage[]
}
export interface TeamMember {
  id: string
  full_name: string
  role: string | null
  phone: string | null
  profile_id?: string | null
  /** The site account this person signs in with (gives access to the control panel). */
  account?: { full_name: string | null; email: string | null } | null
}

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

const byPosition = (a: { position: number }, b: { position: number }) => a.position - b.position

// All project templates with their stages and tasks in order. Staff only (RLS).
export async function getTemplates(): Promise<ProjectTemplate[] | null> {
  const templates = await read<ProjectTemplate[]>(
    'project_templates?select=id,title,description,object_type,tagline,sort_order,updated_at,template_stages(id,title,description,duration_days,position,template_tasks(id,title,position))&order=sort_order.asc,title.asc',
  )
  return templates?.map((template) => ({
    ...template,
    template_stages: [...(template.template_stages ?? [])].sort(byPosition).map((stage) => ({
      ...stage,
      template_tasks: [...(stage.template_tasks ?? [])].sort(byPosition),
    })),
  })) ?? null
}

// The studio team: foremen and specialists who can be put in charge of stages and tasks.
export async function getTeam(): Promise<TeamMember[] | null> {
  return read<TeamMember[]>('team_members?select=id,full_name,role,phone,profile_id,account:client_profiles(full_name,email)&order=full_name.asc')
}
