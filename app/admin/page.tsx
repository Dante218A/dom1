import Link from 'next/link'
import { redirect } from 'next/navigation'
import { LogOut, ShieldCheck } from 'lucide-react'
import { getAuthState } from '@/lib/supabase-auth'
import { getLoginStats, getVisitStats } from '@/lib/admin-stats'
import { getClientOptions, getProjects } from '@/lib/client-projects'
import { getContactRequests } from '@/lib/contact-requests'
import { getTeam, getTemplates } from '@/lib/admin-templates'
import { getConstruction, getNotifications } from '@/lib/construction'
import { AdminWorkspace } from './admin-workspace'

export const dynamic = 'force-dynamic'

export default async function AdminPage() {
  const state = await getAuthState()
  if (state.status === 'signed_out') redirect('/login')
  if (state.status !== 'ok') redirect(`/login?error=${state.status === 'not_configured' ? 'auth_not_configured' : state.status}`)
  const { profile } = state
  if (profile.role !== 'admin' && profile.role !== 'staff') redirect('/cabinet')

  const [visits, logins, projects, requests, clients, templates, team, construction, notifications] = await Promise.all([
    getVisitStats(), getLoginStats(), getProjects({ includeDeleted: true }), getContactRequests(), getClientOptions(), getTemplates(), getTeam(),
    getConstruction(), getNotifications(),
  ])

  return (
    <main className="admin-page">
      <header className="admin-header">
        <Link href="/" className="admin-brand">HUGE WORLD <span>OF DESIGN</span></Link>
        <form action="/api/auth/logout" method="post"><button type="submit"><LogOut size={15}/> Вийти</button></form>
      </header>
      <section className="admin-content">
        <p className="admin-eyebrow"><ShieldCheck size={15}/> SECURE WORKSPACE · {profile.role.toUpperCase()}</p>
        <h1>Панель<br/><em>керування.</em></h1>
        <AdminWorkspace profile={profile} visits={visits} logins={logins} projects={projects} requests={requests} clients={clients} templates={templates} team={team} construction={construction} notifications={notifications} />
      </section>
    </main>
  )
}
