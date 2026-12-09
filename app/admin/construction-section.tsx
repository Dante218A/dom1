'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, Check, CircleDot, Construction, Lock, Play, RotateCcw, Undo2 } from 'lucide-react'
import type { Project } from '@/lib/client-projects'
import { stepState, type ConstructionStep, type StepState } from '@/lib/construction-shared'

const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Kyiv' }).format(new Date())
const shortDay = (value: string) =>
  new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(value))
const days = (from: string, to: string) => Math.round((new Date(to).getTime() - new Date(from).getTime()) / 86_400_000) + 1
const plural = (n: number) => (n % 10 === 1 && n % 100 !== 11 ? 'день' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'дні' : 'днів')

const stateLabel: Record<StepState, string> = {
  done: 'Завершено',
  active: 'В роботі',
  ready: 'Можна починати',
  waiting: 'Чекає',
}

async function send(url: string, method: 'POST' | 'PATCH', body?: unknown) {
  try {
    const response = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const data = await response.json().catch(() => ({})) as { error?: string }
    return response.ok ? null : data.error ?? 'Не вдалося зберегти.'
  } catch {
    return 'Немає зʼєднання. Спробуйте ще раз.'
  }
}

// Short summary of a project's construction: how far it is and what comes next.
function summary(steps: ConstructionStep[]) {
  const done = steps.filter((s) => s.end_date).length
  const activeIndex = steps.findIndex((s) => s.start_date && !s.end_date)
  const readyIndex = steps.findIndex((_, i) => stepState(steps, i) === 'ready')
  return { done, total: steps.length, active: steps[activeIndex] ?? null, ready: steps[readyIndex] ?? null }
}

// Section «Будівництво»: every building step of a project with its start and
// finish dates. A step opens only after the previous one is finished.
export function ConstructionSection({ projects, steps, onOpenProject, initialProjectId }: {
  projects: Project[]
  steps: ConstructionStep[]
  onOpenProject: (id: string) => void
  initialProjectId?: string | null
}) {
  const router = useRouter()
  const byProject = new Map<string, ConstructionStep[]>()
  for (const step of steps) byProject.set(step.project_id, [...(byProject.get(step.project_id) ?? []), step])
  const tracked = projects.filter((p) => byProject.has(p.id))
  const untracked = projects.filter((p) => !byProject.has(p.id) && p.status !== 'completed')
  const [selected, setSelected] = useState<string | null>(initialProjectId && byProject.has(initialProjectId) ? initialProjectId : tracked[0]?.id ?? null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const current = projects.find((p) => p.id === selected) ?? null
  const currentSteps = current ? byProject.get(current.id) ?? [] : []

  async function startTracking(id: string) {
    setBusy(true)
    setError('')
    const problem = await send(`/api/admin/projects/${id}/construction`, 'POST')
    setBusy(false)
    if (problem) { setError(problem); return }
    setSelected(id)
    router.refresh()
  }

  return (
    <>
      <div className="cabinet-section-title">
        <div><span>CONSTRUCTION</span><h2>Будівництво</h2></div>
      </div>
      <p className="tpl-intro">
        Етапи будівництва по кожному об’єкту: відмічайте початок і завершення з датою. Наступний етап відкривається лише після завершення попереднього.
        Про кожен початок і завершення приходить сповіщення адміністратору та прорабу.
      </p>
      {error && <p className="pe-error" role="alert">{error}</p>}

      {projects.length === 0 ? (
        <p className="admin-muted">Поки немає проєктів.</p>
      ) : (
        <div className="cs-layout">
          <div className="cs-projects">
            {tracked.map((project) => {
              const info = summary(byProject.get(project.id) ?? [])
              return (
                <button
                  type="button"
                  key={project.id}
                  className={`cs-project${project.id === selected ? ' is-active' : ''}`}
                  onClick={() => setSelected(project.id)}
                >
                  <strong>{project.title}</strong>
                  <span className="cs-mini-track" aria-hidden="true"><span style={{ width: `${(info.done / info.total) * 100}%` }} /></span>
                  <small>
                    {info.done === info.total ? 'Усе завершено'
                      : info.active ? <>Зараз: {info.active.title}</>
                      : info.ready ? <span className="cs-go">Можна далі: {info.ready.title}</span>
                      : null}
                    <b>{info.done}/{info.total}</b>
                  </small>
                </button>
              )
            })}
            {untracked.length > 0 && (
              <div className="cs-untracked">
                <span>Без обліку будівництва</span>
                {untracked.map((project) => (
                  <div key={project.id}>
                    <span>{project.title}</span>
                    <button type="button" className="pe-btn" disabled={busy} onClick={() => startTracking(project.id)}>
                      <Construction /> Почати облік
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {current && currentSteps.length > 0
            ? <ConstructionBoard key={current.id} project={current} steps={currentSteps} onOpenProject={onOpenProject} />
            : <div className="cs-empty"><Construction /><p>Оберіть об’єкт ліворуч або натисніть «Почати облік», щоб додати етапи будівництва.</p></div>}
        </div>
      )}
    </>
  )
}

function ConstructionBoard({ project, steps, onOpenProject }: {
  project: Project
  steps: ConstructionStep[]
  onOpenProject: (id: string) => void
}) {
  const router = useRouter()
  const [dates, setDates] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const info = summary(steps)
  const percent = Math.round((info.done / info.total) * 100)

  async function mark(step: ConstructionStep, action: 'start' | 'finish' | 'undo_start' | 'undo_finish') {
    if (action === 'undo_finish' && !window.confirm(`Відкрити етап «${step.title}» знову? Дату завершення буде знято.`)) return
    if (action === 'undo_start' && !window.confirm(`Скасувати початок етапу «${step.title}»?`)) return
    setBusy(step.id)
    setErrors((e) => ({ ...e, [step.id]: '' }))
    const problem = await send(`/api/admin/construction/${step.id}`, 'PATCH', {
      action,
      date: action === 'start' || action === 'finish' ? dates[step.id] || today() : undefined,
    })
    setBusy(null)
    if (problem) { setErrors((e) => ({ ...e, [step.id]: problem })); return }
    router.refresh()
  }

  return (
    <section className="cs-board" aria-label={`Будівництво: ${project.title}`}>
      <header className="cs-board-head">
        <div>
          <h3>{project.title}</h3>
          <button type="button" className="cs-link" onClick={() => onOpenProject(project.id)}>Відкрити проєкт <ArrowRight /></button>
        </div>
        <div className="cs-progress">
          <strong>{info.done}<small>/{info.total}</small></strong>
          <span>етапів завершено</span>
        </div>
      </header>
      <div className="cs-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label="Завершено етапів">
        {steps.map((step, index) => <span key={step.id} className={`is-${stepState(steps, index)}`} title={`${step.position}. ${step.title} — ${stateLabel[stepState(steps, index)]}`} />)}
      </div>

      <div className={`cs-status ${info.done === info.total ? 'is-done' : info.active ? 'is-active' : 'is-ready'}`} role="status">
        {info.done === info.total ? (
          <><Check /> <span><strong>Будівництво завершено.</strong> Усі {info.total} етапів закрито.</span></>
        ) : info.active ? (
          <><CircleDot /> <span><strong>Зараз: {info.active.title} — в роботі з {shortDay(info.active.start_date!)}</strong>; переходити до наступного етапу ще не можна, спершу відмітьте завершення цього.</span></>
        ) : info.ready ? (
          <><ArrowRight /> <span><strong>Можна переходити до етапу «{info.ready.title}».</strong> {info.done > 0 ? 'Попередній етап завершено.' : 'Відмітьте початок, коли бригада вийде на об’єкт.'}</span></>
        ) : null}
      </div>

      <ol className="cs-steps">
        {steps.map((step, index) => {
          const state = stepState(steps, index)
          const next = steps[index + 1]
          const canReopen = state === 'done' && !(next && next.start_date)
          return (
            <li key={step.id} className={`cs-step is-${state}`}>
              <span className="cs-num" aria-hidden="true">{state === 'done' ? <Check /> : state === 'waiting' ? <Lock /> : step.position}</span>
              <div className="cs-step-body">
                <div className="cs-step-title">
                  <strong>{step.title}</strong>
                  <span className={`cs-pill is-${state}`}>{stateLabel[state]}</span>
                </div>
                <p className="cs-dates">
                  {step.start_date && step.end_date ? (
                    <>{shortDay(step.start_date)} — {shortDay(step.end_date)} · {days(step.start_date, step.end_date)} {plural(days(step.start_date, step.end_date))}</>
                  ) : step.start_date ? (
                    <>Почато {shortDay(step.start_date)} · {days(step.start_date, today())}-й день</>
                  ) : state === 'waiting' ? (
                    <>Після завершення етапу «{steps[index - 1]?.title}»</>
                  ) : (
                    <>Ще не почато</>
                  )}
                  {(step.starter?.full_name || step.finisher?.full_name) && (
                    <small>
                      {step.starter?.full_name && <> · почав(ла): {step.starter.full_name}</>}
                      {step.finisher?.full_name && <> · завершив(ла): {step.finisher.full_name}</>}
                    </small>
                  )}
                </p>
                {errors[step.id] && <p className="pe-error" role="alert">{errors[step.id]}</p>}
              </div>

              <div className="cs-actions">
                {(state === 'ready' || state === 'active') && (
                  <>
                    <input
                      type="date"
                      className="cs-date"
                      value={dates[step.id] ?? today()}
                      max={today()}
                      min={state === 'active' ? step.start_date ?? undefined : steps[index - 1]?.end_date ?? undefined}
                      onChange={(event) => setDates((d) => ({ ...d, [step.id]: event.target.value }))}
                      aria-label={state === 'ready' ? `Дата початку: ${step.title}` : `Дата завершення: ${step.title}`}
                    />
                    {state === 'ready' ? (
                      <button type="button" className="pe-btn pe-btn-solid cs-go-btn" disabled={busy === step.id} onClick={() => mark(step, 'start')}>
                        <Play /> Почати
                      </button>
                    ) : (
                      <button type="button" className="pe-btn pe-btn-solid cs-finish-btn" disabled={busy === step.id} onClick={() => mark(step, 'finish')}>
                        <Check /> Завершити
                      </button>
                    )}
                    {state === 'active' && (
                      <button type="button" className="pe-icon-btn" title="Скасувати початок" aria-label={`Скасувати початок: ${step.title}`} disabled={busy === step.id} onClick={() => mark(step, 'undo_start')}>
                        <Undo2 />
                      </button>
                    )}
                  </>
                )}
                {canReopen && (
                  <button type="button" className="pe-icon-btn" title="Відкрити знову" aria-label={`Відкрити знову: ${step.title}`} disabled={busy === step.id} onClick={() => mark(step, 'undo_finish')}>
                    <RotateCcw />
                  </button>
                )}
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
