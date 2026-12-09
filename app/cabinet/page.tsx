import { redirect } from 'next/navigation'
import { getAuthState } from '@/lib/supabase-auth'
import { getProjects } from '@/lib/client-projects'
import { getTemplates } from '@/lib/admin-templates'
import { CabinetDemo } from './cabinet-demo'
import { PersonalCabinet } from './personal-cabinet'

export const dynamic = 'force-dynamic'

// Signed-in users see their own cabinet; everyone else sees the demo.
export default async function ClientCabinetPage() {
  const state = await getAuthState()
  if (state.status !== 'ok') return <CabinetDemo />
  // The studio works in one place: the control panel (with a client preview in each project).
  if (state.profile.role === 'admin' || state.profile.role === 'staff') redirect('/admin')

  const [projects, templates] = await Promise.all([getProjects(), getTemplates()])
  return <PersonalCabinet profile={state.profile} projects={projects} templates={templates ?? []} />
}
