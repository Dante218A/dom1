'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Inbox, RotateCcw, Trash2 } from 'lucide-react'
import type { ContactRequest } from '@/lib/contact-requests'
import type { Project } from '@/lib/client-projects'
import { projectMeta, projectSummary } from '@/lib/project-format'

const formatDateTime = (value: string) =>
  new Intl.DateTimeFormat('uk-UA', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Kyiv' }).format(new Date(value))

async function call(url: string, method: 'POST' | 'DELETE' | 'PATCH', body?: unknown) {
  try {
    const response = await fetch(url, { method, headers: body === undefined ? undefined : { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) })
    const data = await response.json().catch(() => ({})) as { error?: string }
    return response.ok ? null : data.error ?? 'Не вдалося виконати дію.'
  } catch {
    return 'Немає зʼєднання. Спробуйте ще раз.'
  }
}

// Trashed projects and site requests: restore them or remove them for good.
export function TrashSection({ projects, requests, onRequestRestored, onRequestDeleted }: {
  projects: Project[]
  requests: ContactRequest[]
  onRequestRestored: (id: string) => void
  onRequestDeleted: (id: string) => void
}) {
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

  async function restoreRequest(request: ContactRequest) {
    setBusy(request.id)
    const failed = await call(`/api/requests/${request.id}`, 'PATCH', { deleted: false })
    setBusy(null)
    setError(failed ?? '')
    if (!failed) onRequestRestored(request.id)
  }

  async function destroyRequest(request: ContactRequest) {
    if (!window.confirm(`Видалити заявку від «${request.name}» назавжди? Це не можна скасувати.`)) return
    setBusy(request.id)
    const failed = await call(`/api/requests/${request.id}`, 'DELETE')
    setBusy(null)
    setError(failed ?? '')
    if (!failed) onRequestDeleted(request.id)
  }

  return (
    <>
      <div className="cabinet-section-title">
        <div><span>TRASH</span><h2>Видалені</h2></div>
        <span className="cabinet-status"><Trash2 size={13} /> {projects.length + requests.length}</span>
      </div>
      <p className="tpl-intro">Сюди потрапляють видалені проєкти й заявки. Видалений проєкт клієнт уже не бачить, але всі дані збережені. Усе можна відновити або видалити назавжди. Клієнти при цьому не видаляються.</p>
      {error && <p className="pe-error" role="alert">{error}</p>}
      {projects.length === 0 && requests.length === 0 && <p className="admin-muted">Тут порожньо.</p>}
      {projects.length > 0 && <h3 className="trash-group-title">Проєкти · {projects.length}</h3>}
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
      {requests.length > 0 && (
        <>
          <h3 className="trash-group-title">Заявки · {requests.length}</h3>
          <div className="trash-list">
            {requests.map((request) => (
              <article key={request.id} className={`trash-item${busy === request.id ? ' is-busy' : ''}`}>
                <span className="trash-icon" aria-hidden="true"><Inbox /></span>
                <div>
                  <strong>{request.name}</strong>
                  <small>{[request.kind === 'booking' ? 'Запис на консультацію' : 'Заявка', request.phone, request.project_type].filter(Boolean).join(' · ')}</small>
                  <small>Надійшла {formatDateTime(request.created_at)}{request.deleted_at ? ` · видалено ${formatDateTime(request.deleted_at)}` : ''}</small>
                </div>
                <span className="trash-actions">
                  <button type="button" className="pe-btn pe-btn-solid" onClick={() => restoreRequest(request)} disabled={busy !== null}><RotateCcw /> Відновити</button>
                  <button type="button" className="pe-btn pe-btn-ghost pe-btn-danger-text" onClick={() => destroyRequest(request)} disabled={busy !== null}><Trash2 /> Видалити назавжди</button>
                </span>
              </article>
            ))}
          </div>
        </>
      )}
    </>
  )
}
