'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft, ArrowUpRight, BarChart3, Bell, Construction, CheckCircle2, ChevronRight, FolderKanban, FolderOpen,
  HardHat, Inbox, Layers, LayoutDashboard, LogIn, Mail, MessageCircle, Pencil, Phone, Plus, RotateCcw, Building2, CalendarPlus, Eye, Hourglass, Trash2, UserRound, Users, Wallet,
} from 'lucide-react'
import { ProjectDetail, type ProjectTab } from '@/components/project-detail'
import type { AuthenticatedProfile } from '@/lib/supabase-auth'
import type { ClientOption, Project } from '@/lib/client-projects'
import { NewProjectPicker, ProjectFormDialog, StageEditor } from './project-editor'
import { TemplatesSection } from './template-editor'
import { TeamSection } from './team-section'
import { ClientsSection } from './clients-section'
import { TrashSection } from './trash-section'
import { ProjectBrowser } from './project-browser'
import { AdminOverview } from './admin-overview'
import { ConstructionSection } from './construction-section'
import { NotificationsSection } from './notifications-section'
import type { ConstructionStep, StaffNotification } from '@/lib/construction-shared'
import type { ProjectTemplate, TeamMember } from '@/lib/admin-templates'
import type { LoginStat, VisitStats } from '@/lib/admin-stats'
import type { ContactRequest } from '@/lib/contact-requests'
import { pageLabel } from '@/lib/page-labels'
import { formatDay, formatMoney, initials, projectMeta, projectStatusLabel, projectSummary } from '@/lib/project-format'

type Section = 'overview' | 'notifications' | 'requests' | 'projects' | 'construction' | 'objects' | 'clients' | 'templates' | 'team' | 'visits' | 'logins' | 'trash'

const providerLabels = { password: 'Пароль', google: 'Google', invite: 'Запрошення' } as const
const formatNumber = (value: number) => new Intl.NumberFormat('uk-UA').format(value)
const formatDateTime = (value: string) =>
  new Intl.DateTimeFormat('uk-UA', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Kyiv' }).format(new Date(value))

const sections: { id: Section; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Огляд', icon: LayoutDashboard },
  { id: 'notifications', label: 'Сповіщення', icon: Bell },
  { id: 'requests', label: 'Заявки', icon: Inbox },
  { id: 'projects', label: 'Проєкти клієнтів', icon: FolderKanban },
  { id: 'construction', label: 'Будівництво', icon: Construction },
  { id: 'objects', label: 'База об’єктів', icon: Building2 },
  { id: 'clients', label: 'Клієнти', icon: UserRound },
  { id: 'templates', label: 'Шаблони проєктів', icon: Layers },
  { id: 'team', label: 'Команда', icon: HardHat },
  { id: 'visits', label: 'Відвідування сайту', icon: BarChart3 },
  { id: 'logins', label: 'Входи клієнтів', icon: LogIn },
  { id: 'trash', label: 'Видалені', icon: Trash2 },
]
const projectTabs: { id: ProjectTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Огляд проєкту', icon: LayoutDashboard },
  { id: 'stages', label: 'Етапи', icon: CheckCircle2 },
  { id: 'construction', label: 'Хід будівництва', icon: HardHat },
  { id: 'files', label: 'Документи', icon: FolderOpen },
  { id: 'messages', label: 'Коментарі', icon: MessageCircle },
  { id: 'payments', label: 'Платежі', icon: Wallet },
]

export function AdminWorkspace({ profile, visits, logins, projects: allProjects, requests: initialRequests, clients, templates, team, construction, notifications }: {
  profile: AuthenticatedProfile
  construction: ConstructionStep[]
  notifications: StaffNotification[]
  clients: ClientOption[]
  templates: ProjectTemplate[] | null
  team: TeamMember[] | null
  requests: ContactRequest[] | null
  visits: VisitStats | null
  logins: LoginStat[] | null
  projects: Project[] | null
}) {
  // Trashed projects only show up in the "Видалені" section.
  const projects = allProjects?.filter((p) => !p.deleted_at) ?? null
  const trashed = allProjects?.filter((p) => p.deleted_at) ?? []
  const router = useRouter()
  const [clientView, setClientView] = useState<string | null>(null)
  const [asClient, setAsClient] = useState(false)
  const [constructionProject, setConstructionProject] = useState<string | null>(null)
  const unreadNotifications = notifications.filter((n) => !n.read_at).length
  const openConstruction = (id: string) => { setConstructionProject(id); setSection('construction'); setProjectId(null) }
  const [projectFilter, setProjectFilter] = useState<'active' | 'done' | 'all'>('active')
  const [pickedClient, setPickedClient] = useState<string | undefined>(undefined)
  const [section, setSection] = useState<Section>('overview')
  const [projectId, setProjectId] = useState<string | null>(null)
  const [tab, setTab] = useState<ProjectTab>('overview')
  const project = projects?.find((p) => p.id === projectId) ?? null
  const [requests, setRequests] = useState(initialRequests)
  const [dialog, setDialog] = useState<'new' | 'edit' | null>(null)
  const [picker, setPicker] = useState(false)
  const [pickedTemplate, setPickedTemplate] = useState<string | null | undefined>(undefined)
  const liveRequests = requests?.filter((r) => !r.deleted_at) ?? null
  const trashedRequests = requests?.filter((r) => r.deleted_at) ?? []
  const newRequests = liveRequests?.filter((r) => r.status === 'new').length ?? 0
  const [requestTab, setRequestTab] = useState<'new' | 'done'>('new')
  const patchRequest = (id: string, patch: Partial<ContactRequest>) => setRequests((list) => list?.map((r) => r.id === id ? { ...r, ...patch } : r) ?? list)
  const dropRequest = (id: string) => setRequests((list) => list?.filter((r) => r.id !== id) ?? list)

  const openProject = (id: string) => { setSection('projects'); setProjectId(id); setTab('overview') }
  async function confirmProject(target: Project, confirmed: boolean) {
    try {
      const response = await fetch(`/api/admin/projects/${target.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ confirmed }) })
      if (!response.ok) {
        const data = await response.json().catch(() => ({})) as { error?: string }
        window.alert(data.error ?? 'Не вдалося підтвердити проєкт.')
        return
      }
    } catch {
      window.alert('Немає зʼєднання. Спробуйте ще раз.')
      return
    }
    router.refresh()
  }

  async function trashProject(target: Project) {
    if (!window.confirm(`Перемістити «${target.title}» у «Видалені»?

Клієнт перестане бачити проєкт, але всі дані збережуться — його можна відновити в розділі «Видалені». Сам клієнт не видаляється.`)) return
    try {
      const response = await fetch(`/api/admin/projects/${target.id}`, { method: 'DELETE' })
      if (!response.ok) {
        const data = await response.json().catch(() => ({})) as { error?: string }
        window.alert(data.error ?? 'Не вдалося видалити проєкт.')
        return
      }
    } catch {
      window.alert('Немає зʼєднання. Спробуйте ще раз.')
      return
    }
    if (projectId === target.id) setProjectId(null)
    router.refresh()
  }
  const openSection = (id: Section) => { setSection(id); setProjectId(null); setClientView(null); setConstructionProject(null) }

  const pendingProjects = projects?.filter((p) => !p.confirmed_at) ?? []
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
              <button className={section === id ? 'is-active' : ''} onClick={() => openSection(id)}>
                <Icon /><span>{label}</span>
                {id === 'projects' && projects && projects.length > 0 && <i className={pendingProjects.length ? 'is-alert' : ''} title={pendingProjects.length ? `Чекають підтвердження: ${pendingProjects.length}` : undefined}>{pendingProjects.length || projects.length}</i>}
                {id === 'requests' && newRequests > 0 && <i>{newRequests}</i>}
                {id === 'clients' && clients.length > 0 && (() => {
                  const fresh = clients.filter((c) => c.kind === 'account' && !c.confirmed_at).length
                  return <i className={fresh ? 'is-alert' : ''} title={fresh ? `Нових, не підтверджених: ${fresh}` : undefined}>{fresh || clients.length}</i>
                })()}
                {id === 'trash' && trashed.length + trashedRequests.length > 0 && <i>{trashed.length + trashedRequests.length}</i>}
                {id === 'notifications' && unreadNotifications > 0 && <i className="is-alert" title={`Непрочитаних: ${unreadNotifications}`}>{unreadNotifications}</i>}
              </button>
            </div>
          ))}
        </nav>
        <div className="cabinet-help is-persistent">
          <span>Як бачить клієнт — перемикач у кожному проєкті</span>
          <Link href="/">Сайт студії <ArrowUpRight /></Link>
        </div>
      </aside>

      <div className="cabinet-content">
        {section === 'overview' && (
          <AdminOverview
            name={profile.fullName}
            projects={projects ?? []}
            requests={liveRequests}
            clients={clients}
            visits={visits}
            onOpenProject={openProject}
            onSection={openSection}
            onNewProject={() => { setPickedClient(undefined); setPicker(true) }}
          />
        )}

        {section === 'requests' && (
          <>
            <div className="cabinet-section-title"><div><span>02 / REQUESTS</span><h2>Заявки з сайту</h2></div><span className="cabinet-status"><Inbox size={13} /> нових: {newRequests}</span></div>
            {liveRequests === null ? (
              <p className="admin-muted">Не вдалося завантажити заявки.</p>
            ) : liveRequests.length === 0 ? (
              <p className="admin-muted">Заявок поки немає. Коли хтось заповнить форму на сайті, вона з’явиться тут.</p>
            ) : (
              <>
                <div className="pl-filter" role="tablist" aria-label="Заявки">
                  {([['new', 'Нові', Inbox], ['done', 'Прочитані', CheckCircle2]] as const).map(([id, label, Icon]) => (
                    <button key={id} type="button" role="tab" aria-selected={requestTab === id} className={requestTab === id ? 'is-active' : ''} onClick={() => setRequestTab(id)}>
                      <Icon /> {label} <i>{liveRequests.filter((r) => r.status === id).length}</i>
                    </button>
                  ))}
                </div>
                {liveRequests.some((r) => r.status === requestTab)
                  ? <RequestList requests={liveRequests.filter((r) => r.status === requestTab)} onPatch={patchRequest} />
                  : <p className="admin-muted">{requestTab === 'new' ? 'Нових заявок немає — усі прочитані.' : 'Прочитаних заявок поки немає. Натисніть «Прочитано» на заявці, і вона перейде сюди.'}</p>}
              </>
            )}
          </>
        )}

        {section === 'projects' && !project && (
          <>
            <div className="cabinet-section-title">
              <div><span>03 / PROJECTS</span><h2>Проєкти клієнтів</h2></div>
              <button type="button" className="pe-btn pe-btn-solid pe-new" onClick={() => { setPickedClient(undefined); setPicker(true) }}><Plus /> Новий проєкт</button>
            </div>
            {projects && projects.length > 0 && (
              <div className="pl-filter" role="tablist" aria-label="Показати проєкти">
                {([
                  ['active', 'В процесі', projects.filter((p) => p.status !== 'completed').length],
                  ['done', 'Готові', projects.filter((p) => p.status === 'completed').length],
                  ['all', 'Усі', projects.length],
                ] as const).map(([id, label, count]) => (
                  <button key={id} type="button" role="tab" aria-selected={projectFilter === id} className={projectFilter === id ? 'is-active' : ''} onClick={() => setProjectFilter(id)}>
                    {id === 'done' ? <CheckCircle2 /> : id === 'active' ? <HardHat /> : <FolderKanban />} {label} <i>{count}</i>
                  </button>
                ))}
              </div>
            )}
            {(() => {
              const shown = projects?.filter((p) => projectFilter === 'all' || (projectFilter === 'done') === (p.status === 'completed')) ?? null
              if (shown && projects && projects.length > 0 && shown.length === 0) {
                return <p className="admin-muted">{projectFilter === 'done' ? 'Готових проєктів поки немає. Проєкт потрапляє сюди, коли йому ставлять статус «Завершено».' : 'Усі проєкти завершені.'}</p>
              }
              return <ProjectList projects={shown} onOpen={openProject} onDelete={trashProject} />
            })()}
          </>
        )}

        {section === 'projects' && project && (
          <>
            <button className="admin-back" onClick={() => setProjectId(null)}><ArrowLeft /> Усі проєкти</button>
            <div className="admin-project-head">
              <span className="pe-head-row">
                <strong>{project.title}</strong>
                <span className="pe-head-actions">
                  {!project.confirmed_at && <button type="button" className="pe-btn pe-btn-solid" onClick={() => confirmProject(project, true)}><CheckCircle2 /> Підтвердити проєкт</button>}
                  <button type="button" className="pe-btn pe-btn-ghost" onClick={() => setDialog('edit')}><Pencil /> Редагувати</button>
                </span>
              </span>
              {!project.confirmed_at && (
                <p className="admin-pending-note"><Hourglass /> Проєкт створив клієнт{project.creator?.full_name ? ` ${project.creator.full_name}` : ''}. Перегляньте етапи й побажання і підтвердіть — тоді клієнту відкриються фото, документи, коментарі та платежі.</p>
              )}
              <small>{[`Клієнт: ${projectSummary(project).clients.join(', ') || 'не призначено'}`, projectMeta(project)].filter(Boolean).join(' · ')}</small>
              {project.created_at && <small className="admin-created"><CalendarPlus /> Створено {formatDateTime(project.created_at)}{project.creator?.full_name ? ` · ${project.creator.full_name}` : ''}</small>}
            </div>
            <div className="admin-tab-row">
              <div className="admin-tab-pills" role="tablist">
                {projectTabs.map(({ id, label }) => (
                  <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'is-active' : ''} onClick={() => setTab(id)}>{label}</button>
                ))}
              </div>
              <button type="button" className={`admin-client-view${asClient ? ' is-on' : ''}`} aria-pressed={asClient} onClick={() => setAsClient(!asClient)}>
                <Eye /> Як бачить клієнт
              </button>
            </div>
            {asClient && <p className="admin-client-view-note"><Eye /> Так проєкт виглядає в кабінеті клієнта. Редагування вимкнене — натисніть «Як бачить клієнт» ще раз, щоб повернутися.</p>}
            {asClient
              ? <div className="admin-as-client"><ProjectDetail project={project} tab={tab} onTab={setTab} currentUserId="" /></div>
              : tab === 'stages'
                ? <StageEditor project={project} team={team ?? []} currentUserId={profile.id} />
                : <ProjectDetail project={project} tab={tab} onTab={setTab} currentUserId={profile.id} isStaff />}
          </>
        )}

        {picker && (
          <NewProjectPicker
            templates={templates ?? []}
            onClose={() => setPicker(false)}
            onPick={(id) => { setPicker(false); setPickedTemplate(id); setDialog('new') }}
          />
        )}

        {dialog && (
          <ProjectFormDialog
            project={dialog === 'edit' && project ? project : undefined}
            clients={clients}
            templates={templates ?? []}
            initialTemplateId={dialog === 'new' ? pickedTemplate : undefined}
            initialClientId={dialog === 'new' ? pickedClient : undefined}
            allProjects={allProjects ?? []}
            onClose={() => setDialog(null)}
            onSaved={(id) => {
              setDialog(null)
              if (id) { setSection('projects'); setProjectId(id); if (dialog === 'new') setTab('stages') } else setProjectId(null)
            }}
          />
        )}

        {section === 'clients' && (
          <ClientsSection
            clients={clients}
            projects={allProjects ?? []}
            logins={logins}
            selectedId={clientView}
            onSelect={setClientView}
            onNewProject={(id) => { setPickedClient(id); setPicker(true) }}
            renderProjects={(list) => <ProjectList projects={list} onOpen={openProject} />}
          />
        )}
        {section === 'objects' && (
          <>
            <div className="cabinet-section-title">
              <div><span>OBJECTS</span><h2>База об’єктів</h2></div>
              <button type="button" className="pe-btn pe-btn-solid pe-new" onClick={() => { setPickedClient(undefined); setPicker(true) }}><Plus /> Новий проєкт</button>
            </div>
            <p className="tpl-intro">Усі об’єкти студії — і в процесі, і готові. Шукайте за назвою, ЖК, вулицею чи клієнтом, фільтруйте за типом, містом і районом. Об’єкти в одному ЖК, котеджному містечку чи кооперативі збираються разом.</p>
            {projects && projects.length > 0
              ? <ProjectBrowser projects={projects} renderList={(list) => <ProjectList projects={list} onOpen={openProject} onDelete={trashProject} />} />
              : <ProjectList projects={projects} onOpen={openProject} />}
          </>
        )}
        {section === 'trash' && <TrashSection projects={trashed} requests={trashedRequests} onRequestRestored={(id) => patchRequest(id, { deleted_at: null })} onRequestDeleted={dropRequest} />}
        {section === 'construction' && (
          <ConstructionSection key={constructionProject ?? 'all'} projects={(projects ?? []).filter((p) => p.confirmed_at)} steps={construction} onOpenProject={openProject} initialProjectId={constructionProject} />
        )}
        {section === 'notifications' && <NotificationsSection notifications={notifications} onOpenProject={openConstruction} />}
        {section === 'templates' && <TemplatesSection templates={templates} />}
        {section === 'team' && <TeamSection team={team} isAdmin={profile.role === 'admin'} />}

        {section === 'visits' && (
          <>
            <div className="cabinet-section-title"><div><span>06 / ANALYTICS</span><h2>Відвідування сайту</h2></div></div>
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
                        : visits.top_pages.map((page) => <tr key={page.path}><td><span className="admin-page-name">{pageLabel(page.path)}</span><small className="admin-page-path">{(() => { try { return decodeURIComponent(page.path) } catch { return page.path } })()}</small></td><td>{formatNumber(page.views)}</td></tr>)}
                    </tbody>
                  </table>
                </div>
              </>
            ) : <p className="admin-muted">Лічильник ще не підключено: виконайте міграцію <code>202612081200_site_analytics.sql</code> у Supabase.</p>}
          </>
        )}

        {section === 'logins' && (
          <>
            <div className="cabinet-section-title"><div><span>07 / ACCOUNTS</span><h2>Входи клієнтів</h2></div><span className="cabinet-status"><Users size={13} /> {logins?.length ?? 0}</span></div>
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

function ProjectList({ projects, onOpen, onDelete, compact = false }: { projects: Project[] | null; onOpen: (id: string) => void; onDelete?: (project: Project) => void; compact?: boolean }) {
  if (projects === null) return <p className="admin-muted">Не вдалося завантажити проєкти.</p>
  if (projects.length === 0) return <p className="admin-muted">Проєктів поки немає.</p>
  return (
    <div className={compact ? 'admin-project-rows' : 'admin-projects'}>
      {projects.map((project) => {
        const summary = projectSummary(project)
        return (
          <div key={project.id} className="admin-project-wrap">
          <button className="admin-project" onClick={() => onOpen(project.id)}>
            <span className="admin-project-top">
              <span>
                <strong>{project.title}</strong>
                <small>{summary.clients.length ? `Клієнт: ${summary.clients.join(', ')}` : 'Клієнта не призначено'}{projectMeta(project) ? ` · ${projectMeta(project)}` : ''}</small>
              </span>
              <span className="admin-project-badges">
                {!project.confirmed_at && <span className="admin-project-pending">чекає підтвердження</span>}
                <span className="admin-project-status">{projectStatusLabel[project.status]}</span>
              </span>
            </span>
            <span className="admin-project-progress"><span style={{ width: `${project.progress}%` }} /></span>
            <span className="admin-project-meta">
              <span>Прогрес <strong>{project.progress}%</strong></span>
              <span>Етап <strong>{summary.current?.title ?? '—'}</strong></span>
              {!compact && summary.total > 0 && <span>Сплачено <strong>{formatMoney(summary.paid, project.currency)}</strong> з {formatMoney(summary.total, project.currency)}</span>}
              {!compact && project.target_date && <span>Завершення <strong>{formatDay(project.target_date)}</strong></span>}
              {!compact && project.created_at && <span className="admin-created-meta">Створено <strong>{formatDateTime(project.created_at)}</strong>{project.creator?.full_name ? ` · ${project.creator.full_name}` : ''}</span>}
            </span>
          </button>
          {onDelete && (
            <button type="button" className="admin-project-delete" onClick={() => onDelete(project)} aria-label={`Видалити проєкт ${project.title}`} title="У видалені"><Trash2 /></button>
          )}
          </div>
        )
      })}
    </div>
  )
}

const formatLabels = { online: 'Онлайн', offline: 'Особиста зустріч' } as const

function RequestList({ requests, onPatch }: { requests: ContactRequest[]; onPatch: (id: string, patch: Partial<ContactRequest>) => void }) {
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')

  async function update(request: ContactRequest, body: { status?: ContactRequest['status']; deleted?: boolean }) {
    setBusy(request.id)
    setError('')
    try {
      const response = await fetch(`/api/requests/${request.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!response.ok) throw new Error()
      onPatch(request.id, body.deleted !== undefined ? { deleted_at: body.deleted ? new Date().toISOString() : null } : { status: body.status })
    } catch {
      setError('Не вдалося зберегти. Спробуйте ще раз.')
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
            <span className="admin-request-tools">
              <button disabled={busy === request.id} onClick={() => update(request, { status: request.status === 'new' ? 'done' : 'new' })}>
                {request.status === 'new' ? <><CheckCircle2 /> Прочитано</> : <><RotateCcw /> Повернути в нові</>}
              </button>
              <button className="admin-request-delete" disabled={busy === request.id} onClick={() => update(request, { deleted: true })} aria-label={`Видалити заявку ${request.name}`} title="Перемістити у «Видалені»">
                <Trash2 />
              </button>
            </span>
          </div>
          <div className="admin-request-contacts">
            <a href={`tel:${request.phone.replace(/[^+d]/g, '')}`}><Phone /> {request.phone}</a>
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
