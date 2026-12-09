'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  ArrowLeft, ArrowUpRight, BarChart3, CheckCircle2, ChevronRight, FolderKanban, FolderOpen,
  Inbox, LayoutDashboard, LogIn, Mail, MessageCircle, Pencil, Phone, Plus, Users, Wallet,
} from 'lucide-react'
import { ProjectDetail, type ProjectTab } from '@/components/project-detail'
import type { AuthenticatedProfile } from '@/lib/supabase-auth'
import type { ClientOption, Project } from '@/lib/client-projects'
import { ProjectFormDialog, StageEditor } from './project-editor'
import type { LoginStat, VisitStats } from '@/lib/admin-stats'
import type { ContactRequest } from '@/lib/contact-requests'
import { formatDay, formatMoney, initials, projectMeta, projectStatusLabel, projectSummary } from '@/lib/project-format'

type Section = 'overview' | 'requests' | 'projects' | 'visits' | 'logins'

const providerLabels = { password: 'Пароль', google: 'Google', invite: 'Запрошення' } as const
const formatNumber = (value: number) => new Intl.NumberFormat('uk-UA').format(value)
const formatDateTime = (value: string) =>
  new Intl.DateTimeFormat('uk-UA', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Kyiv' }).format(new Date(value))

const sections: { id: Section; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Огляд', icon: LayoutDashboard },
  { id: 'requests', label: 'Заявки', icon: Inbox },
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

export function AdminWorkspace({ profile, visits, logins, projects, requests: initialRequests, clients }: {
  profile: AuthenticatedProfile
  clients: ClientOption[]
  requests: ContactRequest[] | null
  visits: VisitStats | null
  logins: LoginStat[] | null
  projects: Project[] | null
}) {
  const [section, setSection] = useState<Section>('overview')
  const [projectId, setProjectId] = useState<string | null>(null)
  const [tab, setTab] = useState<ProjectTab>('overview')
  const project = projects?.find((p) => p.id === projectId) ?? null
  const [requests, setRequests] = useState(initialRequests)
  const [dialog, setDialog] = useState<'new' | 'edit' | null>(null)
  const newRequests = requests?.filter((r) => r.status === 'new').length ?? 0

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
                {id === 'requests' && newRequests > 0 && <i>{newRequests}</i>}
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
            {newRequests > 0 && (
              <section className="cabinet-panel admin-requests-alert">
                <div className="cabinet-panel-heading"><h3>Нові заявки: {formatNumber(newRequests)}</h3><button onClick={() => openSection('requests')}>Переглянути <ChevronRight /></button></div>
              </section>
            )}
            <section className="cabinet-panel">
              <div className="cabinet-panel-heading"><h3>Проєкти</h3><button onClick={() => openSection('projects')}>Усі проєкти <ChevronRight /></button></div>
              <ProjectList projects={projects} onOpen={openProject} compact />
            </section>
          </>
        )}

        {section === 'requests' && (
          <>
            <div className="cabinet-section-title"><div><span>02 / REQUESTS</span><h2>Заявки з сайту</h2></div><span className="cabinet-status"><Inbox size={13} /> нових: {newRequests}</span></div>
            <RequestList requests={requests} onChange={(id, status) => setRequests((list) => list?.map((r) => r.id === id ? { ...r, status } : r) ?? list)} />
          </>
        )}

        {section === 'projects' && !project && (
          <>
            <div className="cabinet-section-title">
              <div><span>03 / PROJECTS</span><h2>Проєкти</h2></div>
              <button type="button" className="pe-btn pe-btn-solid pe-new" onClick={() => setDialog('new')}><Plus /> Новий проєкт</button>
            </div>
            <ProjectList projects={projects} onOpen={openProject} />
          </>
        )}

        {section === 'projects' && project && (
          <>
            <button className="admin-back" onClick={() => setProjectId(null)}><ArrowLeft /> Усі проєкти</button>
            <div className="admin-project-head">
              <span className="pe-head-row">
                <strong>{project.title}</strong>
                <button type="button" className="pe-btn pe-btn-ghost" onClick={() => setDialog('edit')}><Pencil /> Редагувати</button>
              </span>
              <small>{[`Клієнт: ${projectSummary(project).clients.join(', ') || 'не призначено'}`, projectMeta(project)].filter(Boolean).join(' · ')}</small>
            </div>
            <div className="admin-tab-pills" role="tablist">
              {projectTabs.map(({ id, label }) => (
                <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'is-active' : ''} onClick={() => setTab(id)}>{label}</button>
              ))}
            </div>
            {tab === 'stages'
              ? <StageEditor project={project} />
              : <ProjectDetail project={project} tab={tab} onTab={setTab} currentUserId={profile.id} />}
          </>
        )}

        {dialog && (
          <ProjectFormDialog
            project={dialog === 'edit' && project ? project : undefined}
            clients={clients}
            onClose={() => setDialog(null)}
            onSaved={(id) => {
              setDialog(null)
              if (id) { setSection('projects'); setProjectId(id); if (dialog === 'new') setTab('stages') } else setProjectId(null)
            }}
          />
        )}

        {section === 'visits' && (
          <>
            <div className="cabinet-section-title"><div><span>04 / ANALYTICS</span><h2>Відвідування сайту</h2></div></div>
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
            <div className="cabinet-section-title"><div><span>05 / ACCOUNTS</span><h2>Входи клієнтів</h2></div><span className="cabinet-status"><Users size={13} /> {logins?.length ?? 0}</span></div>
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

const formatLabels = { online: 'Онлайн', offline: 'Особиста зустріч' } as const

function RequestList({ requests, onChange }: { requests: ContactRequest[] | null; onChange: (id: string, status: ContactRequest['status']) => void }) {
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')
  if (requests === null) return <p className="admin-muted">Заявки з’являться після міграції <code>202612081400_contact_requests.sql</code> у Supabase.</p>
  if (requests.length === 0) return <p className="admin-muted">Заявок поки немає. Коли хтось заповнить форму на сайті, вона з’явиться тут.</p>

  async function toggle(request: ContactRequest) {
    const status = request.status === 'new' ? 'done' : 'new'
    setBusy(request.id)
    setError('')
    try {
      const response = await fetch(`/api/requests/${request.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })
      if (!response.ok) throw new Error()
      onChange(request.id, status)
    } catch {
      setError('Не вдалося змінити статус. Спробуйте ще раз.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="admin-requests">
      {error && <p className="admin-muted" role="alert">{error}</p>}
      {requests.map((request) => (
        <article key={request.id} className={`cabinet-panel admin-request${request.status === 'done' ? ' is-done' : ''}`}>
          <div className="admin-request-head">
            <div>
              <span className="admin-request-kind">{request.kind === 'booking' ? 'Запис на консультацію' : 'Заявка'} · {formatDateTime(request.created_at)}</span>
              <strong>{request.name}</strong>
            </div>
            <button disabled={busy === request.id} onClick={() => toggle(request)}>
              {request.status === 'new' ? <><CheckCircle2 /> Опрацьовано</> : 'Повернути в нові'}
            </button>
          </div>
          <div className="admin-request-contacts">
            <a href={`tel:${request.phone.replace(/[^+\d]/g, '')}`}><Phone /> {request.phone}</a>
            {request.email && <a href={`mailto:${request.email}`}><Mail /> {request.email}</a>}
          </div>
          {(request.project_type || request.booking_date) && (
            <p className="admin-request-meta">
              {[
                request.project_type,
                request.booking_date && `${formatDay(request.booking_date)}${request.booking_time ? `, ${request.booking_time}` : ''}`,
                request.meeting_format && formatLabels[request.meeting_format],
              ].filter(Boolean).join(' · ')}
            </p>
          )}
          {request.message && <p className="admin-request-message">{request.message}</p>}
        </article>
      ))}
    </div>
  )
}
