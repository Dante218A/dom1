'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { RotateCcw, Trash2 } from 'lucide-react'
import type { Project } from '@/lib/client-projects'
import { projectMeta, projectSummary } from '@/lib/project-format'

const formatDateTime = (value: string) =>
  new Intl.DateTimeFormat('uk-UA', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Kyiv' }).format(new Date(value))

async function call(url: string, method: 'POST' | 'DELETE') {
  try {
    const response = await fetch(url, { method })
    const data = await response.json().catch(() => ({})) as { error?: string }
    return response.ok ? null : data.error ?? 'Не вдалося виконати дію.'
  } catch {
    return 'Немає зʼєднання. Спробуйте ще раз.'
  }
}

// Trashed projects: restore them or remove them for good.
export function TrashSection({ projects }: { projects: Project[] }) {
  const router = useRouter()
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')

  async function restore(project: Project) {
    setBusy(project.id)
    const failed = await call(`/api/admin/projects/${project.id}/restore`, 'POST')
    setBusy(null)
    setError(failed ?? '')
    router.refresh()
  }

  async function destroy(project: Project) {
    if (!window.confirm(`Видалити «${project.title}» назавжди?\n\nЗникнуть етапи, задачі, фото, документи, коментарі та платежі. Це не можна скасувати. Клієнт залишиться у списку клієнтів.`)) return
    setBusy(project.id)
    const failed = await call(`/api/admin/projects/${project.id}?permanent=1`, 'DELETE')
    setBusy(null)
    setError(failed ?? '')
    router.refresh()
  }

  return (
    <>
      <div className="cabinet-section-title">
        <div><span>TRASH</span><h2>Видалені проєкти</h2></div>
        <span className="cabinet-status"><Trash2 size={13} /> {projects.length}</span>
      </div>
      <p className="tpl-intro">Видалений проєкт клієнт уже не бачить, але всі дані збережені. Його можна відновити або видалити назавжди. Клієнти при цьому не видаляються.</p>
      {error && <p className="pe-error" role="alert">{error}</p>}
      {projects.length === 0 && <p className="admin-muted">Тут порожньо.</p>}
      <div className="trash-list">
        {projects.map((project) => {
          const summary = projectSummary(project)
          return (
            <article key={project.id} className={`trash-item${busy === project.id ? ' is-busy' : ''}`}>
              <span className="trash-icon" aria-hidden="true"><Trash2 /></span>
              <div>
                <strong>{project.title}</strong>
                <small>{[summary.clients.length ? `Клієнт: ${summary.clients.join(', ')}` : 'Без клієнта', projectMeta(project)].filter(Boolean).join(' · ')}</small>
                {project.deleted_at && <small>Видалено {formatDateTime(project.deleted_at)} · {project.project_stages.length} етапів · {project.project_files.length} файлів</small>}
              </div>
              <span className="trash-actions">
                <button type="button" className="pe-btn pe-btn-solid" onClick={() => restore(project)} disabled={busy !== null}><RotateCcw /> Відновити</button>
                <button type="button" className="pe-btn pe-btn-ghost pe-btn-danger-text" onClick={() => destroy(project)} disabled={busy !== null}><Trash2 /> Видалити назавжди</button>
              </span>
            </article>
          )
        })}
      </div>
    </>
  )
}
