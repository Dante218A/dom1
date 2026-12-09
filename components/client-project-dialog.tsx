'use client'

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Layers, PenLine, X } from 'lucide-react'
import type { Project } from '@/lib/client-projects'
import type { ProjectTemplate } from '@/lib/admin-templates'
import { OBJECT_TYPES, objectTypeLabel, type ObjectType } from '@/lib/project-template'
import { StageListEditor, stagesPayload, templateStages, type DraftStage } from '@/app/admin/template-editor'

let seed = 0
const key = () => `c${Date.now().toString(36)}${(seed++).toString(36)}`

const projectStages = (project: Project): DraftStage[] => project.project_stages.map((stage) => ({
  key: key(),
  title: stage.title,
  description: stage.description ?? '',
  duration_days: '',
  tasks: stage.project_tasks.map((task) => ({ key: key(), title: task.title })),
  open: false,
}))

// A client starts a project (or edits it while the studio has not confirmed it):
// details, address, a studio template or their own stages, and wishes.
export function ClientProjectDialog({ project, templates, onClose, onSaved }: {
  project?: Project
  templates: ProjectTemplate[]
  onClose: () => void
  onSaved: (id: string) => void
}) {
  const router = useRouter()
  const editing = Boolean(project)
  const [objectType, setObjectType] = useState<ObjectType | ''>(project?.object_type ?? '')
  const [templateId, setTemplateId] = useState<string>('')
  const [stages, setStages] = useState<DraftStage[]>(() => project ? projectStages(project) : [])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const first = useRef<HTMLInputElement>(null)

  useEffect(() => { first.current?.focus() }, [])
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape' && !busy) onClose() }
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = overflow }
  }, [busy, onClose])

  // Templates that suit the chosen object type come first.
  const sorted = useMemo(() => [...templates].sort((a, b) =>
    Number(b.object_type === objectType) - Number(a.object_type === objectType)), [templates, objectType])

  function pickTemplate(id: string) {
    if (stages.length > 0 && !window.confirm('Замінити етапи етапами з цього шаблону?')) return
    setTemplateId(id)
    setStages(id ? templateStages(templates.find((t) => t.id === id)) : [])
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const value = (name: string) => String(form.get(name) ?? '')
    const payload = {
      title: value('title'),
      object_type: objectType,
      project_type: value('project_type'),
      area: value('area'),
      city: value('city'),
      district: value('district'),
      complex_name: value('complex_name'),
      street: value('street'),
      unit: value('unit'),
      wishes: value('wishes'),
      template_id: templateId,
      stages: stagesPayload(stages.filter((stage) => stage.title.trim())),
    }
    setBusy(true)
    setError('')
    try {
      const response = await fetch(editing ? `/api/projects/${project!.id}` : '/api/projects', {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await response.json().catch(() => ({})) as { id?: string; error?: string }
      if (!response.ok) { setError(data.error ?? 'Не вдалося зберегти.'); return }
      router.refresh()
      onSaved(editing ? project!.id : String(data.id))
    } catch {
      setError('Немає зʼєднання. Спробуйте ще раз.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="pe-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose() }}>
      <div className="pe-dialog cp-dialog" role="dialog" aria-modal="true" aria-labelledby="cp-title">
        <header className="pe-dialog-head">
          <div>
            <span>{editing ? 'Ваш запит' : 'Новий запит до студії'}</span>
            <h2 id="cp-title">{editing ? project!.title : <>Мій <em>проєкт</em></>}</h2>
          </div>
          <button type="button" className="pe-icon-btn" onClick={onClose} aria-label="Закрити" disabled={busy}><X /></button>
        </header>

        <form className="pe-form" onSubmit={submit}>
          <p className="cp-note pe-span-2">Опишіть об’єкт, складіть етапи й напишіть побажання. Студія перегляне запит і підтвердить проєкт — після цього відкриються фото, документи, коментарі та платежі. Поки проєкт не підтверджено, його можна змінювати.</p>

          <label className="pe-field pe-span-2">
            <span>Назва проєкту *</span>
            <input ref={first} name="title" required minLength={2} maxLength={160} defaultValue={project?.title ?? ''} placeholder="Квартира в ЖК «Кадор»" />
          </label>
          <label className="pe-field">
            <span>Тип об’єкта</span>
            <select value={objectType} onChange={(event) => setObjectType(event.target.value as ObjectType | '')}>
              <option value="">— оберіть —</option>
              {OBJECT_TYPES.map((type) => <option key={type} value={type}>{objectTypeLabel[type]}</option>)}
            </select>
          </label>
          <label className="pe-field">
            <span>Площа, м²</span>
            <input name="area" inputMode="decimal" maxLength={12} defaultValue={project?.area ?? ''} placeholder="64" />
          </label>
          {objectType === 'other' && (
            <label className="pe-field pe-span-2">
              <span>Що це за об’єкт</span>
              <input name="project_type" maxLength={120} defaultValue={project?.project_type ?? ''} placeholder="Кав’ярня, салон краси…" />
            </label>
          )}

          <fieldset className="pe-location pe-span-2">
            <legend>Розташування</legend>
            <label className="pe-field"><span>Місто</span><input name="city" maxLength={120} defaultValue={project?.city ?? ''} placeholder="Одеса" /></label>
            <label className="pe-field"><span>Район</span><input name="district" maxLength={120} defaultValue={project?.district ?? ''} placeholder="Аркадія" /></label>
            <label className="pe-field pe-span-2"><span>ЖК, котеджне містечко або кооператив</span><input name="complex_name" maxLength={160} defaultValue={project?.complex_name ?? ''} placeholder="ЖК «Кадор»" /></label>
            <label className="pe-field"><span>Вулиця, будинок</span><input name="street" maxLength={200} defaultValue={project?.street ?? ''} placeholder="вул. Генуезька, 3" /></label>
            <label className="pe-field"><span>Квартира / ділянка</span><input name="unit" maxLength={60} defaultValue={project?.unit ?? ''} placeholder="кв. 45" /></label>
          </fieldset>

          <div className="pe-span-2 cp-stages">
            <span className="cp-label">Етапи робіт</span>
            {templates.length > 0 && (
              <div className="cp-templates" role="radiogroup" aria-label="Почати з шаблону студії">
                {sorted.map((template) => (
                  <button key={template.id} type="button" role="radio" aria-checked={templateId === template.id} className={templateId === template.id ? 'is-active' : ''} onClick={() => pickTemplate(template.id)}>
                    <Layers />
                    <span><strong>{template.title}</strong><small>{template.tagline || `${template.template_stages.length} етапів`}</small></span>
                    {templateId === template.id && <Check className="cp-check" />}
                  </button>
                ))}
                <button type="button" role="radio" aria-checked={templateId === '' && stages.length === 0} className={templateId === '' && stages.length === 0 ? 'is-active' : ''} onClick={() => pickTemplate('')}>
                  <PenLine />
                  <span><strong>Складу етапи сам</strong><small>або залишу студії</small></span>
                </button>
              </div>
            )}
            <small className="cp-hint">Оберіть шаблон студії й змініть під себе: додайте, видаліть чи перейменуйте етапи. Можна залишити порожнім — студія запропонує свій план.</small>
            <StageListEditor stages={stages} onChange={setStages} onToggle={(index, open) => setStages(stages.map((stage, i) => i === index ? { ...stage, open } : stage))} templates={templates} />
          </div>

          <label className="pe-field pe-span-2">
            <span>Ваші побажання</span>
            <textarea name="wishes" rows={5} maxLength={4000} defaultValue={project?.wishes ?? ''} placeholder="Стиль, кольори, що важливо зберегти, бюджет, терміни, хто житиме, домашні тварини…" />
          </label>

          {error && <p className="pe-error pe-span-2" role="alert">{error}</p>}
          <footer className="pe-actions pe-span-2">
            <span />
            <span className="pe-actions-main">
              <button type="button" className="pe-btn pe-btn-ghost" onClick={onClose} disabled={busy}>Скасувати</button>
              <button type="submit" className="pe-btn pe-btn-solid" disabled={busy}>{busy ? 'Надсилаю…' : editing ? 'Зберегти зміни' : 'Надіслати студії'}</button>
            </span>
          </footer>
        </form>
      </div>
    </div>
  )
}
