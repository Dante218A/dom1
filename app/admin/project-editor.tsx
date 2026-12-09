'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowDown, ArrowRight, ArrowUp, Check, HardHat, Pencil, Plus, Trash2, X, ChevronDown, Play, Undo2, RotateCcw } from 'lucide-react'
import type { ClientOption, Project, ProjectStage, ProjectTask, StageStatus } from '@/lib/client-projects'
import type { ProjectTemplate, TeamMember } from '@/lib/admin-templates'
import { StageMaterials } from '@/components/stage-materials'
import { StageListEditor, stagesPayload, templateStages, totalDays, type DraftStage } from './template-editor'
import { TemplateCardBody } from './template-card'
import { projectStatusLabel, stageStatusLabel } from '@/lib/project-format'
import { CURRENCIES, OBJECT_TYPES, objectTypeLabel, PROJECT_STATUSES, STAGE_STATUSES, type ObjectType } from '@/lib/project-template'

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

export function ProjectFormDialog({ project, clients, templates, initialTemplateId, initialClientId, allProjects = [], onClose, onSaved }: {
  project?: Project
  clients: ClientOption[]
  templates: ProjectTemplate[]
  /** Chosen in the picker: a template id, or null for a blank project. */
  initialTemplateId?: string | null
  /** Preselected client when the project is started from the client's card. */
  initialClientId?: string
  /** All projects, for address suggestions. */
  allProjects?: Project[]
  onClose: () => void
  onSaved: (id: string | null) => void
}) {
  const router = useRouter()
  const editing = Boolean(project)
  const currentClient = project?.project_members.find((m) => m.member_role === 'client')?.user_id ?? project?.contact_id ?? ''
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [clientId, setClientId] = useState(initialClientId ?? currentClient)
  const selectedClient = clients.find((client) => client.id === clientId)
  const pickedTemplate = initialTemplateId ? templates.find((t) => t.id === initialTemplateId) : undefined
  const [objectType, setObjectType] = useState<ObjectType | ''>(project?.object_type ?? pickedTemplate?.object_type ?? '')
  const pickTemplate = (type: ObjectType | '') => templates.find((template) => type && template.object_type === type)?.id ?? ''
  const [templateId, setTemplateId] = useState(() => initialTemplateId !== undefined ? initialTemplateId ?? '' : pickTemplate(project?.object_type ?? ''))
  // A choice made in the picker is kept when the object type changes.
  const [templateTouched, setTemplateTouched] = useState(initialTemplateId !== undefined)
  const selectedTemplate = templates.find((template) => template.id === templateId)
  // The stages this project will get: a copy of the template the admin can change here.
  const [stages, setStagesState] = useState<DraftStage[]>(() => templateStages(templates.find((t) => t.id === templateId)))
  const [stagesEdited, setStagesEdited] = useState(false)
  const setStages = (next: DraftStage[]) => { setStagesState(next); setStagesEdited(true) }
  const toggleStage = (index: number, open: boolean) => setStagesState((current) => current.map((stage, i) => i === index ? { ...stage, open } : stage))
  function chooseTemplate(id: string, touched: boolean) {
    if (id === templateId) return
    if (stagesEdited && stages.length > 0 && !window.confirm('Ваші зміни в етапах буде замінено етапами нового шаблону. Продовжити?')) return
    setTemplateId(id)
    setStagesState(templateStages(templates.find((t) => t.id === id)))
    setStagesEdited(false)
    if (touched) setTemplateTouched(true)
  }
  const sortedTemplates = [...templates].sort((a, b) => Number(b.object_type === objectType) - Number(a.object_type === objectType))

  function changeObjectType(type: ObjectType | '') {
    setObjectType(type)
    if (!templateTouched) chooseTemplate(pickTemplate(type), false)
  }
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
      city: value('city'),
      district: value('district'),
      complex_name: value('complex_name'),
      street: value('street'),
      unit: value('unit'),
      object_type: objectType,
      project_type: objectType === 'other' ? value('project_type') : objectType ? objectTypeLabel[objectType] : '',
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
      payload.templateId = templateId || null
      const unnamed = stages.findIndex((stage) => !stage.title.trim())
      if (unnamed >= 0) { setError(`Етап ${unnamed + 1} без назви.`); toggleStage(unnamed, true); return }
      payload.stages = stagesPayload(stages)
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
            {!editing && pickedTemplate && <small className="pe-picked">за шаблоном «{pickedTemplate.title}»</small>}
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
            <select name="clientId" value={clientId} onChange={(event) => setClientId(event.target.value)}>
              <option value="">— не призначено —</option>
              {clients.map((client) => <option key={client.id} value={client.id}>{[client.full_name || 'Без імені', client.phone, client.kind === 'contact' ? 'без кабінету' : ''].filter(Boolean).join(' · ')}</option>)}
            </select>
            {selectedClient && (selectedClient.phone || selectedClient.city || selectedClient.about) && (
              <span className="pe-client-card">
                {selectedClient.phone && <a href={`tel:${selectedClient.phone.replace(/[^\d+]/g, '')}`}>{selectedClient.phone}</a>}
                {selectedClient.city && <span>{selectedClient.city}</span>}
                {selectedClient.about && <q>{selectedClient.about}</q>}
              </span>
            )}
            {clients.length === 0 && <small>Клієнтів ще немає. Додайте клієнта в розділі «Клієнти» — реєстрація не потрібна.</small>}
          </label>

          <fieldset className="pe-location pe-span-2">
            <legend>Розташування</legend>
            <label className="pe-field">
              <span>Місто</span>
              <input name="city" list="pe-cities" maxLength={120} defaultValue={project?.city ?? ''} placeholder="Одеса" />
            </label>
            <label className="pe-field">
              <span>Район</span>
              <input name="district" list="pe-districts" maxLength={120} defaultValue={project?.district ?? ''} placeholder="Аркадія, Таїрова, Фонтан…" />
            </label>
            <label className="pe-field pe-span-2">
              <span>ЖК, котеджне містечко або кооператив</span>
              <input name="complex_name" list="pe-complexes" maxLength={160} defaultValue={project?.complex_name ?? ''} placeholder="ЖК «Кадор», КМ «Совіньйон», ОК «Дружба»…" />
              <small>Проєкти з однаковою назвою збираються разом у списку.</small>
            </label>
            <label className="pe-field">
              <span>Вулиця, будинок</span>
              <input name="street" list="pe-streets" maxLength={200} defaultValue={project?.street ?? ''} placeholder="вул. Генуезька, 3" />
            </label>
            <label className="pe-field">
              <span>Квартира / ділянка / офіс</span>
              <input name="unit" maxLength={60} defaultValue={project?.unit ?? ''} placeholder="кв. 45" />
            </label>
            {(['city', 'district', 'complex_name', 'street'] as const).map((key) => (
              <datalist key={key} id={`pe-${key === 'city' ? 'cities' : key === 'district' ? 'districts' : key === 'complex_name' ? 'complexes' : 'streets'}`}>
                {[...new Set(allProjects.map((p) => p[key]).filter((v): v is string => Boolean(v)))].sort((a, b) => a.localeCompare(b, 'uk')).map((v) => <option key={v} value={v} />)}
              </datalist>
            ))}
          </fieldset>
          <label className="pe-field">
            <span>Тип об’єкта</span>
            <select value={objectType} onChange={(event) => changeObjectType(event.target.value as ObjectType | '')}>
              <option value="">— оберіть —</option>
              {OBJECT_TYPES.map((type) => <option key={type} value={type}>{objectTypeLabel[type]}</option>)}
            </select>
          </label>
          {objectType === 'other' && (
            <label className="pe-field pe-span-2">
              <span>Що це за об’єкт</span>
              <input name="project_type" required maxLength={120} defaultValue={project?.object_type === 'other' ? project.project_type ?? '' : ''} placeholder="Кав’ярня, салон краси, склад…" />
            </label>
          )}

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
            <div className="pe-template pe-span-2">
              <label className="pe-field">
                <span>Шаблон етапів</span>
                <select value={templateId} onChange={(event) => chooseTemplate(event.target.value, true)}>
                  <option value="">Без шаблону — складу етапи сам</option>
                  {sortedTemplates.map((template) => (
                    <option key={template.id} value={template.id}>
                      {template.title}{template.object_type ? ` · ${objectTypeLabel[template.object_type]}` : ''}
                    </option>
                  ))}
                </select>
              </label>
              <div className="pe-stage-builder">
                <div className="pe-stage-builder-head">
                  <strong>Етапи цього проєкту</strong>
                  <span>
                    {stages.length} етапів · {stages.reduce((sum, stage) => sum + stage.tasks.length, 0)} задач
                    {totalDays(stages) > 0 && <> · ≈ {totalDays(stages)} днів</>}
                    {stagesEdited && selectedTemplate && <em> · змінено під цей проєкт</em>}
                  </span>
                </div>
                <small>Додавайте, видаляйте й перетягуйте етапи — сам шаблон не зміниться. Якщо вказано дату старту, терміни розрахуються автоматично.</small>
                <StageListEditor stages={stages} onChange={setStages} onToggle={toggleStage} templates={templates} />
                {stagesEdited && selectedTemplate && (
                  <button type="button" className="pe-link-btn" onClick={() => { if (window.confirm('Повернути етапи як у шаблоні?')) { setStagesState(templateStages(selectedTemplate)); setStagesEdited(false) } }}>
                    Повернути як у шаблоні
                  </button>
                )}
              </div>
            </div>
          )}

          {error && <p className="pe-error pe-span-2" role="alert">{error}</p>}

          <footer className="pe-actions pe-span-2">
            {editing && (
              confirmDelete ? (
                <span className="pe-confirm">
                  Перемістити проєкт у «Видалені»? Клієнт перестане його бачити, але все збережеться — його можна відновити.
                  <button type="button" className="pe-btn pe-btn-danger" onClick={remove} disabled={busy}>Так, у видалені</button>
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

export function StageEditor({ project, team, currentUserId }: { project: Project; team: TeamMember[]; currentUserId: string }) {
  const router = useRouter()
  const [stages, setStages] = useState<ProjectStage[]>(project.project_stages)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [adding, setAdding] = useState(false)
  // Stages are folded: a click on the name opens the details below it.
  const [open, setOpen] = useState<Set<string>>(new Set())
  const toggle = (id: string) => setOpen((set) => { const next = new Set(set); if (next.has(id)) next.delete(id); else next.add(id); return next })

  useEffect(() => { setStages(project.project_stages) }, [project.project_stages])

  const done = stages.filter((stage) => stage.status === 'completed').length
  const progress = stages.length
    ? Math.round(stages.reduce((sum, stage) => sum + (stage.status === 'completed' ? 100 : stage.progress), 0) / stages.length)
    : 0

  async function run(key: string, action: () => Promise<{ error: string | null }>) {
    setBusy(key)
    setError('')
    const result = await action()
    setBusy(null)
    if (result.error) { setError(result.error); router.refresh(); return false }
    router.refresh()
    return true
  }

  // «Почати» / «Завершити»: the stage's real days; status follows them.
  function mark(stage: ProjectStage, action: 'start' | 'finish' | 'undo_start' | 'undo_finish', day?: string) {
    const fields: Partial<ProjectStage> =
      action === 'start' ? { started_on: day, status: 'in_progress' }
      : action === 'finish' ? { started_on: stage.started_on ?? day, finished_on: day, status: 'completed' }
      : action === 'undo_start' ? { started_on: null, status: 'upcoming' }
      : { finished_on: null, status: 'in_progress' }
    setStages((list) => list.map((s) => s.id === stage.id ? { ...s, ...fields, progress: fields.status === 'completed' ? 100 : s.progress } : s))
    run(stage.id, () => send(`/api/admin/stages/${stage.id}`, 'PATCH', fields))
  }

  function setProgress(stage: ProjectStage, value: number) {
    setStages((list) => list.map((s) => s.id === stage.id ? { ...s, progress: value } : s))
    run(stage.id, () => send(`/api/admin/stages/${stage.id}`, 'PATCH', { progress: value }))
  }

  function setResponsible(stage: ProjectStage, responsible_id: string | null) {
    setStages((list) => list.map((s) => s.id === stage.id ? { ...s, responsible_id } : s))
    run(stage.id, () => send(`/api/admin/stages/${stage.id}`, 'PATCH', { responsible_id }))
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
      start_date: String(form.get('start_date') ?? ''),
      due_date: String(form.get('due_date') ?? ''),
    }
    if (payload.start_date && payload.due_date && payload.due_date < payload.start_date) { setError('Дата завершення не може бути раніше за дату початку.'); return }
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
          <small>{done} з {stages.length} етапів завершено</small>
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
                <button type="button" className={`pe-stage-toggle${open.has(stage.id) ? ' is-open' : ''}`} aria-expanded={open.has(stage.id)} onClick={() => toggle(stage.id)}>
                  <span className="pe-stage-title">
                    <strong>{stage.title}</strong>
                    <span className={`pe-stage-pill is-${stage.status}`}>{stageStatusLabel[stage.status]}</span>
                  </span>
                  <span className="pe-stage-summary">
                    {(stage.start_date || stage.due_date) && <small>{stageDates(stage)}</small>}
                    {stage.responsible_id && <small><HardHat /> {team.find((m) => m.id === stage.responsible_id)?.full_name ?? 'призначено'}</small>}
                    <small>{stage.project_tasks.filter((t) => t.done).length}/{stage.project_tasks.length} задач</small>
                    <span className="pe-stage-mini" aria-hidden="true"><i style={{ width: `${stage.status === 'completed' ? 100 : stage.progress}%` }} /></span>
                    <b>{stage.status === 'completed' ? 100 : stage.progress}%</b>
                  </span>
                  <ChevronDown className="pe-stage-chevron" />
                </button>
                {open.has(stage.id) && (
                <div className="pe-stage-details">
                {stage.description && <p>{stage.description}</p>}
                <label className="pe-responsible">
                  <HardHat />
                  <span>Відповідальний</span>
                  <select
                    value={stage.responsible_id ?? ''}
                    disabled={busy !== null}
                    onChange={(event) => setResponsible(stage, event.target.value || null)}
                  >
                    <option value="">— не призначено —</option>
                    {team.map((member) => <option key={member.id} value={member.id}>{member.full_name}{member.role ? ` · ${member.role}` : ''}</option>)}
                  </select>
                </label>
                <StageProgress stage={stage} disabled={busy !== null} onSave={(value) => setProgress(stage, value)} />
                <StageMarks stage={stage} disabled={busy === stage.id} onMark={(action, day) => mark(stage, action, day)} />
                <StageTasks stage={stage} team={team} onChanged={() => router.refresh()} />
                <StageMaterials project={project} stage={stage} currentUserId={currentUserId} isStaff />
                </div>
                )}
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
        <label><span>Початок</span><input type="date" name="start_date" defaultValue={stage?.start_date ?? ''} /></label>
        <label><span>Планове завершення</span><input type="date" name="due_date" defaultValue={stage?.due_date ?? ''} /></label>
        <span className="pe-actions-main">
          <button type="button" className="pe-btn pe-btn-ghost" onClick={onCancel} disabled={busy}>Скасувати</button>
          <button type="submit" className="pe-btn pe-btn-solid" disabled={busy}>{busy ? 'Зберігаю…' : 'Зберегти'}</button>
        </span>
      </div>
    </form>
  )
}

/* ---------------- Tasks inside a stage ---------------- */

function StageTasks({ stage, team, onChanged }: { stage: ProjectStage; team: TeamMember[]; onChanged: () => void }) {
  const [tasks, setTasks] = useState<ProjectTask[]>(stage.project_tasks)
  const [title, setTitle] = useState('')
  const [assignee, setAssignee] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)

  useEffect(() => { setTasks(stage.project_tasks) }, [stage.project_tasks])
  const done = tasks.filter((task) => task.done).length

  async function change(task: ProjectTask, patch: Partial<ProjectTask>) {
    setTasks((list) => list.map((t) => t.id === task.id ? { ...t, ...patch } : t))
    const result = await send(`/api/admin/tasks/${task.id}`, 'PATCH', patch)
    if (result.error) { setError(result.error); setTasks(stage.project_tasks) } else setError('')
    onChanged()
  }

  async function remove(task: ProjectTask) {
    if (!window.confirm(`Видалити задачу «${task.title}»?`)) return
    setTasks((list) => list.filter((t) => t.id !== task.id))
    const result = await send(`/api/admin/tasks/${task.id}`, 'DELETE')
    if (result.error) { setError(result.error); setTasks(stage.project_tasks) }
    onChanged()
  }

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!title.trim()) return
    setBusy(true)
    const result = await send(`/api/admin/stages/${stage.id}/tasks`, 'POST', { title, assignee_id: assignee || null })
    setBusy(false)
    if (result.error) { setError(result.error); return }
    setTasks((list) => [...list, result.data.task as ProjectTask])
    setTitle('')
    setError('')
    onChanged()
  }

  return (
    <div className="pe-tasks">
      <button type="button" className="pe-tasks-toggle" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        Задачі <strong>{done}/{tasks.length}</strong>
        <span className="pe-tasks-bar"><i style={{ width: tasks.length ? `${(done / tasks.length) * 100}%` : 0 }} /></span>
      </button>
      {open && (
        <>
          {error && <p className="pe-error" role="alert">{error}</p>}
          <ul>
            {tasks.map((task) => (
              <li key={task.id} className={task.done ? 'is-done' : ''}>
                <label className="pe-task-check">
                  <input type="checkbox" checked={task.done} onChange={(event) => change(task, { done: event.target.checked })} />
                  <span>{task.title}</span>
                </label>
                <select aria-label={`Виконавець задачі ${task.title}`} value={task.assignee_id ?? ''} onChange={(event) => change(task, { assignee_id: event.target.value || null })}>
                  <option value="">Виконавець</option>
                  {team.map((member) => <option key={member.id} value={member.id}>{member.full_name}{member.role ? ` · ${member.role}` : ''}</option>)}
                </select>
                <button type="button" className="pe-icon-btn is-danger" onClick={() => remove(task)} aria-label={`Видалити задачу ${task.title}`}><Trash2 /></button>
              </li>
            ))}
          </ul>
          <form className="pe-task-add" onSubmit={add}>
            <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={200} placeholder="Нова задача" aria-label="Нова задача" />
            <select value={assignee} onChange={(event) => setAssignee(event.target.value)} aria-label="Виконавець нової задачі">
              <option value="">Виконавець</option>
              {team.map((member) => <option key={member.id} value={member.id}>{member.full_name}</option>)}
            </select>
            <button type="submit" className="pe-btn pe-btn-ghost" disabled={busy || !title.trim()}><Plus /> Додати</button>
          </form>
        </>
      )}
    </div>
  )
}

const shortDate = (value: string) => new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'short' }).format(new Date(value))
function stageDates(stage: ProjectStage) {
  if (stage.start_date && stage.due_date) return `${shortDate(stage.start_date)} — ${shortDate(stage.due_date)}`
  if (stage.due_date) return `до ${shortDate(stage.due_date)}`
  return `з ${shortDate(stage.start_date!)}`
}

// Stage percent: follows the tasks when there are any, otherwise set by hand.
const todayKyiv = () => {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Kyiv', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date())
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}
const markDay = (value: string) => new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`))

// Start and finish of a stage, side by side, each with its own date — the
// same controls as the construction board.
function StageMarks({ stage, disabled, onMark }: {
  stage: ProjectStage
  disabled: boolean
  onMark: (action: 'start' | 'finish' | 'undo_start' | 'undo_finish', day?: string) => void
}) {
  const today = todayKyiv()
  const [startDay, setStartDay] = useState(today)
  const [endDay, setEndDay] = useState(today)
  const started = stage.status !== 'upcoming'
  const finished = stage.status === 'completed'
  const startedOn = stage.started_on ?? null
  return (
    <div className="cs-marks pe-marks">
      <div className={`cs-mark${started ? ' is-set' : ''}`}>
        <span className="cs-mark-label">Початок</span>
        {started ? (
          <>
            <span className="cs-mark-value"><Check /> {startedOn ? markDay(startedOn) : 'почато'}</span>
            {!finished && <button type="button" className="cs-undo" disabled={disabled} onClick={() => onMark('undo_start')}><Undo2 /> Скасувати</button>}
          </>
        ) : (
          <>
            <input type="date" className="cs-date" value={startDay} max={today} onChange={(e) => setStartDay(e.target.value)} aria-label={`Дата початку: ${stage.title}`} />
            <button type="button" className="pe-btn pe-btn-solid cs-go-btn" disabled={disabled} onClick={() => onMark('start', startDay)}><Play /> Почати</button>
          </>
        )}
      </div>
      <div className={`cs-mark${finished ? ' is-set' : ''}`}>
        <span className="cs-mark-label">Завершення</span>
        {finished ? (
          <>
            <span className="cs-mark-value"><Check /> {stage.finished_on ? markDay(stage.finished_on) : 'завершено'}</span>
            <button type="button" className="cs-undo" disabled={disabled} onClick={() => onMark('undo_finish')}><RotateCcw /> Скасувати</button>
          </>
        ) : (
          <>
            <input type="date" className="cs-date" value={endDay} max={today} min={startedOn ?? (started ? undefined : startDay)} onChange={(e) => setEndDay(e.target.value)} aria-label={`Дата завершення: ${stage.title}`} />
            <button type="button" className="pe-btn pe-btn-solid cs-finish-btn" disabled={disabled} onClick={() => onMark('finish', started ? endDay : endDay < startDay ? startDay : endDay)}><Check /> Завершити</button>
          </>
        )}
      </div>
    </div>
  )
}

function StageProgress({ stage, disabled, onSave }: { stage: ProjectStage; disabled: boolean; onSave: (value: number) => void }) {
  const [value, setValue] = useState(stage.progress)
  useEffect(() => { setValue(stage.progress) }, [stage.progress])
  const auto = stage.project_tasks.length > 0 || stage.status === 'completed'
  const commit = () => { if (value !== stage.progress) onSave(value) }
  return (
    <div className="pe-progress">
      <span className="pe-progress-label">Виконано <strong>{value}%</strong></span>
      {auto ? (
        <>
          <span className="pe-progress-bar"><i style={{ width: `${value}%` }} /></span>
          <small>{stage.status === 'completed' ? 'етап завершено' : 'рахується із задач'}</small>
        </>
      ) : (
        <input
          type="range" min={0} max={100} step={5} value={value} disabled={disabled}
          style={{ ['--value' as string]: `${value}%` }}
          aria-label={`Відсоток виконання етапу ${stage.title}`}
          onChange={(event) => setValue(Number(event.target.value))}
          onPointerUp={commit} onKeyUp={commit} onBlur={commit}
        />
      )}
    </div>
  )
}

/* ---------------- "New project": start from a template or from scratch ---------------- */

export function NewProjectPicker({ templates, onPick, onClose }: {
  templates: ProjectTemplate[]
  onPick: (templateId: string | null) => void
  onClose: () => void
}) {
  const first = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    first.current?.focus()
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = overflow }
  }, [onClose])

  const works = templates.filter((template) => template.sort_order < 10)
  const others = templates.filter((template) => template.sort_order >= 10)

  return (
    <div className="pe-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <div className="pe-dialog np-dialog" role="dialog" aria-modal="true" aria-labelledby="np-title">
        <header className="pe-dialog-head">
          <div>
            <span>Новий запис</span>
            <h2 id="np-title">З чого <em>почнемо?</em></h2>
            <p className="np-lead">Оберіть готовий шаблон — етапи, задачі й терміни з’являться одразу, і їх можна буде змінити. Або почніть з чистого аркуша.</p>
          </div>
          <button type="button" className="pe-icon-btn" onClick={onClose} aria-label="Закрити"><X /></button>
        </header>

        <div className="np-body">
          <button ref={first} type="button" className="np-blank" onClick={() => onPick(null)}>
            <span className="np-blank-icon" aria-hidden="true"><Plus /></span>
            <span>
              <strong>Новий проєкт без шаблону</strong>
              <small>Порожній проєкт — етапи складете самі у конструкторі.</small>
            </span>
          </button>

          {works.length > 0 && <h3 className="np-group">Будівництво та ремонт</h3>}
          <div className="np-grid">
            {works.map((template) => (
              <button key={template.id} type="button" className="tpl-card np-card" onClick={() => onPick(template.id)}>
                <TemplateCardBody template={template} stagesShown={3} />
                <span className="np-card-cta">Обрати шаблон <ArrowRight /></span>
              </button>
            ))}
          </div>

          {others.length > 0 && <h3 className="np-group">Дизайн та інші шаблони</h3>}
          <div className="np-grid">
            {others.map((template) => (
              <button key={template.id} type="button" className="tpl-card np-card" onClick={() => onPick(template.id)}>
                <TemplateCardBody template={template} stagesShown={3} />
                <span className="np-card-cta">Обрати шаблон <ArrowRight /></span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
