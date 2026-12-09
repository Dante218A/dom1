'use client'

import { useMemo, useState } from 'react'
import {
  AlertTriangle, ArrowUpRight, Building2, CalendarClock, CheckCircle2, ChevronRight, FileText, FolderKanban, Hourglass,
  Image as ImageIcon, Inbox, Layers, MessageCircle, Plus, Sparkles, Trash2, UserPlus, UserRound,
} from 'lucide-react'
import type { ClientOption, Project } from '@/lib/client-projects'
import type { ContactRequest } from '@/lib/contact-requests'
import type { VisitStats } from '@/lib/admin-stats'
import { projectMeta, projectSummary } from '@/lib/project-format'

type Section = 'requests' | 'projects' | 'objects' | 'clients' | 'templates' | 'trash' | 'visits'
type Tone = 'gold' | 'sage' | 'clay' | 'slate' | 'amber'

interface Activity { id: string; at: string; tone: Tone; icon: typeof Inbox; text: string; who?: string; projectId?: string }

const DAY = 86_400_000
const kyivDay = (value: string | number | Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv' }).format(new Date(value))
const weekday = (value: Date) => new Intl.DateTimeFormat('uk-UA', { weekday: 'short', timeZone: 'Europe/Kyiv' }).format(value).replace('.', '')
const shortDate = (value: string) => new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'short', timeZone: 'Europe/Kyiv' }).format(new Date(value)).replace('.', '')

function ago(value: string) {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(value).getTime()) / 60000))
  if (minutes < 1) return 'щойно'
  if (minutes < 60) return `${minutes} хв тому`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} год тому`
  const days = Math.round(hours / 24)
  return days < 7 ? `${days} дн тому` : shortDate(value)
}

const greeting = () => {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Europe/Kyiv' }).format(new Date()))
  return hour < 6 ? 'Доброї ночі' : hour < 12 ? 'Доброго ранку' : hour < 18 ? 'Доброго дня' : 'Доброго вечора'
}

// The dashboard: headline tiles, the week's activity, quick actions, the
// leading project, a live feed and upcoming stage deadlines.
export function AdminOverview({ name, projects, requests, clients, visits, onOpenProject, onSection, onNewProject }: {
  name: string
  projects: Project[]
  requests: ContactRequest[] | null
  clients: ClientOption[]
  visits: VisitStats | null
  onOpenProject: (id: string) => void
  onSection: (section: Section) => void
  onNewProject: () => void
}) {
  const [hovered, setHovered] = useState<number | null>(null)

  const active = projects.filter((p) => p.status !== 'completed')
  const pending = projects.filter((p) => !p.confirmed_at)
  const newRequests = requests?.filter((r) => r.status === 'new') ?? []
  const newClients = clients.filter((c) => c.kind === 'account' && !c.confirmed_at)
  const today = kyivDay(Date.now())

  const activity = useMemo<Activity[]>(() => {
    const list: Activity[] = []
    for (const p of projects) {
      if (p.created_at) list.push({ id: `p${p.id}`, at: p.created_at, tone: p.confirmed_at ? 'gold' : 'amber', icon: p.confirmed_at ? FolderKanban : Hourglass, text: `${p.confirmed_at ? 'Створено проєкт' : 'Клієнт надіслав проєкт'} «${p.title}»`, who: p.creator?.full_name, projectId: p.id })
      for (const c of p.project_comments) list.push({ id: `c${c.id}`, at: c.created_at, tone: 'slate', icon: MessageCircle, text: `Коментар у «${p.title}»`, who: c.client_profiles?.full_name, projectId: p.id })
      for (const f of p.project_files) list.push({ id: `f${f.id}`, at: f.created_at, tone: 'sage', icon: f.file_type?.startsWith('image') || f.photo_phase ? ImageIcon : FileText, text: `${f.photo_phase ? 'Фото' : 'Файл'} «${f.caption || f.file_name}» · ${p.title}`, who: f.uploader?.full_name, projectId: p.id })
    }
    for (const r of requests ?? []) list.push({ id: `r${r.id}`, at: r.created_at, tone: 'clay', icon: Inbox, text: `${r.kind === 'booking' ? 'Запис на консультацію' : 'Нова заявка'} від ${r.name}` })
    for (const c of clients) if (c.created_at) list.push({ id: `u${c.id}`, at: c.created_at, tone: 'gold', icon: UserPlus, text: c.kind === 'account' ? `Зареєструвався клієнт ${c.full_name || c.email || ''}` : `Додано клієнта ${c.full_name}` })
    return list.sort((a, b) => b.at.localeCompare(a.at))
  }, [projects, requests, clients])

  // Each unfinished project: how far it is, and where it should be by its dates.
  const roadmap = useMemo(() => projects
    .filter((p) => p.status !== 'completed' && p.confirmed_at)
    .map((project) => {
      const start = project.start_date ? new Date(project.start_date).getTime() : null
      const end = project.target_date ? new Date(project.target_date).getTime() : null
      const expected = start !== null && end !== null && end > start
        ? Math.round(Math.min(1, Math.max(0, (Date.now() - start) / (end - start))) * 100)
        : null
      return { project, expected, behind: expected !== null && project.progress < expected - 10, current: projectSummary(project).current?.title ?? null }
    })
    .sort((a, b) => (a.project.target_date ?? '9999').localeCompare(b.project.target_date ?? '9999'))
    .slice(0, 6), [projects])
  const weekAgo = Date.now() - 7 * DAY
  const weekTotal = activity.filter((a) => new Date(a.at).getTime() >= weekAgo).length

  const deadlines = useMemo(() => projects
    .flatMap((p) => p.project_stages.filter((s) => s.status !== 'completed' && s.due_date).map((s) => ({ stage: s, project: p })))
    .sort((a, b) => a.stage.due_date!.localeCompare(b.stage.due_date!))
    .slice(0, 5), [projects])

  // The project to feature: most recent activity among confirmed, unfinished ones.
  const featured = useMemo(() => {
    const lastActivity = (p: Project) => activity.find((a) => a.projectId === p.id)?.at ?? p.created_at ?? ''
    return [...active.filter((p) => p.confirmed_at)].sort((a, b) => lastActivity(b).localeCompare(lastActivity(a)))[0] ?? null
  }, [active, activity])
  const featuredPhoto = featured?.project_files.find((f) => f.url && (f.file_type?.startsWith('image') || f.photo_phase))
  const featuredStages = featured?.project_stages ?? []
  const stageShare = (match: (status: string) => boolean) =>
    featuredStages.length ? Math.round(featuredStages.filter((s) => match(s.status)).length / featuredStages.length * 100) : 0

  const tiles: { label: string; value: number; hint: string; tone: Tone; icon: typeof Inbox; share: number; go: () => void }[] = [
    { label: 'Активні проєкти', value: active.length, hint: `з ${projects.length} усього`, tone: 'gold', icon: FolderKanban, share: projects.length ? active.length / projects.length : 0, go: () => onSection('projects') },
    { label: 'Чекають підтвердження', value: pending.length + newClients.length, hint: `${pending.length} проєктів · ${newClients.length} клієнтів`, tone: 'amber', icon: Hourglass, share: Math.min(1, (pending.length + newClients.length) / 5), go: () => pending[0] ? onOpenProject(pending[0].id) : onSection('clients') },
    { label: 'Нові заявки', value: newRequests.length, hint: `з ${requests?.length ?? 0} усього`, tone: 'clay', icon: Inbox, share: requests?.length ? newRequests.length / requests.length : 0, go: () => onSection('requests') },
    { label: 'Активність за тиждень', value: weekTotal, hint: visits ? `${visits.week.visitors} відвідувачів сайту` : 'коментарі, файли, заявки', tone: 'sage', icon: Sparkles, share: Math.min(1, weekTotal / 20), go: () => onSection('visits') },
  ]

  const actions: { label: string; hint: string; tone: Tone; icon: typeof Inbox; run: () => void }[] = [
    { label: 'Новий проєкт', hint: 'за шаблоном або з нуля', tone: 'gold', icon: Plus, run: onNewProject },
    { label: 'Додати клієнта', hint: 'без реєстрації', tone: 'sage', icon: UserPlus, run: () => onSection('clients') },
    { label: 'Заявки', hint: newRequests.length ? `нових: ${newRequests.length}` : 'з сайту', tone: 'clay', icon: Inbox, run: () => onSection('requests') },
    { label: 'База об’єктів', hint: 'ЖК, вулиці, райони', tone: 'slate', icon: Building2, run: () => onSection('objects') },
    { label: 'Шаблони', hint: 'етапи робіт', tone: 'gold', icon: Layers, run: () => onSection('templates') },
    { label: 'Клієнти', hint: `${clients.length} у базі`, tone: 'slate', icon: UserRound, run: () => onSection('clients') },
  ]

  return (
    <div className="ov">
      <header className="ov-hello">
        <div>
          <span className="ov-kicker">01 / DASHBOARD</span>
          <h2>{greeting()}, <em>{name.split(' ')[0]}</em></h2>
          <p>Ось що відбувається в студії сьогодні.</p>
        </div>
        <button type="button" className="pe-btn pe-btn-solid" onClick={onNewProject}><Plus /> Новий проєкт</button>
      </header>

      <div className="ov-tiles">
        {tiles.map(({ label, value, hint, tone, icon: Icon, share, go }) => (
          <button key={label} type="button" className={`ov-tile tone-${tone}`} onClick={go}>
            <span className="ov-tile-head"><span>{label}</span><i className="ov-chip"><Icon /></i></span>
            <strong>{value}</strong>
            <small>{hint}</small>
            <span className="ov-meter" aria-hidden="true"><span style={{ width: `${Math.round(share * 100)}%` }} /></span>
          </button>
        ))}
      </div>

      <div className="ov-grid">
        <section className="ov-card ov-pulse">
          <div className="ov-card-head">
            <h3>Шлях до завершення</h3>
            <span className="ov-legend" aria-hidden="true"><i className="ov-legend-bar" /> зроблено <i className="ov-legend-tick" /> за графіком</span>
          </div>
          {roadmap.length === 0 && <p className="admin-muted">Немає активних проєктів.</p>}
          <ul className="ov-road" onMouseLeave={() => setHovered(null)}>
            {roadmap.map(({ project, expected, behind, current }, i) => (
              <li key={project.id}>
                <button type="button" onClick={() => onOpenProject(project.id)} onMouseEnter={() => setHovered(i)} onFocus={() => setHovered(i)} onBlur={() => setHovered(null)}
                  aria-label={`${project.title}: зроблено ${project.progress}%${expected !== null ? `, за графіком ${expected}%` : ''}`}>
                  <span className="ov-road-name">
                    <strong>{project.title}</strong>
                    <small>{project.target_date ? `до ${shortDate(project.target_date)}` : 'без дати завершення'}</small>
                  </span>
                  <span className="ov-road-track">
                    <span className="ov-road-fill" style={{ width: `${project.progress}%` }} />
                    {expected !== null && <span className="ov-road-tick" style={{ left: `${expected}%` }} />}
                    {hovered === i && (
                      <span className="ov-tip ov-road-tip" style={{ left: `${Math.min(85, Math.max(15, project.progress))}%` }}>
                        {current ? `Етап: ${current}` : 'Етапів ще немає'}{expected !== null ? ` · план ${expected}%` : ''}
                      </span>
                    )}
                  </span>
                  <span className="ov-road-value">
                    <strong>{project.progress}%</strong>
                    {behind
                      ? <small className="ov-flag is-soon"><AlertTriangle /> відстає</small>
                      : project.progress >= 100 ? <small className="ov-road-ok"><CheckCircle2 /> готово</small>
                        : expected !== null ? <small className="ov-road-ok"><CheckCircle2 /> вчасно</small> : null}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="ov-road-axis" aria-hidden="true"><span>0%</span><span>50%</span><span>100%</span></div>
        </section>

        <section className="ov-card ov-actions">
          <div className="ov-card-head"><h3>Швидкі дії</h3></div>
          <div className="ov-action-grid">
            {actions.map(({ label, hint, tone, icon: Icon, run }) => (
              <button key={label} type="button" className={`ov-action tone-${tone}`} onClick={run}>
                <i className="ov-chip"><Icon /></i>
                <strong>{label}</strong>
                <small>{hint}</small>
              </button>
            ))}
          </div>
        </section>

        <section className="ov-card ov-feed">
          <div className="ov-card-head"><h3>Остання активність</h3></div>
          {activity.length === 0 && <p className="admin-muted">Поки тихо. Тут з’являться коментарі, фото, заявки й нові клієнти.</p>}
          <ul>
            {activity.slice(0, 7).map(({ id, at, tone, icon: Icon, text, who, projectId }) => (
              <li key={id}>
                <button type="button" className={`tone-${tone}`} onClick={() => projectId ? onOpenProject(projectId) : onSection(id.startsWith('r') ? 'requests' : 'clients')}>
                  <i className="ov-chip"><Icon /></i>
                  <span><strong>{text}</strong>{who && <small>{who}</small>}</span>
                  <time dateTime={at}>{ago(at)}</time>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="ov-card ov-featured">
          <div className="ov-card-head">
            <h3>Проєкт у фокусі</h3>
            {featured && <button type="button" className="ov-link" onClick={() => onOpenProject(featured.id)}>Відкрити <ArrowUpRight /></button>}
          </div>
          {!featured && <p className="admin-muted">Немає активних проєктів.</p>}
          {featured && (
            <>
              <button type="button" className="ov-featured-top" onClick={() => onOpenProject(featured.id)}>
                <span className="ov-photo">{featuredPhoto?.url ? <img src={featuredPhoto.url} alt="" /> : <Building2 />}</span>
                <span>
                  <strong>{featured.title}</strong>
                  <small>{projectMeta(featured) || 'Адресу не вказано'}</small>
                  <small>Етап: {projectSummary(featured).current?.title ?? '—'}</small>
                </span>
              </button>
              <div className="ov-progress-row"><span>Загальний прогрес</span><strong>{featured.progress}%</strong></div>
              <div className="ov-progress" aria-hidden="true"><span style={{ width: `${featured.progress}%` }} /></div>
              <div className="ov-split">
                <div className="tone-sage"><strong>{stageShare((s) => s === 'completed')}%</strong><small><CheckCircle2 /> етапів готово</small></div>
                <div className="tone-slate"><strong>{stageShare((s) => s === 'in_progress' || s === 'review')}%</strong><small><Sparkles /> у роботі</small></div>
                <div className="tone-gold"><strong>{stageShare((s) => s === 'upcoming')}%</strong><small><CalendarClock /> попереду</small></div>
              </div>
            </>
          )}
        </section>

        <section className="ov-card ov-deadlines">
          <div className="ov-card-head">
            <h3>Найближчі терміни</h3>
            <button type="button" className="ov-link" onClick={() => onSection('projects')}>Усі проєкти <ChevronRight /></button>
          </div>
          {deadlines.length === 0 && <p className="admin-muted">Термінів поки немає — їх видно, коли в етапів є дати.</p>}
          <ul>
            {deadlines.map(({ stage, project }) => {
              const day = kyivDay(stage.due_date!)
              const overdue = day < today
              const soon = !overdue && new Date(stage.due_date!).getTime() - Date.now() < 3 * DAY
              return (
                <li key={stage.id}>
                  <button type="button" onClick={() => onOpenProject(project.id)}>
                    <span className="ov-date"><strong>{new Date(stage.due_date!).getDate()}</strong><small>{new Intl.DateTimeFormat('uk-UA', { month: 'short', timeZone: 'Europe/Kyiv' }).format(new Date(stage.due_date!)).replace('.', '')}</small></span>
                    <span><strong>{stage.title}</strong><small>{project.title}</small></span>
                    {overdue
                      ? <span className="ov-flag is-late"><AlertTriangle /> прострочено</span>
                      : soon ? <span className="ov-flag is-soon"><CalendarClock /> скоро</span> : null}
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      </div>

      <button type="button" className="ov-trash-link" onClick={() => onSection('trash')}><Trash2 /> Видалені проєкти</button>
    </div>
  )
}
