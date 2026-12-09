'use client'

import { useMemo, useRef, useState, type DragEvent, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowDown, ArrowLeft, ArrowUp, ChevronDown, Copy, GripVertical, Layers, Pencil, Plus, Trash2 } from 'lucide-react'
import type { ProjectTemplate } from '@/lib/admin-templates'
import { StageNameInput } from './stage-name-input'
import { TemplateCardBody } from './template-card'
import { OBJECT_TYPES, objectTypeLabel, STAGE_NAME_SUGGESTIONS, stageGroup, type ObjectType } from '@/lib/project-template'

export interface DraftTask { key: string; title: string }
export interface DraftStage { key: string; title: string; description: string; duration_days: string; tasks: DraftTask[]; open: boolean }
interface Draft { title: string; tagline: string; description: string; object_type: ObjectType | ''; stages: DraftStage[] }

let keySeed = 0
const newKey = () => `k${Date.now().toString(36)}${(keySeed++).toString(36)}`

// Editable copy of a template's stages (new keys, so two copies never clash).
export const templateStages = (template: ProjectTemplate | null | undefined): DraftStage[] =>
  (template?.template_stages ?? []).map((stage) => ({
    key: newKey(),
    title: stage.title,
    description: stage.description ?? '',
    duration_days: stage.duration_days ? String(stage.duration_days) : '',
    tasks: stage.template_tasks.map((task) => ({ key: newKey(), title: task.title })),
    open: false,
  }))

// Shape the server expects for a list of stages.
export const stagesPayload = (stages: DraftStage[]) => stages.map((stage) => ({
  title: stage.title,
  description: stage.description,
  duration_days: stage.duration_days || null,
  tasks: stage.tasks.map((task) => task.title).filter((title) => title.trim()),
}))

const toDraft = (template: ProjectTemplate | null): Draft => ({
  title: template?.title ?? '',
  tagline: template?.tagline ?? '',
  description: template?.description ?? '',
  object_type: template?.object_type ?? '',
  stages: (template?.template_stages ?? []).map((stage) => ({
    key: stage.id,
    title: stage.title,
    description: stage.description ?? '',
    duration_days: stage.duration_days ? String(stage.duration_days) : '',
    tasks: stage.template_tasks.map((task) => ({ key: task.id, title: task.title })),
    open: false,
  })),
})

export const totalDays = (stages: { duration_days: number | string | null }[]) =>
  stages.reduce((sum, stage) => sum + (Number(stage.duration_days) || 0), 0)

const move = <T,>(list: T[], from: number, to: number) => {
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

async function call(url: string, method: 'POST' | 'PUT' | 'DELETE', body?: unknown) {
  try {
    const response = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const data = await response.json().catch(() => ({})) as { error?: string; id?: string }
    return response.ok ? { error: null, id: data.id ?? null } : { error: data.error ?? 'Не вдалося зберегти.', id: null }
  } catch {
    return { error: 'Немає зʼєднання. Спробуйте ще раз.', id: null }
  }
}

/* ---------------- List of templates ---------------- */

export function TemplatesSection({ templates }: { templates: ProjectTemplate[] | null }) {
  const router = useRouter()
  const [editing, setEditing] = useState<ProjectTemplate | 'new' | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')

  if (editing) {
    return <TemplateEditor template={editing === 'new' ? null : editing} templates={templates ?? []} onClose={() => setEditing(null)} />
  }

  async function duplicate(template: ProjectTemplate) {
    setBusy(template.id)
    const result = await call(`/api/admin/templates/${template.id}/duplicate`, 'POST')
    setBusy(null)
    setError(result.error ?? '')
    router.refresh()
  }

  async function remove(template: ProjectTemplate) {
    if (!window.confirm(`Видалити шаблон «${template.title}»? Проєкти, створені за ним, залишаться без змін.`)) return
    setBusy(template.id)
    const result = await call(`/api/admin/templates/${template.id}`, 'DELETE')
    setBusy(null)
    setError(result.error ?? '')
    router.refresh()
  }

  return (
    <>
      <div className="cabinet-section-title">
        <div><span>04 / TEMPLATES</span><h2>Шаблони проєктів</h2></div>
        <button type="button" className="pe-btn pe-btn-solid pe-new" onClick={() => setEditing('new')}><Plus /> Новий шаблон</button>
      </div>
      <p className="tpl-intro">Шаблон — це готовий набір етапів і задач. Обираєте його під час створення проєкту, і всі етапи з’являються одразу, з термінами від дати старту.</p>
      {error && <p className="pe-error" role="alert">{error}</p>}
      {templates === null && <p className="admin-muted">Не вдалося завантажити шаблони.</p>}
      {templates?.length === 0 && <p className="admin-muted">Шаблонів ще немає. Створіть перший.</p>}
      <div className="tpl-grid">
        {templates?.map((template) => {
          return (
            <article key={template.id} className={`tpl-card${busy === template.id ? ' is-busy' : ''}`}>
              <TemplateCardBody template={template} />
              <div className="tpl-card-actions">
                <button type="button" className="pe-btn pe-btn-solid" onClick={() => setEditing(template)} disabled={busy !== null}><Pencil /> Відкрити</button>
                <button type="button" className="pe-icon-btn" onClick={() => duplicate(template)} disabled={busy !== null} aria-label={`Дублювати шаблон ${template.title}`} title="Дублювати"><Copy /></button>
                <button type="button" className="pe-icon-btn is-danger" onClick={() => remove(template)} disabled={busy !== null} aria-label={`Видалити шаблон ${template.title}`} title="Видалити"><Trash2 /></button>
              </div>
            </article>
          )
        })}
      </div>
    </>
  )
}

/* ---------------- Template editor ---------------- */

function TemplateEditor({ template, templates, onClose }: { template: ProjectTemplate | null; templates: ProjectTemplate[]; onClose: () => void }) {
  const router = useRouter()
  const [draft, setDraft] = useState<Draft>(() => toDraft(template))
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const update = (patch: Partial<Draft>) => { setDraft((current) => ({ ...current, ...patch })); setDirty(true) }
  const setStages = (stages: DraftStage[]) => update({ stages })
  // Opening or closing a stage is not a change to the template.
  const toggleStage = (index: number, open: boolean) =>
    setDraft((current) => ({ ...current, stages: current.stages.map((stage, i) => i === index ? { ...stage, open } : stage) }))

  function leave() {
    if (dirty && !window.confirm('Є незбережені зміни. Вийти без збереження?')) return
    onClose()
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const emptyStage = draft.stages.findIndex((stage) => !stage.title.trim())
    if (emptyStage >= 0) {
      setError(`Етап ${emptyStage + 1} без назви.`)
      toggleStage(emptyStage, true)
      return
    }
    setBusy(true)
    setError('')
    const payload = {
      title: draft.title,
      tagline: draft.tagline,
      description: draft.description,
      object_type: draft.object_type,
      stages: stagesPayload(draft.stages),
    }
    const result = template
      ? await call(`/api/admin/templates/${template.id}`, 'PUT', payload)
      : await call('/api/admin/templates', 'POST', payload)
    setBusy(false)
    if (result.error) { setError(result.error); return }
    router.refresh()
    onClose()
  }

  const days = totalDays(draft.stages)
  const tasks = draft.stages.reduce((sum, stage) => sum + stage.tasks.length, 0)

  return (
    <form className="tpl-editor" onSubmit={save}>
      <button type="button" className="admin-back" onClick={leave}><ArrowLeft /> Усі шаблони</button>

      <div className="tpl-editor-head cabinet-panel">
        <span className="tpl-editor-kicker"><Layers /> {template ? 'Редагування шаблону' : 'Новий шаблон'}</span>
        <input
          className="tpl-title-input"
          value={draft.title}
          onChange={(event) => update({ title: event.target.value })}
          placeholder="Назва шаблону, напр. «Ремонт кав’ярні»"
          maxLength={160}
          required
          aria-label="Назва шаблону"
          autoFocus={!template}
        />
        <label className="pe-field tpl-tagline-field">
          <span>Підзаголовок для картки</span>
          <input value={draft.tagline} onChange={(event) => update({ tagline: event.target.value })} maxLength={120} placeholder="Напр. «Новобудова · від бетону до ключів»" />
        </label>
        <div className="tpl-head-grid">
          <label className="pe-field">
            <span>Тип об’єкта</span>
            <select value={draft.object_type} onChange={(event) => update({ object_type: event.target.value as ObjectType | '' })}>
              <option value="">Будь-який</option>
              {OBJECT_TYPES.map((type) => <option key={type} value={type}>{objectTypeLabel[type]}</option>)}
            </select>
          </label>
          <label className="pe-field">
            <span>Опис</span>
            <textarea rows={2} maxLength={2000} value={draft.description} onChange={(event) => update({ description: event.target.value })} placeholder="Для якого об’єкта і яких робіт цей шаблон" />
          </label>
        </div>
        <div className="tpl-summary">
          <span><strong>{draft.stages.length}</strong> етапів</span>
          <span><strong>{tasks}</strong> задач</span>
          <span>≈ <strong>{days}</strong> днів</span>
        </div>
      </div>

      <StageListEditor stages={draft.stages} onChange={setStages} onToggle={toggleStage} templates={templates} />

      <div className="tpl-savebar">
        {error && <p className="pe-error" role="alert">{error}</p>}
        <span>{dirty ? 'Є незбережені зміни' : 'Без змін'}</span>
        <button type="button" className="pe-btn pe-btn-ghost" onClick={leave} disabled={busy}>Скасувати</button>
        <button type="submit" className="pe-btn pe-btn-solid" disabled={busy}>{busy ? 'Зберігаю…' : 'Зберегти шаблон'}</button>
      </div>
    </form>
  )
}

/* ---------------- Ordered stage list (template editor and new project) ---------------- */

export function StageListEditor({ stages, onChange, onToggle, templates = [] }: {
  stages: DraftStage[]
  onChange: (stages: DraftStage[]) => void
  onToggle: (index: number, open: boolean) => void
  /** Stage names from these templates are offered too. */
  templates?: ProjectTemplate[]
}) {
  const [justAdded, setJustAdded] = useState<string | null>(null)
  // Typical names plus every name used in the templates, without repeats.
  const names = useMemo(() => {
    const seen = new Set<string>()
    return [...STAGE_NAME_SUGGESTIONS, ...templates.flatMap((t) => t.template_stages.map((stage) => stage.title))]
      .filter((name) => { const key = name.trim().toLowerCase(); if (!key || seen.has(key)) return false; seen.add(key); return true })
  }, [templates])
  const used = new Set(stages.map((stage) => stage.title.trim().toLowerCase()))
  const dragStage = useRef<number | null>(null)
  const [dragging, setDragging] = useState<string | null>(null)
  const setStages = onChange
  const toggleStage = onToggle
  const updateStage = (index: number, patch: Partial<DraftStage>) =>
    onChange(stages.map((stage, i) => i === index ? { ...stage, ...patch } : stage))

  function addStage() {
    const key = newKey()
    setJustAdded(key)
    onChange([...stages, { key, title: '', description: '', duration_days: '', tasks: [], open: true }])
  }

  // Drag and drop of whole stages by their handle.
  function onStageDragStart(event: DragEvent, index: number) {
    dragStage.current = index
    setDragging(stages[index].key)
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', stages[index].key)
  }
  function onStageDragOver(event: DragEvent, index: number) {
    if (dragStage.current === null) return
    event.preventDefault()
    if (dragStage.current === index) return
    onChange(move(stages, dragStage.current, index))
    dragStage.current = index
  }
  function onStageDragEnd() { dragStage.current = null; setDragging(null) }

  return (
    <>
      <p className="tpl-hint"><GripVertical /> Перетягуйте етапи й задачі за ручку, щоб змінити порядок.</p>
      {stages.length > 0 && (() => {
        const count = (id: string) => stages.filter((stage) => stageGroup(stage.title) === id).length
        return (
          <p className="tpl-stage-legend">
            <span className="is-design"><i /> Дизайнерські: {count('design')}</span>
            <span className="is-build"><i /> Будівельні: {count('build')}</span>
            {count('other') > 0 && <span className="is-other"><i /> Інші: {count('other')}</span>}
          </p>
        )
      })()}

      <ol className="tpl-stages">
        {stages.map((stage, index) => (
          <li
            key={stage.key}
            className={`tpl-stage${dragging === stage.key ? ' is-dragging' : ''}${stage.open ? ' is-open' : ''}`}
            onDragOver={(event) => onStageDragOver(event, index)}
            onDrop={(event) => event.preventDefault()}
          >
            <div className="tpl-stage-row">
              <span
                className="tpl-handle"
                draggable
                onDragStart={(event) => onStageDragStart(event, index)}
                onDragEnd={onStageDragEnd}
                aria-hidden="true"
                title="Перетягніть, щоб змінити порядок"
              ><GripVertical /></span>
              <span className={`tpl-stage-num is-${stageGroup(stage.title)}`} title={stageGroup(stage.title) === 'design' ? 'Дизайнерський етап' : stageGroup(stage.title) === 'build' ? 'Будівельний етап' : undefined}>{index + 1}</span>
              <StageNameInput
                value={stage.title}
                onChange={(title) => updateStage(index, { title })}
                names={names}
                used={used}
                label={`Назва етапу ${index + 1}`}
                autoFocus={stage.key === justAdded}
              />
              <label className="tpl-days">
                <input
                  inputMode="numeric"
                  value={stage.duration_days}
                  onChange={(event) => updateStage(index, { duration_days: event.target.value.replace(/\D/g, '').slice(0, 4) })}
                  placeholder="—"
                  aria-label={`Тривалість етапу ${index + 1} у днях`}
                />
                <span>дн.</span>
              </label>
              <button type="button" className="tpl-stage-toggle" onClick={() => toggleStage(index, !stage.open)} aria-expanded={stage.open}>
                {stage.tasks.length} задач <ChevronDown />
              </button>
              <span className="tpl-stage-tools">
                <button type="button" className="pe-icon-btn" onClick={() => setStages(move(stages, index, index - 1))} disabled={index === 0} aria-label="Вище"><ArrowUp /></button>
                <button type="button" className="pe-icon-btn" onClick={() => setStages(move(stages, index, index + 1))} disabled={index === stages.length - 1} aria-label="Нижче"><ArrowDown /></button>
                <button
                  type="button"
                  className="pe-icon-btn is-danger"
                  onClick={() => { if (!stage.title && !stage.tasks.length || window.confirm(`Видалити етап «${stage.title || index + 1}»?`)) setStages(stages.filter((_, i) => i !== index)) }}
                  aria-label={`Видалити етап ${index + 1}`}
                ><Trash2 /></button>
              </span>
            </div>

            {stage.open && (
              <div className="tpl-stage-body">
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={stage.description}
                  onChange={(event) => updateStage(index, { description: event.target.value })}
                  placeholder="Опис етапу: що отримає клієнт"
                  aria-label={`Опис етапу ${index + 1}`}
                />
                <TaskList tasks={stage.tasks} onChange={(tasks) => updateStage(index, { tasks })} />
              </div>
            )}
          </li>
        ))}
      </ol>

      <button type="button" className="pe-add-stage" onClick={addStage}><Plus /> Додати етап</button>
    </>
  )
}

/* ---------------- Tasks of a template stage ---------------- */

function TaskList({ tasks, onChange }: { tasks: DraftTask[]; onChange: (tasks: DraftTask[]) => void }) {
  const [title, setTitle] = useState('')
  const dragTask = useRef<number | null>(null)
  const [dragging, setDragging] = useState<string | null>(null)

  function add() {
    if (!title.trim()) return
    onChange([...tasks, { key: newKey(), title: title.trim() }])
    setTitle('')
  }

  return (
    <div className="tpl-tasks">
      <ul>
        {tasks.map((task, index) => (
          <li
            key={task.key}
            className={dragging === task.key ? 'is-dragging' : ''}
            onDragOver={(event) => {
              if (dragTask.current === null) return
              event.preventDefault()
              event.stopPropagation()
              if (dragTask.current !== index) { onChange(move(tasks, dragTask.current, index)); dragTask.current = index }
            }}
            onDrop={(event) => event.preventDefault()}
          >
            <span
              className="tpl-handle"
              draggable
              onDragStart={(event) => { event.stopPropagation(); dragTask.current = index; setDragging(task.key); event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', task.key) }}
              onDragEnd={() => { dragTask.current = null; setDragging(null) }}
              aria-hidden="true"
            ><GripVertical /></span>
            <input
              value={task.title}
              onChange={(event) => onChange(tasks.map((t, i) => i === index ? { ...t, title: event.target.value } : t))}
              maxLength={200}
              aria-label={`Задача ${index + 1}`}
            />
            <button type="button" className="pe-icon-btn" onClick={() => onChange(move(tasks, index, index - 1))} disabled={index === 0} aria-label="Вище"><ArrowUp /></button>
            <button type="button" className="pe-icon-btn is-danger" onClick={() => onChange(tasks.filter((_, i) => i !== index))} aria-label={`Видалити задачу ${index + 1}`}><Trash2 /></button>
          </li>
        ))}
      </ul>
      <div className="tpl-task-add">
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); add() } }}
          maxLength={200}
          placeholder="Нова задача і Enter"
          aria-label="Нова задача"
        />
        <button type="button" className="pe-btn pe-btn-ghost" onClick={add} disabled={!title.trim()}><Plus /> Задача</button>
      </div>
    </div>
  )
}
