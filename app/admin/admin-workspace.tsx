'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  ArrowLeft, ArrowUpRight, BarChart3, CheckCircle2, ChevronRight, FolderKanban, FolderOpen,
  LayoutDashboard, LogIn, MessageCircle, Users, Wallet,
} from 'lucide-react'
import { ProjectDetail, type ProjectTab } from '@/components/project-detail'
import type { AuthenticatedProfile } from '@/lib/supabase-auth'
import type { Project } from '@/lib/client-projects'
import type { LoginStat, VisitStats } from '@/lib/admin-stats'
import { formatDay, formatMoney, initials, projectMeta, projectStatusLabel, projectSummary } from '@/lib/project-format'

type Section = 'overview' | 'projects' | 'visits' | 'logins'

const providerLabels = { password: 'Пароль', google: 'Google', invite: 'Запрошення' } as const
const formatNumber = (value: number) => new Intl.NumberFormat('uk-UA').format(value)
const formatDateTime = (value: string) =>
  new Intl.DateTimeFormat('uk-UA', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Kyiv' }).format(new Date(value))

const sections: { id: Section; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Огляд', icon: LayoutDashboard },
  { id: 'projects', label: 'Проєкти', icon: FolderKanban },
  { id: 'visits', label: 'Відвідування сайту', icon: BarChart3 },
  { id: 'logins', label: 'Входи клієнтів', icon: LogIn },
]
const projectTabs: { id: ProjectTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Огляд проєкту', icon: LayoutDashboard },
  { id: 'stages', label: 'Етапи', icon: CheckCircle2 },
  { id: 'files', label: 'Документи', icon: FolderOpen },
  { id: 'messages', label: 'Коментарі', icon: MessageCircle },
  { id: 'payments', label: 'Платежі', icon: Wallet },
]

export function AdminWorkspace({ profile, visits, logins, projects }: {
  profile: AuthenticatedProfile
  visits: VisitStats | null
  logins: LoginStat[] | null
  projects: Project[] | null
}) {
  const [section, setSection] = useState<Section>('overview')
  const [projectId, setProjectId] = useState<string | null>(null)
  const [tab, setTab] = useState<ProjectTab>('overview')
  const project = projects?.find((p) => p.id === projectId) ?? null

  const openProject = (id: string) => { setSection('projects'); setProjectId(id); setTab('overview') }
  const openSection = (id: Section) => { setSection(id); setProjectId(null) }

  const activeProjects = projects?.filter((p) => p.status !== 'completed').length ?? 0
  const clientCount = new Set(projects?.flatMap((p) => p.project_members.filter((m) => m.member_role === 'client').map((m) => m.user_id)) ?? []).size

  return (
    <div className="cabinet-workspace admin-workspace">
      <aside className="cabinet-sidebar">
        <div className="cabinet-client">
          <span className="cabinet-avatar">{initials(profile.fullName)}</span>
          <span><strong>{profile.fullName}</strong><small>{profile.role === 'admin' ? 'Адміністратор' : 'Співробітник'}</small></span>
        </div>
        <nav aria-label="Розділи панелі">
          {sections.map(({ id, label, icon: Icon }) => (
            <div key={id}>
              <button className={section === id && !(id === 'projects' && project) ? 'is-active' : ''} onClick={() => openSection(id)}>
                <Icon /><span>{label}</span>
                {id === 'projects' && projects && projects.length > 0 && <i>{projects.length}</i>}
              </button>
              {id === 'projects' && section === 'projects' && projects && projects.length > 0 && (
                <div className="admin-subnav">
                  {projects.map((p) => (
                    <div key={p.id}>
                      <button className={projectId === p.id ? 'is-active' : ''} onClick={() => openProject(p.id)}>
                        <span>{p.title}</span>
                      </button>
                      {projectId === p.id && (
                        <div className="admin-subnav admin-subnav--tabs">
                          {projectTabs.map(({ id: tabId, label: tabLabel, icon: TabIcon }) => (
                            <button key={tabId} className={tab === tabId ? 'is-active' : ''} onClick={() => setTab(tabId)}>
                              <TabIcon /><span>{tabLabel}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </nav>
        <div className="cabinet-help is-persistent">
          <span>Перегляд як клієнт</span>
          <Link href="/cabinet">Мій кабінет <ArrowUpRight /></Link>
          <Link href="/">Сайт студії <ArrowUpRight /></Link>
        </div>
      </aside>

      <div className="cabinet-content">
        {section === 'overview' && (
          <>
            <div className="cabinet-section-title"><div><span>01 / DASHBOARD</span><h2>Огляд</h2></div></div>
            <div className="cabinet-stat-grid admin-stat-four">
              <article><span>АКТИВНІ ПРОЄКТИ</span><strong>{formatNumber(activeProjects)}</strong><small>з {formatNumber(projects?.length ?? 0)} усього</small></article>
              <article><span>КЛІЄНТИ В ПРОЄКТАХ</span><strong>{formatNumber(clientCount)}</strong><small>призначені до проєктів</small></article>
              <article><span>ВІДВІДУВАЧІ СЬОГОДНІ</span><strong>{visits ? formatNumber(visits.today.visitors) : '—'}</strong><small>{visits ? `${formatNumber(visits.today.views)} переглядів` : 'лічильник не підключено'}</small></article>
              <article><span>ВХОДІВ У КАБІНЕТ</span><strong>{logins ? formatNumber(logins.reduce((s, l) => s + Number(l.logins), 0)) : '—'}</strong><small>{logins ? `${formatNumber(logins.length)} користувачів` : 'журнал не підключено'}</small></article>
            </div>
            <section className="cabinet-panel">
              <div className="cabinet-panel-heading"><h3>Проєкти</h3><button onClick={() => openSection('projects')}>Усі проєкти <ChevronRight /></button></div>
              <ProjectList projects={projects} onOpen={openProject} compact />
            </section>
          </>
        )}

        {section === 'projects' && !project && (
          <>
            <div className="cabinet-section-title"><div><span>02 / PROJECTS</span><h2>Проєкти</h2></div></div>
            <ProjectList projects={projects} onOpen={openProject} />
          </>
        )}

        {section === 'projects' && project && (
          <>
            <button className="admin-back" onClick={() => setProjectId(null)}><ArrowLeft /> Усі проєкти</button>
            <div className="admin-project-head">
              <strong>{project.title}</strong>
              <small>{[`Клієнт: ${projectSummary(project).clients.join(', ') || 'не призначено'}`, projectMeta(project)].filter(Boolean).join(' · ')}</small>
            </div>
            <div className="admin-tab-pills" role="tablist">
              {projectTabs.map(({ id, label }) => (
                <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'is-active' : ''} onClick={() => setTab(id)}>{label}</button>
              ))}
            </div>
            <ProjectDetail project={project} tab={tab} onTab={setTab} currentUserId={profile.id} />
          </>
        )}

        {section === 'visits' && (
          <>
            <div className="cabinet-section-title"><div><span>03 / ANALYTICS</span><h2>Відвідування сайту</h2></div></div>
            {visits ? (
              <>
                <div className="cabinet-stat-grid admin-stat-four">
                  {[['Сьогодні', visits.today], ['7 днів', visits.week], ['30 днів', visits.month], ['Усього', visits.total]].map(([label, data]) => {
                    const period = data as VisitStats['today']
                    return <article key={label as string}><span>{(label as string).toUpperCase()}</span><strong>{formatNumber(period.visitors)}</strong><small>відвідувачів · {formatNumber(period.views)} переглядів</small></article>
                  })}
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
              </>
            ) : <p className="admin-muted">Лічильник ще не підключено: виконайте міграцію <code>202612081200_site_analytics.sql</code> у Supabase.</p>}
          </>
        )}

        {section === 'logins' && (
          <>
            <div className="cabinet-section-title"><div><span>04 / ACCOUNTS</span><h2>Входи клієнтів</h2></div><span className="cabinet-status"><Users size={13} /> {logins?.length ?? 0}</span></div>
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
                          <td>{formatDateTime(row.last_login)}</td>
                          <td>{providerLabels[row.last_provider] ?? row.last_provider}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="admin-muted">Журнал входів з’явиться після міграції <code>202612081200_site_analytics.sql</code>.</p>}
          </>
        )}
      </div>
    </div>
  )
}

function ProjectList({ projects, onOpen, compact = false }: { projects: Project[] | null; onOpen: (id: string) => void; compact?: boolean }) {
  if (projects === null) return <p className="admin-muted">Не вдалося завантажити проєкти.</p>
  if (projects.length === 0) return <p className="admin-muted">Проєктів поки немає.</p>
  return (
    <div className={compact ? 'admin-project-rows' : 'admin-projects'}>
      {projects.map((project) => {
        const summary = projectSummary(project)
        return (
          <button key={project.id} className="admin-project" onClick={() => onOpen(project.id)}>
            <span className="admin-project-top">
              <span>
                <strong>{project.title}</strong>
                <small>{summary.clients.length ? `Клієнт: ${summary.clients.join(', ')}` : 'Клієнта не призначено'}{projectMeta(project) ? ` · ${projectMeta(project)}` : ''}</small>
              </span>
              <span className="admin-project-status">{projectStatusLabel[project.status]}</span>
            </span>
            <span className="admin-project-progress"><span style={{ width: `${project.progress}%` }} /></span>
            <span className="admin-project-meta">
              <span>Прогрес <strong>{project.progress}%</strong></span>
              <span>Етап <strong>{summary.current?.title ?? '—'}</strong></span>
              {!compact && summary.total > 0 && <span>Сплачено <strong>{formatMoney(summary.paid, project.currency)}</strong> з {formatMoney(summary.total, project.currency)}</span>}
              {!compact && project.target_date && <span>Завершення <strong>{formatDay(project.target_date)}</strong></span>}
            </span>
          </button>
        )
      })}
    </div>
  )
}
