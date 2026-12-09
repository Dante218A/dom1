'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ArrowUpRight, CalendarDays, CheckCircle2, FolderOpen, HardHat, LayoutDashboard, Hourglass, LockKeyhole, LogOut, MessageCircle, Pencil, Plus, Trash2, Wallet } from 'lucide-react'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { ProjectDetail, type ProjectTab } from '@/components/project-detail'
import type { AuthenticatedProfile } from '@/lib/supabase-auth'
import type { Project } from '@/lib/client-projects'
import { initials, projectMeta } from '@/lib/project-format'
import type { ProjectTemplate } from '@/lib/admin-templates'
import { ClientProjectDialog } from '@/components/client-project-dialog'

const tabs: { id: ProjectTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Огляд проєкту', icon: LayoutDashboard },
  { id: 'stages', label: 'Етапи', icon: CheckCircle2 },
  { id: 'construction', label: 'Хід будівництва', icon: HardHat },
  { id: 'files', label: 'Документи й візуалізації', icon: FolderOpen },
  { id: 'messages', label: 'Коментарі', icon: MessageCircle },
  { id: 'payments', label: 'Платежі', icon: Wallet },
]

export function PersonalCabinet({ profile, projects, templates }: { profile: AuthenticatedProfile; projects: Project[] | null; templates: ProjectTemplate[] }) {
  const router = useRouter()
  const [dialog, setDialog] = useState<'new' | 'edit' | null>(null)
  const isStaff = profile.role === 'admin' || profile.role === 'staff'
  const [projectId, setProjectId] = useState(projects?.[0]?.id ?? null)
  const [tab, setTab] = useState<ProjectTab>('overview')
  const project = projects?.find((p) => p.id === projectId) ?? projects?.[0] ?? null
  const pending = Boolean(project && !project.confirmed_at)
  const locked = (id: ProjectTab) => pending && (id === 'files' || id === 'messages' || id === 'payments')

  async function withdraw() {
    if (!project || !window.confirm(`Скасувати запит «${project.title}»?\n\nПроєкт зникне з вашого кабінету.`)) return
    const response = await fetch(`/api/projects/${project.id}`, { method: 'DELETE' })
    const data = await response.json().catch(() => ({})) as { error?: string }
    if (!response.ok) { window.alert(data.error ?? 'Не вдалося скасувати.'); return }
    setProjectId(null)
    router.refresh()
  }

  return (
    <main>
      <SiteHeader />
      {dialog && (
        <ClientProjectDialog
          project={dialog === 'edit' && project ? project : undefined}
          templates={templates}
          onClose={() => setDialog(null)}
          onSaved={(id) => { setDialog(null); setProjectId(id); setTab('overview') }}
        />
      )}
      <section className="section-shell cabinet-page">
        <div className="cabinet-topline">
          <Link href="/" className="cabinet-back"><ArrowLeft /> На головну</Link>
          <span className="cabinet-secure"><LockKeyhole /> Особистий простір клієнта</span>
        </div>

        <header className="cabinet-heading">
          <div>
            <p className="eyebrow"><span className="eyebrow-dot" /> CLIENT SPACE</p>
            <h1>Вітаємо,<br /><em>{profile.fullName}.</em></h1>
            <p>Статус робіт, файли, обговорення та фінансова інформація — у вашому особистому просторі.</p>
          </div>
          {project ? (
            <div className="cabinet-project-card">
              <span className="cabinet-project-label">ПОТОЧНИЙ ПРОЄКТ</span>
              <strong>{project.title}</strong>
              <small>{projectMeta(project)}</small>
              <div className="cabinet-progress"><span style={{ width: `${project.progress}%` }} /></div>
              <div className="cabinet-progress-meta"><span>Загальний прогрес</span><strong>{project.progress}%</strong></div>
            </div>
          ) : null}
        </header>

        {projects === null && (
          <section className="cabinet-panel"><p className="cabinet-muted">Не вдалося завантажити проєкти. Оновіть сторінку трохи пізніше.</p></section>
        )}

        {projects && projects.length === 0 && (
          <section className="cabinet-panel cabinet-empty">
            <CalendarDays />
            <div>
              <h3>Поки що тут порожньо</h3>
              <p>Створіть свій проєкт: опишіть об’єкт, складіть етапи за шаблоном студії й напишіть побажання. Студія перегляне запит і підтвердить проєкт. Або дочекайтеся, поки студія додасть його сама.</p>
              <div className="cabinet-empty-actions">
                <button type="button" className="cabinet-login-link" onClick={() => setDialog('new')}><Plus /> Створити проєкт</button>
                <Link href="/booking" className="cabinet-empty-secondary">Записатися на консультацію <ArrowUpRight /></Link>
                <Link href="/#contact" className="cabinet-empty-secondary"><MessageCircle /> Написати студії</Link>
                <form action="/api/auth/logout" method="post"><button type="submit" className="cabinet-empty-secondary cabinet-logout-link"><LogOut /> Вийти</button></form>
              </div>
            </div>
          </section>
        )}

        {project && (
          <div className="cabinet-workspace">
            <aside className="cabinet-sidebar">
              <div className="cabinet-client">
                <span className="cabinet-avatar">{initials(profile.fullName)}</span>
                <span><strong>{profile.fullName}</strong><small>{profile.email}</small></span>
              </div>
              {projects && projects.length > 1 && (
                <label className="cabinet-project-picker">
                  <span>Проєкт</span>
                  <select value={project.id} onChange={(e) => { setProjectId(e.target.value); setTab('overview') }}>
                    {projects.map((p) => <option key={p.id} value={p.id}>{p.title}{p.confirmed_at ? '' : ' · чекає підтвердження'}</option>)}
                  </select>
                </label>
              )}
              <nav aria-label="Розділи кабінету">
                {tabs.filter(({ id }) => id !== 'construction' || (project.construction_steps?.length ?? 0) > 0).map(({ id, label, icon: Icon }) => (
                  <button key={id} className={tab === id ? 'is-active' : ''} onClick={() => setTab(id)} aria-current={tab === id ? 'page' : undefined}>
                    {locked(id) ? <LockKeyhole /> : <Icon />}<span>{label}</span>
                    {id === 'messages' && project.project_comments.length > 0 && <i>{project.project_comments.length}</i>}
                  </button>
                ))}
              </nav>
              <button type="button" className="cp-new-btn" onClick={() => setDialog('new')}><Plus /> Новий проєкт</button>
              <div className="cabinet-help is-persistent">
                {isStaff && <Link href="/admin"><LayoutDashboard /> Панель керування</Link>}
                <span>Потрібна допомога?</span>
                <Link href="/#contact">Зв’язатися зі студією <ArrowUpRight /></Link>
                <form action="/api/auth/logout" method="post"><button type="submit" className="cabinet-logout-link"><LogOut /> Вийти</button></form>
              </div>
            </aside>
            <div className="cabinet-content">
              {pending && (
                <section className="cp-pending">
                  <Hourglass />
                  <div>
                    <strong>Чекає підтвердження студії</strong>
                    <p>Ми переглянемо ваш запит і зв’яжемося з вами. Поки проєкт не підтверджено, ви можете змінити етапи й побажання.</p>
                  </div>
                  <span className="cp-pending-actions">
                    <button type="button" className="pe-btn pe-btn-solid" onClick={() => setDialog('edit')}><Pencil /> Змінити</button>
                    <button type="button" className="pe-btn pe-btn-ghost" onClick={withdraw}><Trash2 /> Скасувати запит</button>
                  </span>
                </section>
              )}
              <ProjectDetail project={project} tab={tab} onTab={setTab} currentUserId={profile.id} />
            </div>
          </div>
        )}
      </section>
      <SiteFooter />
    </main>
  )
}
