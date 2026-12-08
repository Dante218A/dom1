import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getAuthState } from '@/lib/supabase-auth'
import { ArrowUpRight, BarChart3, Check, FolderKanban, LogIn, ShieldCheck, LogOut } from 'lucide-react'
import { getLoginStats, getVisitStats } from '@/lib/admin-stats'
import { getAdminProjects } from '@/lib/client-projects'

const providerLabels = { password: 'Пароль', google: 'Google', invite: 'Запрошення' } as const
const projectStatus = { planning: 'Планування', in_progress: 'У роботі', review: 'На погодженні', completed: 'Завершено', paused: 'Призупинено' } as const
const stageStatus = { upcoming: 'Попереду', in_progress: 'У роботі', review: 'На погодженні', completed: 'Виконано' } as const
const formatDay = (value: string) => new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value))
const formatMoney = (value: number, currency: string) => new Intl.NumberFormat('uk-UA', { style: 'currency', currency, maximumFractionDigits: 0 }).format(value)
const formatNumber = (value: number) => new Intl.NumberFormat('uk-UA').format(value)
const formatDate = (value: string) => new Intl.DateTimeFormat('uk-UA', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Kyiv' }).format(new Date(value))

export const dynamic = 'force-dynamic'

export default async function AdminPage() {
  const state = await getAuthState()
  if (state.status === 'signed_out') redirect('/login')
  if (state.status !== 'ok') redirect(`/login?error=${state.status === 'not_configured' ? 'auth_not_configured' : state.status}`)
  const { profile } = state
  const [visits, logins, projects] = await Promise.all([getVisitStats(), getLoginStats(), getAdminProjects()])
  const periods = visits ? [
    { label: 'Сьогодні', data: visits.today },
    { label: '7 днів', data: visits.week },
    { label: '30 днів', data: visits.month },
    { label: 'Усього', data: visits.total },
  ] : []
  if (profile.role !== 'admin' && profile.role !== 'staff') redirect('/cabinet')

  return (
    <main className="admin-page">
      <header className="admin-header">
        <Link href="/" className="admin-brand">HUGE WORLD <span>OF DESIGN</span></Link>
        <form action="/api/auth/logout" method="post"><button formAction="/api/auth/logout" formMethod="post"><LogOut size={15}/> Вийти</button></form>
      </header>
      <section className="admin-content">
        <p className="admin-eyebrow"><ShieldCheck size={15}/> SECURE WORKSPACE · {profile.role.toUpperCase()}</p>
        <h1>Панель<br/><em>керування.</em></h1>
        <p className="admin-welcome">Вітаємо, {profile.fullName}. Вхід підтверджено через Supabase.</p>
        <section className="admin-stats" aria-labelledby="admin-projects-title">
          <h2 id="admin-projects-title"><FolderKanban size={18}/> Проєкти</h2>
          {projects === null && <p className="admin-muted">Не вдалося завантажити проєкти.</p>}
          {projects?.length === 0 && <p className="admin-muted">Проєктів поки немає.</p>}
          {projects && projects.length > 0 && (
            <div className="admin-projects">
              {projects.map((project) => {
                const clients = project.project_members.filter((m) => m.member_role === 'client').map((m) => m.client_profiles?.full_name || 'Без імені')
                const paid = project.project_payments.filter((p) => p.status === 'paid').reduce((sum, p) => sum + Number(p.amount), 0)
                return (
                  <article key={project.id} className="admin-project">
                    <header>
                      <div>
                        <h3>{project.title}</h3>
                        <p>{[clients.length ? `Клієнт: ${clients.join(', ')}` : 'Клієнта не призначено', project.location, project.area ? `${project.area} м²` : null].filter(Boolean).join(' · ')}</p>
                      </div>
                      <span className="admin-project-status">{projectStatus[project.status] ?? project.status}</span>
                    </header>
                    <div className="admin-project-progress"><span style={{ width: `${project.progress}%` }}/></div>
                    <div className="admin-project-meta">
                      <span>Прогрес <strong>{project.progress}%</strong></span>
                      {project.total_amount != null && <span>Сплачено <strong>{formatMoney(paid, project.currency)}</strong> з {formatMoney(Number(project.total_amount), project.currency)}</span>}
                      {project.target_date && <span>Завершення <strong>{formatDay(project.target_date)}</strong></span>}
                    </div>
                    {project.project_stages.length > 0 && (
                      <ol className="admin-stages">
                        {project.project_stages.map((stage, index) => (
                          <li key={`${stage.position}-${stage.title}`} className={`is-${stage.status}`}>
                            <span className="admin-stage-mark">{stage.status === 'completed' ? <Check size={12}/> : index + 1}</span>
                            <span className="admin-stage-title">{stage.title}</span>
                            <span className="admin-stage-state">{stageStatus[stage.status] ?? stage.status}{stage.due_date ? ` · ${formatDay(stage.due_date)}` : ''}</span>
                          </li>
                        ))}
                      </ol>
                    )}
                  </article>
                )
              })}
            </div>
          )}
        </section>
        <section className="admin-stats" aria-labelledby="admin-visits-title">
          <h2 id="admin-visits-title"><BarChart3 size={18}/> Відвідування сайту</h2>
          {visits ? <>
            <div className="admin-stat-grid">
              {periods.map(({ label, data }) => (
                <article key={label}>
                  <span>{label}</span>
                  <strong>{formatNumber(data.visitors)}</strong>
                  <small>відвідувачів · {formatNumber(data.views)} переглядів</small>
                </article>
              ))}
            </div>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <caption>Популярні сторінки за 30 днів</caption>
                <thead><tr><th scope="col">Сторінка</th><th scope="col">Перегляди</th></tr></thead>
                <tbody>
                  {visits.top_pages.length === 0
                    ? <tr><td colSpan={2}>Поки що немає переглядів.</td></tr>
                    : visits.top_pages.map((page) => <tr key={page.path}><td><code>{page.path}</code></td><td>{formatNumber(page.views)}</td></tr>)}
                </tbody>
              </table>
            </div>
          </> : <p className="admin-muted">Лічильник ще не підключено: виконайте міграцію <code>202612081200_site_analytics.sql</code> у Supabase.</p>}
        </section>
        <section className="admin-stats" aria-labelledby="admin-logins-title">
          <h2 id="admin-logins-title"><LogIn size={18}/> Входи в особистий простір</h2>
          {logins ? (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead><tr><th scope="col">Email</th><th scope="col">Входів</th><th scope="col">Останній вхід</th><th scope="col">Спосіб</th></tr></thead>
                <tbody>
                  {logins.length === 0
                    ? <tr><td colSpan={4}>Поки що немає входів.</td></tr>
                    : logins.map((row) => (
                      <tr key={row.email}>
                        <td>{row.email}</td>
                        <td>{formatNumber(row.logins)}</td>
                        <td>{formatDate(row.last_login)}</td>
                        <td>{providerLabels[row.last_provider] ?? row.last_provider}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          ) : <p className="admin-muted">Журнал входів з’явиться після міграції <code>202612081200_site_analytics.sql</code>.</p>}
        </section>
        <div className="admin-notice"><ShieldCheck size={18}/><p>Захищений вхід працює на основі ролі в базі даних. Інструменти зміни клієнтських даних ще не активовані, доки не завершимо перевірку прав доступу та початкове налаштування адміністратора.</p></div>
        <Link className="admin-link" href="/cabinet">Переглянути клієнтський кабінет <ArrowUpRight size={16}/></Link>
      </section>
    </main>
  )
}
