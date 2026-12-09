'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, Check, CircleDot, Construction, Lock, Play, RotateCcw, Undo2 } from 'lucide-react'
import type { Project } from '@/lib/client-projects'
import { stepState, type ConstructionStep, type StepState } from '@/lib/construction-shared'

const today = () => {
  // Kyiv calendar day as YYYY-MM-DD, independent of the browser's locale data.
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Kyiv', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date())
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}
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

// Tab «Хід будівництва» inside a project (studio side): every building step
// with its start and finish dates. A step opens only after the previous one is finished.
export function ProjectConstruction({ project, steps }: { project: Project; steps: ConstructionStep[] }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function startTracking() {
    setBusy(true)
    setError('')
    const problem = await send(`/api/admin/projects/${project.id}/construction`, 'POST')
    setBusy(false)
    if (problem) { setError(problem); return }
    router.refresh()
  }

  if (steps.length === 0) {
    return (
      <section className="cs-empty cs-start">
        <Construction />
        <p>Облік будівництва для цього об’єкта ще не ввімкнено. Після запуску з’являться 16 етапів — від демонтажу до навішування штор. Ви, дизайнер і прораб відмічатимете початок і завершення кожного, а клієнт бачитиме хід робіт у своєму кабінеті.</p>
        {error && <p className="pe-error" role="alert">{error}</p>}
        <button type="button" className="pe-btn pe-btn-solid" disabled={busy} onClick={startTracking}><Construction /> {busy ? 'Запускаю…' : 'Почати облік будівництва'}</button>
      </section>
    )
  }
  return <ConstructionBoard project={project} steps={steps} />
}

type Action = 'start' | 'finish' | 'undo_start' | 'undo_finish'

// Applies a mark to the local copy right away, so the board answers instantly.
function applyMark(list: ConstructionStep[], id: string, action: Action, day?: string): ConstructionStep[] {
  return list.map((step) => {
    if (step.id !== id) return step
    if (action === 'start') return { ...step, start_date: day ?? today(), starter: null }
    if (action === 'finish') return { ...step, end_date: day ?? today(), finisher: null }
    if (action === 'undo_start') return { ...step, start_date: null, starter: null }
    return { ...step, end_date: null, finisher: null }
  })
}

function ConstructionBoard({ project, steps: saved }: { project: Project; steps: ConstructionStep[] }) {
  const router = useRouter()
  const [steps, setSteps] = useState(saved)
  const [startDates, setStartDates] = useState<Record<string, string>>({})
  const [endDates, setEndDates] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  // Fresh data from the server (names of who marked) replaces the local copy.
  useEffect(() => { if (!busy) setSteps(saved) }, [saved]) // eslint-disable-line react-hooks/exhaustive-deps
  const info = summary(steps)
  const percent = Math.round((info.done / info.total) * 100)

  async function run(step: ConstructionStep, actions: { action: Action; date?: string }[]) {
    const before = steps
    let next = steps
    for (const { action, date } of actions) next = applyMark(next, step.id, action, date)
    setSteps(next)
    setBusy(step.id)
    setErrors((e) => ({ ...e, [step.id]: '' }))
    for (const { action, date } of actions) {
      const problem = await send(`/api/admin/construction/${step.id}`, 'PATCH', date ? { action, date } : { action })
      if (problem) {
        setErrors((e) => ({ ...e, [step.id]: problem }))
        setSteps(before)
        setBusy(null)
        router.refresh()
        return
      }
    }
    setBusy(null)
    router.refresh()
  }

  return (
    <section className="cs-board" aria-label={`Будівництво: ${project.title}`}>
      <header className="cs-board-head">
        <div>
          <span className="cs-kicker">BUILD / CONSTRUCTION</span>
          <h3>Хід будівництва</h3>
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
          const previous = steps[index - 1]
          const canReopen = state === 'done' && !(next && next.start_date)
          const isBusy = busy === step.id
          const startValue = startDates[step.id] ?? step.start_date ?? today()
          const endValue = endDates[step.id] ?? today()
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
                    <>Після завершення етапу «{previous?.title}»</>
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

              {(state === 'ready' || state === 'active') && (
                <div className="cs-marks">
                  <div className={`cs-mark${step.start_date ? ' is-set' : ''}`}>
                    <span className="cs-mark-label">Початок</span>
                    {step.start_date ? (
                      <>
                        <span className="cs-mark-value"><Check /> {shortDay(step.start_date)}</span>
                        <button type="button" className="cs-undo" disabled={isBusy} onClick={() => run(step, [{ action: 'undo_start' }])}><Undo2 /> Скасувати</button>
                      </>
                    ) : (
                      <>
                        <input type="date" className="cs-date" value={startValue} max={today()} min={previous?.end_date ?? undefined}
                          onChange={(event) => setStartDates((d) => ({ ...d, [step.id]: event.target.value }))} aria-label={`Дата початку: ${step.title}`} />
                        <button type="button" className="pe-btn pe-btn-solid cs-go-btn" disabled={isBusy} onClick={() => run(step, [{ action: 'start', date: startValue }])}><Play /> Почати</button>
                      </>
                    )}
                  </div>
                  <div className="cs-mark">
                    <span className="cs-mark-label">Завершення</span>
                    <input type="date" className="cs-date" value={endValue} max={today()} min={step.start_date ?? startValue}
                      onChange={(event) => setEndDates((d) => ({ ...d, [step.id]: event.target.value }))} aria-label={`Дата завершення: ${step.title}`} />
                    <button
                      type="button"
                      className="pe-btn pe-btn-solid cs-finish-btn"
                      disabled={isBusy}
                      title={step.start_date ? undefined : 'Етап буде відмічено як почато і завершено'}
                      onClick={() => run(step, step.start_date ? [{ action: 'finish', date: endValue }] : [{ action: 'start', date: startValue }, { action: 'finish', date: endValue }])}
                    ><Check /> Завершити</button>
                  </div>
                </div>
              )}
              {state === 'done' && (
                <div className="cs-marks is-done">
                  {canReopen
                    ? <button type="button" className="cs-undo" disabled={isBusy} onClick={() => run(step, [{ action: 'undo_finish' }])}><RotateCcw /> Скасувати завершення</button>
                    : next && <small className="cs-locked-note">Щоб змінити, спершу скасуйте початок етапу «{next.title}»</small>}
                </div>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
