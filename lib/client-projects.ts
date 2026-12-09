import { getAccessToken } from '@/lib/supabase-auth'
import type { ObjectType } from '@/lib/project-template'

export type ProjectStatus = 'planning' | 'in_progress' | 'review' | 'completed' | 'paused'
export type StageStatus = 'upcoming' | 'in_progress' | 'review' | 'needs_changes' | 'completed'

export interface ProjectStage {
  id: string
  title: string
  description: string | null
  status: StageStatus
  position: number
  start_date: string | null
  due_date: string | null
  started_on?: string | null
  finished_on?: string | null
  progress: number
  responsible_id: string | null
  responsible: { full_name: string; role: string | null; phone: string | null } | null
  project_tasks: ProjectTask[]
}
export interface ProjectTask {
  id: string
  title: string
  position: number
  done: boolean
  assignee_id: string | null
  assignee?: { full_name: string; role: string | null } | null
}
export interface ProjectFile {
  id: string
  file_name: string
  file_type: string | null
  file_size: number | null
  category: 'photo' | 'document' | 'video'
  created_at: string
  stage_id: string | null
  photo_phase: 'before' | 'progress' | 'after' | null
  external_url: string | null
  caption: string | null
  storage_path: string | null
  uploaded_by: string | null
  uploader: { full_name: string; role: string } | null
  /** Signed links, valid for an hour after the page loads. */
  url?: string
  download_url?: string
}
export interface ProjectComment {
  id: string
  stage_id: string | null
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
  receipt_path?: string | null
  receipt_name?: string | null
  construction_step_id?: string | null
  /** Short-lived link to the receipt file. */
  receipt_url?: string
}
export interface ProjectMember {
  user_id: string
  member_role: 'client' | 'manager'
  client_profiles: { full_name: string } | null
}
export interface Project {
  id: string
  title: string
  /** Set when the project is in the trash (only staff see such projects). */
  deleted_at?: string | null
  created_at?: string
  location: string | null
  area: number | null
  project_type: string | null
  object_type: ObjectType | null
  status: ProjectStatus
  progress: number
  total_amount: number | null
  currency: string
  start_date: string | null
  target_date: string | null
  project_stages: ProjectStage[]
  project_files: ProjectFile[]
  /** Building steps with actual dates (only once the studio starts construction tracking). */
  construction_steps?: { id: string; project_id: string; position: number; title: string; start_date: string | null; end_date: string | null }[]
  project_comments: ProjectComment[]
  project_payments: ProjectPayment[]
  project_members: ProjectMember[]
  city?: string | null
  district?: string | null
  /** Residential complex, cottage town or cooperative. */
  complex_name?: string | null
  street?: string | null
  /** Flat, plot or office number. */
  unit?: string | null
  /** What the client wrote when starting the project. */
  wishes?: string | null
  /** Null while a project started by a client waits for the studio. */
  confirmed_at?: string | null
  /** Who created the project (visible to staff only). */
  creator?: { full_name: string } | null
  /** Hand-added client without an account (visible to staff only). */
  contact_id?: string | null
  contact?: { full_name: string } | null
}

const SELECT = [
  'id,title,location,area,project_type,object_type,status,progress,total_amount,currency,start_date,target_date,deleted_at,created_at,contact_id,wishes,confirmed_at,city,district,complex_name,street,unit',
  'contact:client_contacts(full_name)',
  'creator:client_profiles!client_projects_created_by_fkey(full_name)',
  'project_stages(id,title,description,status,position,start_date,due_date,started_on,finished_on,progress,responsible_id,responsible:team_members(full_name,role,phone),project_tasks(id,title,position,done,assignee_id,assignee:team_members(full_name,role)))',
  'project_files(id,file_name,file_type,file_size,category,created_at,stage_id,photo_phase,external_url,caption,storage_path,uploaded_by,uploader:client_profiles(full_name,role))',
  'project_comments(id,stage_id,author_id,body,created_at,client_profiles(full_name,role))',
  'project_payments(id,description,amount,currency,status,paid_at,created_at,receipt_path,receipt_name,construction_step_id)',
  'project_members(user_id,member_role,client_profiles(full_name))',
  'construction_steps(id,project_id,position,title,start_date,end_date)',
].join(',')

const byDate = (a: { created_at: string }, b: { created_at: string }) => a.created_at.localeCompare(b.created_at)
const byPaidDate = (a: ProjectPayment, b: ProjectPayment) => (a.paid_at ?? a.created_at).localeCompare(b.paid_at ?? b.created_at) || a.created_at.localeCompare(b.created_at)

// Projects visible to the signed-in user. RLS limits clients to projects
// they are members of; staff see every project. Returns null on failure.
export async function getProjects({ includeDeleted = false } = {}): Promise<Project[] | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  const token = await getAccessToken()
  if (!url || !key || !token) return null

  try {
    const response = await fetch(`${url.replace(/\/$/, '')}/rest/v1/client_projects?select=${SELECT}${includeDeleted ? '' : '&deleted_at=is.null'}&order=created_at.desc`, {
      headers: { apikey: key, Authorization: `Bearer ${token}` },
      cache: 'no-store',
    })
    if (!response.ok) return null
    const projects = await response.json() as Project[]
    const links = await signFiles(url.replace(/\/$/, ''), key, token, [
      ...projects.flatMap((p) => (p.project_files ?? []).map((file) => file.storage_path)),
      ...projects.flatMap((p) => (p.project_payments ?? []).map((payment) => payment.receipt_path)),
    ])
    return projects.map((project) => ({
      ...project,
      project_stages: [...(project.project_stages ?? [])].sort((a, b) => a.position - b.position)
        .map((stage) => ({ ...stage, project_tasks: [...(stage.project_tasks ?? [])].sort((a, b) => a.position - b.position) })),
      project_files: [...(project.project_files ?? [])].sort(byDate).reverse().map((file) => {
        const link = file.storage_path ? links.get(file.storage_path) : undefined
        return link ? { ...file, url: link, download_url: `${link}&download=${encodeURIComponent(file.file_name)}` } : file
      }),
      project_comments: [...(project.project_comments ?? [])].sort(byDate),
      project_payments: [...(project.project_payments ?? [])].sort(byPaidDate).map((payment) => {
        const link = payment.receipt_path ? links.get(payment.receipt_path) : undefined
        return link ? { ...payment, receipt_url: link } : payment
      }),
      project_members: project.project_members ?? [],
      construction_steps: [...(project.construction_steps ?? [])].sort((a, b) => a.position - b.position),
    }))
  } catch {
    return null
  }
}

export interface ClientOption {
  /** Account id, or contact id for a client added by hand without an account. */
  id: string
  kind: 'account' | 'contact'
  /** When the access link was created (contacts only). */
  invited_at?: string | null
  /** Studio-only mark for accounts: null means a new, not yet confirmed client. */
  confirmed_at?: string | null
  full_name: string
  email: string | null
  created_at: string
  phone: string | null
  city: string | null
  about: string | null
}

// Everyone with a client account, for the "client" picker in /admin. RLS lets only staff list other profiles.
export async function getClientOptions(): Promise<ClientOption[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  const token = await getAccessToken()
  if (!url || !key || !token) return []
  try {
    const base = url.replace(/\/$/, '')
    const headers = { apikey: key, Authorization: `Bearer ${token}` }
    // Accounts plus clients added by hand who have no account yet.
    const [accounts, contacts] = await Promise.all([
      fetch(`${base}/rest/v1/client_profiles?select=id,full_name,email,phone,city,about,created_at,confirmation:client_confirmations!client_confirmations_profile_id_fkey(confirmed_at)&role=eq.client`, { headers, cache: 'no-store' }),
      fetch(`${base}/rest/v1/client_contacts?select=id,full_name,email,phone,city,about,created_at,invited_at&profile_id=is.null`, { headers, cache: 'no-store' }),
    ])
    const list: ClientOption[] = [
      ...(accounts.ok ? await accounts.json() as (Omit<ClientOption, 'kind'> & { confirmation: { confirmed_at: string } | null })[] : [])
        .map(({ confirmation, ...c }) => ({ ...c, kind: 'account' as const, confirmed_at: confirmation?.confirmed_at ?? null })),
      ...(contacts.ok ? await contacts.json() as Omit<ClientOption, 'kind'>[] : []).map((c) => ({ ...c, kind: 'contact' as const })),
    ]
    return list.sort((a, b) => (a.full_name || '').localeCompare(b.full_name || '', 'uk'))
  } catch {
    return []
  }
}

// Private files are shown through short-lived signed links (one request for all files).
async function signFiles(url: string, key: string, token: string, allPaths: (string | null | undefined)[]) {
  const links = new Map<string, string>()
  const paths = allPaths.filter((path): path is string => Boolean(path))
  if (paths.length === 0) return links
  try {
    const response = await fetch(`${url}/storage/v1/object/sign/client-project-files`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ expiresIn: 3600, paths }),
      cache: 'no-store',
    })
    if (!response.ok) return links
    const signed = await response.json() as { path: string | null; signedURL: string | null }[]
    for (const item of signed) {
      if (item.path && item.signedURL) links.set(item.path, `${url}/storage/v1${item.signedURL}`)
    }
  } catch {
    // Without links the files are listed but cannot be opened.
  }
  return links
}
