'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowDown, ArrowUp, Check, Pencil, Plus, Trash2, X } from 'lucide-react'
import type { ClientOption, Project, ProjectStage, StageStatus } from '@/lib/client-projects'
import { projectStatusLabel, stageStatusLabel } from '@/lib/project-format'
import { CURRENCIES, PROJECT_STATUSES, STAGE_STATUSES, STAGE_TEMPLATE } from '@/lib/project-template'

// Sends a change to /api/admin/* and returns the error text, or null when it worked.
async function send(url: string, method: 'POST' | 'PATCH' | 'DELETE', body?: unknown): Promise<{ error: string | null; data: Record<string, unknown> }> {
  try {
    const response = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const data = await response.json().catch(() => ({})) as Record<string, unknown>
    return { error: response.ok ? null : String(data.error ?? 'Не вдалося зберегти.'), data }
  } catch {
    return { error: 'Немає зʼєднання. Спробуйте ще раз.', data: {} }
  }
}

/* ---------------- Project create / edit dialog ---------------- */

export function ProjectFormDialog({ project, clients, onClose, onSaved }: {
  project?: Project
  clients: ClientOption[]
  onClose: () => void
  onSaved: (id: string | null) => void
}) {
  const router = useRouter()
  const editing = Boolean(project)
  const currentClient = project?.project_members.find((m) => m.member_role === 'client')?.user_id ?? ''
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const firstField = useRef<HTMLInputElement>(null)

  useEffect(() => {
    firstField.current?.focus()
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape' && !busy) onClose() }
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = overflow }
  }, [busy, onClose])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const value = (name: string) => String(form.get(name) ?? '')
    const payload: Record<string, unknown> = {
      title: value('title'),
      location: value('location'),
      project_type: value('project_type'),
      area: value('area'),
      total_amount: value('total_amount'),
      currency: value('currency'),
      status: value('status'),
      start_date: value('start_date'),
      target_date: value('target_date'),
    }
    const clientId = value('clientId')
    if (!editing) {
      payload.clientId = clientId || null
      payload.useTemplate = form.get('useTemplate') === 'on'
    } else if (clientId !== currentClient) {
      payload.clientId = clientId || null
    }
    if (payload.start_date && payload.target_date && String(payload.target_date) < String(payload.start_date)) {
      setError('Дата завершення не може бути раніше за дату старту.')
      return
    }

    setBusy(true)
    setError('')
    const result = editing
      ? await send(`/api/admin/projects/${project!.id}`, 'PATCH', payload)
      : await send('/api/admin/projects', 'POST', payload)
    setBusy(false)
    if (result.error) { setError(result.error); return }
    if (result.data.warning) window.alert(String(result.data.warning))
    router.refresh()
    onSaved(editing ? project!.id : (result.data.id as string) ?? null)
  }

  async function remove() {
    if (!project) return
    setBusy(true)
    setError('')
    const result = await send(`/api/admin/projects/${project.id}`, 'DELETE')
    setBusy(false)
    if (result.error) { setError(result.error); return }
    router.refresh()
    onSaved(null)
  }

  return (
    <div className="pe-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose() }}>
      <div className="pe-dialog" role="dialog" aria-modal="true" aria-labelledby="pe-title">
        <header className="pe-dialog-head">
          <div>
            <span>{editing ? 'Редагування' : 'Новий запис'}</span>
            <h2 id="pe-title">{editing ? project!.title : <>Новий <em>проєкт</em></>}</h2>
          </div>
          <button type="button" className="pe-icon-btn" onClick={onClose} aria-label="Закрити" disabled={busy}><X /></button>
        </header>

        <form className="pe-form" onSubmit={submit}>
          <label className="pe-field pe-span-2">
            <span>Назва проєкту *</span>
            <input ref={firstField} name="title" required maxLength={160} defaultValue={project?.title ?? ''} placeholder="Квартира на Французькому бульварі" />
          </label>

          <label className="pe-field pe-span-2">
            <span>Клієнт</span>
            <select name="clientId" defaultValue={currentClient}>
              <option value="">— не призначено —</option>
              {clients.map((client) => <option key={client.id} value={client.id}>{client.full_name || 'Без імені'}</option>)}
            </select>
            {clients.length === 0 && <small>Клієнтів ще немає. Клієнт з’явиться тут, коли зареєструється або увійде за запрошенням.</small>}
          </label>

          <label className="pe-field">
            <span>Адреса / місто</span>
            <input name="location" maxLength={200} defaultValue={project?.location ?? ''} placeholder="Одеса" />
          </label>
          <label className="pe-field">
            <span>Тип об’єкта</span>
            <input name="project_type" maxLength={120} defaultValue={project?.project_type ?? ''} placeholder="Квартира, будинок, кав’ярня…" list="pe-types" />
            <datalist id="pe-types"><option value="Квартира" /><option value="Будинок" /><option value="Кав’ярня" /><option value="Офіс" /></datalist>
          </label>

          <label className="pe-field">
            <span>Площа, м²</span>
            <input name="area" inputMode="decimal" defaultValue={project?.area ?? ''} placeholder="72" />
          </label>
          <label className="pe-field">
            <span>Статус</span>
            <select name="status" defaultValue={project?.status ?? 'planning'}>
              {PROJECT_STATUSES.map((status) => <option key={status} value={status}>{projectStatusLabel[status]}</option>)}
            </select>
          </label>

          <label className="pe-field">
            <span>Старт</span>
            <input type="date" name="start_date" defaultValue={project?.start_date ?? ''} />
          </label>
          <label className="pe-field">
            <span>Завершення</span>
            <input type="date" name="target_date" defaultValue={project?.target_date ?? ''} />
          </label>

          <div className="pe-field pe-span-2 pe-money">
            <label>
              <span>Вартість проєкту</span>
              <input name="total_amount" inputMode="decimal" defaultValue={project?.total_amount ?? ''} placeholder="2 400" />
            </label>
            <label>
              <span>Валюта</span>
              <select name="currency" defaultValue={project?.currency ?? 'USD'}>
                {CURRENCIES.map((currency) => <option key={currency} value={currency}>{currency}</option>)}
              </select>
            </label>
          </div>

          {!editing && (
            <label className="pe-template pe-span-2">
              <input type="checkbox" name="useTemplate" defaultChecked />
              <span>
                <strong>Додати етапи за шаблоном</strong>
                <small>{STAGE_TEMPLATE.map((stage) => stage.title).join(' → ')}</small>
              </span>
            </label>
          )}

          {error && <p className="pe-error pe-span-2" role="alert">{error}</p>}

          <footer className="pe-actions pe-span-2">
            {editing && (
              confirmDelete ? (
                <span className="pe-confirm">
                  Видалити проєкт разом з етапами, коментарями й платежами? Це не можна скасувати.
                  <button type="button" className="pe-btn pe-btn-danger" onClick={remove} disabled={busy}>Так, видалити</button>
                  <button type="button" className="pe-btn pe-btn-ghost" onClick={() => setConfirmDelete(false)} disabled={busy}>Ні</button>
                </span>
              ) : (
                <button type="button" className="pe-btn pe-btn-ghost pe-btn-danger-text" onClick={() => setConfirmDelete(true)} disabled={busy}><Trash2 /> Видалити</button>
              )
            )}
            <span className="pe-actions-main">
              <button type="button" className="pe-btn pe-btn-ghost" onClick={onClose} disabled={busy}>Скасувати</button>
              <button type="submit" className="pe-btn pe-btn-solid" disabled={busy}>{busy ? 'Зберігаю…' : editing ? 'Зберегти' : 'Створити проєкт'}</button>
            </span>
          </footer>
        </form>
      </div>
    </div>
  )
}

/* ---------------- Stage editor ---------------- */

export function StageEditor({ project }: { project: Project }) {
  const router = useRouter()
  const [stages, setStages] = useState<ProjectStage[]>(project.project_stages)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [adding, setAdding] = useState(false)

  useEffect(() => { setStages(project.project_stages) }, [project.project_stages])

  const done = stages.filter((stage) => stage.status === 'completed').length
  const progress = stages.length ? Math.round((done / stages.length) * 100) : 0

  async function run(key: string, action: () => Promise<{ error: string | null }>) {
    setBusy(key)
    setError('')
    const result = await action()
    setBusy(null)
    if (result.error) { setError(result.error); router.refresh(); return false }
    router.refresh()
    return true
  }

  function setStatus(stage: ProjectStage, status: StageStatus) {
    if (stage.status === status) return
    setStages((list) => list.map((s) => s.id === stage.id ? { ...s, status } : s))
    run(stage.id, () => send(`/api/admin/stages/${stage.id}`, 'PATCH', { status }))
  }

  function move(index: number, delta: number) {
    const target = index + delta
    if (target < 0 || target >= stages.length) return
    const next = [...stages]
    ;[next[index], next[target]] = [next[target], next[index]]
    setStages(next.map((stage, position) => ({ ...stage, position })))
    run('order', () => send(`/api/admin/projects/${project.id}/stages`, 'PATCH', { order: next.map((stage) => stage.id) }))
  }

  async function remove(stage: ProjectStage) {
    if (!window.confirm(`Видалити етап «${stage.title}»?`)) return
    setStages((list) => list.filter((s) => s.id !== stage.id))
    await run(stage.id, () => send(`/api/admin/stages/${stage.id}`, 'DELETE'))
  }

  async function save(stage: ProjectStage | null, form: FormData) {
    const payload = {
      title: String(form.get('title') ?? ''),
      description: String(form.get('description') ?? ''),
      due_date: String(form.get('due_date') ?? ''),
    }
    const ok = stage
      ? await run(stage.id, () => send(`/api/admin/stages/${stage.id}`, 'PATCH', payload))
      : await run('new', () => send(`/api/admin/projects/${project.id}/stages`, 'POST', payload))
    if (ok) { setEditingId(null); setAdding(false) }
  }

  return (
    <section className="cabinet-panel pe-stages">
      <div className="pe-stages-head">
        <div>
          <h3>Етапи проєкту</h3>
          <small>Клієнт бачить ці зміни у своєму кабінеті одразу після збереження.</small>
        </div>
        <div className="pe-stages-progress" aria-label={`Виконано ${progress}%`}>
          <strong>{progress}%</strong>
          <span><i style={{ width: `${progress}%` }} /></span>
          <small>{done} з {stages.length} виконано</small>
        </div>
      </div>

      {error && <p className="pe-error" role="alert">{error}</p>}

      {stages.length === 0 && !adding && <p className="cabinet-muted">Етапів ще немає. Додайте перший.</p>}

      <ol className="pe-stage-list">
        {stages.map((stage, index) => (
          <li key={stage.id} className={`pe-stage is-${stage.status}${busy === stage.id ? ' is-busy' : ''}`}>
            <span className="pe-stage-num">{stage.status === 'completed' ? <Check /> : index + 1}</span>

            {editingId === stage.id ? (
              <StageForm stage={stage} busy={busy === stage.id} onCancel={() => setEditingId(null)} onSave={(form) => save(stage, form)} />
            ) : (
              <div className="pe-stage-body">
                <div className="pe-stage-title">
                  <strong>{stage.title}</strong>
                  {stage.due_date && <small>до {new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'long' }).format(new Date(stage.due_date))}</small>}
                </div>
                {stage.description && <p>{stage.description}</p>}
                <div className="pe-status" role="group" aria-label={`Статус етапу ${stage.title}`}>
                  {STAGE_STATUSES.map((status) => (
                    <button
                      type="button"
                      key={status}
                      className={`is-${status}${stage.status === status ? ' is-active' : ''}`}
                      aria-pressed={stage.status === status}
                      disabled={busy !== null}
                      onClick={() => setStatus(stage, status)}
                    >
                      {stageStatusLabel[status]}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {editingId !== stage.id && (
              <div className="pe-stage-tools">
                <button type="button" className="pe-icon-btn" onClick={() => move(index, -1)} disabled={index === 0 || busy !== null} aria-label="Вище"><ArrowUp /></button>
                <button type="button" className="pe-icon-btn" onClick={() => move(index, 1)} disabled={index === stages.length - 1 || busy !== null} aria-label="Нижче"><ArrowDown /></button>
                <button type="button" className="pe-icon-btn" onClick={() => setEditingId(stage.id)} disabled={busy !== null} aria-label="Редагувати"><Pencil /></button>
                <button type="button" className="pe-icon-btn is-danger" onClick={() => remove(stage)} disabled={busy !== null} aria-label="Видалити"><Trash2 /></button>
              </div>
            )}
          </li>
        ))}
        {adding && (
          <li className="pe-stage is-new">
            <span className="pe-stage-num"><Plus /></span>
            <StageForm stage={null} busy={busy === 'new'} onCancel={() => setAdding(false)} onSave={(form) => save(null, form)} />
          </li>
        )}
      </ol>

      {!adding && (
        <button type="button" className="pe-add-stage" onClick={() => { setAdding(true); setEditingId(null) }} disabled={busy !== null}>
          <Plus /> Додати етап
        </button>
      )}
    </section>
  )
}

function StageForm({ stage, busy, onCancel, onSave }: {
  stage: ProjectStage | null
  busy: boolean
  onCancel: () => void
  onSave: (form: FormData) => void
}) {
  return (
    <form className="pe-stage-form" onSubmit={(event) => { event.preventDefault(); onSave(new FormData(event.currentTarget)) }}>
      <input name="title" required maxLength={160} defaultValue={stage?.title ?? ''} placeholder="Назва етапу" autoFocus />
      <textarea name="description" maxLength={1000} rows={2} defaultValue={stage?.description ?? ''} placeholder="Що отримає клієнт (необов’язково)" />
      <div className="pe-stage-form-row">
        <label><span>Термін</span><input type="date" name="due_date" defaultValue={stage?.due_date ?? ''} /></label>
        <span className="pe-actions-main">
          <button type="button" className="pe-btn pe-btn-ghost" onClick={onCancel} disabled={busy}>Скасувати</button>
          <button type="submit" className="pe-btn pe-btn-solid" disabled={busy}>{busy ? 'Зберігаю…' : 'Зберегти'}</button>
        </span>
      </div>
    </form>
  )
}
