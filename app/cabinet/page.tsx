import { getAuthState } from '@/lib/supabase-auth'
import { getClientProjects } from '@/lib/client-projects'
import { CabinetDemo } from './cabinet-demo'
import { PersonalCabinet } from './personal-cabinet'

export const dynamic = 'force-dynamic'

// Signed-in users see their own cabinet; everyone else sees the demo.
export default async function ClientCabinetPage() {
  const state = await getAuthState()
  if (state.status !== 'ok') return <CabinetDemo />

  const projects = await getClientProjects()
  return <PersonalCabinet profile={state.profile} projects={projects} />
}
