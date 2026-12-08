import Link from 'next/link'
import { ArrowLeft, ArrowUpRight, CalendarDays, Check, LayoutDashboard, LockKeyhole, LogOut, MessageCircle } from 'lucide-react'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import type { AuthenticatedProfile } from '@/lib/supabase-auth'
import type { ClientProject } from '@/lib/client-projects'

const projectStatus: Record<ClientProject['status'], string> = {
  planning: 'Планування',
  in_progress: 'У роботі',
  review: 'На погодженні',
  completed: 'Завершено',
  paused: 'Призупинено',
}
const stageStatus: Record<string, string> = {
  upcoming: 'Попереду',
  in_progress: 'У роботі',
  review: 'На погодженні',
  completed: 'Виконано',
}
const formatDate = (value: string) => new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(value))

function initials(name: string) {
  return name.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((part) => part[0]!.toUpperCase()).join('') || 'HW'
}

export function PersonalCabinet({ profile, projects }: { profile: AuthenticatedProfile; projects: ClientProject[] | null }) {
  const isStaff = profile.role === 'admin' || profile.role === 'staff'

  return (
    <main>
      <SiteHeader />
      <section className="section-shell cabinet-page">
        <div className="cabinet-topline">
          <Link href="/" className="cabinet-back"><ArrowLeft /> На головну</Link>
          <span className="cabinet-secure"><LockKeyhole /> Особистий простір клієнта</span>
        </div>

        <header className="cabinet-heading">
          <div>
            <p className="eyebrow"><span className="eyebrow-dot" /> CLIENT SPACE</p>
            <h1>Вітаємо,<br /><em>{profile.fullName}.</em></h1>
            <p>Тут з’являться ваші проєкти: етапи робіт, файли, обговорення та платежі.</p>
          </div>
          <div className="cabinet-project-card cabinet-account-card">
            <span className="cabinet-project-label">ВАШ АКАУНТ</span>
            <div className="cabinet-client">
              <span className="cabinet-avatar">{initials(profile.fullName)}</span>
              <span><strong>{profile.fullName}</strong><small>{profile.email}</small></span>
            </div>
            <div className="cabinet-account-actions">
              {isStaff && <Link href="/admin"><LayoutDashboard /> Панель керування</Link>}
              <form action="/api/auth/logout" method="post"><button type="submit"><LogOut /> Вийти</button></form>
            </div>
          </div>
        </header>

        <div className="cabinet-section-title"><div><span>01 / ПРОЄКТИ</span><h2>Ваші проєкти</h2></div></div>

        {projects === null && (
          <section className="cabinet-panel"><p className="cabinet-muted">Не вдалося завантажити проєкти. Оновіть сторінку трохи пізніше.</p></section>
        )}

        {projects?.length === 0 && (
          <section className="cabinet-panel cabinet-empty">
            <CalendarDays />
            <div>
              <h3>Поки що тут порожньо</h3>
              <p>Коли ми почнемо працювати разом, студія додасть ваш проєкт, і ви бачитимете його етапи, файли та платежі тут.</p>
              <div className="cabinet-empty-actions">
                <Link href="/booking" className="cabinet-login-link">Записатися на консультацію <ArrowUpRight /></Link>
                <Link href="/#contact" className="cabinet-empty-secondary"><MessageCircle /> Написати студії</Link>
              </div>
            </div>
          </section>
        )}

        {projects && projects.length > 0 && (
          <div className="cabinet-project-list">
            {projects.map((project) => (
              <section className="cabinet-panel" key={project.id}>
                <div className="cabinet-panel-heading">
                  <h3>{project.title}</h3>
                  <span className="cabinet-status"><i /> {projectStatus[project.status] ?? project.status}</span>
                </div>
                <p className="cabinet-muted">
                  {[project.location, project.area ? `${project.area} м²` : null, project.project_type].filter(Boolean).join(' · ')}
                  {project.target_date ? ` · Завершення: ${formatDate(project.target_date)}` : ''}
                </p>
                <div className="cabinet-progress"><span style={{ width: `${project.progress}%` }} /></div>
                <div className="cabinet-progress-meta"><span>Загальний прогрес</span><strong>{project.progress}%</strong></div>
                {project.project_stages.length > 0 && (
                  <div className="cabinet-mini-stages">
                    {project.project_stages.map((stage, index) => (
                      <div className="cabinet-mini-stage" key={`${stage.position}-${stage.title}`}>
                        <span className={stage.status === 'completed' ? 'is-done' : stage.status === 'in_progress' || stage.status === 'review' ? 'is-current' : ''}>
                          {stage.status === 'completed' ? <Check /> : index + 1}
                        </span>
                        <div><strong>{stage.title}</strong><small>{stageStatus[stage.status] ?? stage.status}{stage.due_date ? ` · ${formatDate(stage.due_date)}` : ''}</small></div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            ))}
          </div>
        )}
      </section>
      <SiteFooter />
    </main>
  )
}
