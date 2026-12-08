'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, ArrowUpRight, CalendarDays, CheckCircle2, FolderOpen, LayoutDashboard, LockKeyhole, LogOut, MessageCircle, Wallet } from 'lucide-react'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { ProjectDetail, type ProjectTab } from '@/components/project-detail'
import type { AuthenticatedProfile } from '@/lib/supabase-auth'
import type { Project } from '@/lib/client-projects'
import { initials, projectMeta } from '@/lib/project-format'

const tabs: { id: ProjectTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Огляд проєкту', icon: LayoutDashboard },
  { id: 'stages', label: 'Етапи', icon: CheckCircle2 },
  { id: 'files', label: 'Документи й візуалізації', icon: FolderOpen },
  { id: 'messages', label: 'Коментарі', icon: MessageCircle },
  { id: 'payments', label: 'Платежі', icon: Wallet },
]

export function PersonalCabinet({ profile, projects }: { profile: AuthenticatedProfile; projects: Project[] | null }) {
  const isStaff = profile.role === 'admin' || profile.role === 'staff'
  const [projectId, setProjectId] = useState(projects?.[0]?.id ?? null)
  const [tab, setTab] = useState<ProjectTab>('overview')
  const project = projects?.find((p) => p.id === projectId) ?? null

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
              <p>Коли ми почнемо працювати разом, студія додасть ваш проєкт, і ви бачитимете його етапи, файли та платежі тут.</p>
              <div className="cabinet-empty-actions">
                <Link href="/booking" className="cabinet-login-link">Записатися на консультацію <ArrowUpRight /></Link>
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
                    {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                  </select>
                </label>
              )}
              <nav aria-label="Розділи кабінету">
                {tabs.map(({ id, label, icon: Icon }) => (
                  <button key={id} className={tab === id ? 'is-active' : ''} onClick={() => setTab(id)} aria-current={tab === id ? 'page' : undefined}>
                    <Icon /><span>{label}</span>
                    {id === 'messages' && project.project_comments.length > 0 && <i>{project.project_comments.length}</i>}
                  </button>
                ))}
              </nav>
              <div className="cabinet-help is-persistent">
                {isStaff && <Link href="/admin"><LayoutDashboard /> Панель керування</Link>}
                <span>Потрібна допомога?</span>
                <Link href="/#contact">Зв’язатися зі студією <ArrowUpRight /></Link>
                <form action="/api/auth/logout" method="post"><button type="submit" className="cabinet-logout-link"><LogOut /> Вийти</button></form>
              </div>
            </aside>
            <div className="cabinet-content">
              <ProjectDetail project={project} tab={tab} onTab={setTab} currentUserId={profile.id} />
            </div>
          </div>
        )}
      </section>
      <SiteFooter />
    </main>
  )
}
