'use client'

import { CalendarDays, Check, CircleDot, HardHat, Lock } from 'lucide-react'
import { stepState, type ConstructionStep, type StepState } from '@/lib/construction-shared'

const DAY = 86_400_000
const today = () => {
  // Kyiv calendar day as YYYY-MM-DD, independent of the browser's locale data.
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Kyiv', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date())
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}
const time = (value: string) => new Date(`${value}T00:00:00Z`).getTime()
const dayMonth = (value: string) =>
  new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`))
const fullDate = (value: string) =>
  new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`))
const span = (from: string, to: string) => Math.round((time(to) - time(from)) / DAY) + 1
const daysWord = (n: number) => (n % 10 === 1 && n % 100 !== 11 ? 'день' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'дні' : 'днів')

const stateLabel: Record<StepState, string> = { done: 'Завершено', active: 'В роботі', ready: 'Наступний', waiting: 'Попереду' }

// Read-only construction report for the client: how far the building work is,
// a timeline of the steps and a table with dates. Nothing here can be changed.
export function ConstructionReport({ steps }: { steps: ConstructionStep[] }) {
  if (steps.length === 0) {
    return (
      <section className="cabinet-panel cr-empty">
        <HardHat />
        <p>Будівельні роботи ще не почалися. Щойно бригада вийде на об’єкт, тут з’явиться хід будівництва по етапах.</p>
      </section>
    )
  }

  const now = today()
  const done = steps.filter((s) => s.end_date).length
  const percent = Math.round((done / steps.length) * 100)
  const active = steps.find((s) => s.start_date && !s.end_date) ?? null
  const next = steps.find((_, i) => stepState(steps, i) === 'ready') ?? null
  const started = steps.filter((s) => s.start_date)
  const firstStart = started[0]?.start_date ?? null
  const lastDay = done === steps.length ? steps[steps.length - 1].end_date! : now
  const onSite = firstStart ? span(firstStart, lastDay) : 0

  // Timeline range: from the first start to today (or the last finish).
  const rangeStart = firstStart ? time(firstStart) : 0
  const rangeEnd = firstStart ? Math.max(time(lastDay), rangeStart + DAY) + DAY : 1
  const position = (value: string) => ((time(value) - rangeStart) / (rangeEnd - rangeStart)) * 100

  return (
    <>
      <div className="cabinet-section-title">
        <div><span>BUILD / REPORT</span><h2>Хід будівництва</h2></div>
        <span className="cabinet-status"><i /> {done === steps.length ? 'Будівництво завершено' : `Етап ${Math.min(done + 1, steps.length)} з ${steps.length}`}</span>
      </div>

      <div className="cr-hero">
        <div className="cr-ring" style={{ ['--p' as string]: percent }} role="img" aria-label={`Готовність ${percent}%`}>
          <span><strong>{percent}%</strong><small>готовність</small></span>
        </div>
        <div className="cr-hero-text">
          <p className="cr-hero-line">
            {done === steps.length
              ? <><Check /> Усі {steps.length} етапів завершено{steps[steps.length - 1].end_date ? ` ${fullDate(steps[steps.length - 1].end_date!)}` : ''}.</>
              : active
                ? <><CircleDot /> Зараз триває <strong>«{active.title}»</strong>, почато {dayMonth(active.start_date!)}</>
                : next
                  ? <><CircleDot /> Наступний етап — <strong>«{next.title}»</strong>{done > 0 ? ', попередній уже завершено.' : '.'}</>
                  : null}
          </p>
          <div className="cr-segments" aria-hidden="true">
            {steps.map((step, index) => <span key={step.id} className={`is-${stepState(steps, index)}`} />)}
          </div>
          <ul className="cr-legend">
            <li className="is-done"><i /> Завершено · {done}</li>
            {active && <li className="is-active"><i /> В роботі · 1</li>}
            <li className="is-waiting"><i /> Попереду · {steps.length - done - (active ? 1 : 0)}</li>
          </ul>
        </div>
      </div>

      <div className="cabinet-stat-grid cr-stats">
        <article><span>ЗАВЕРШЕНО ЕТАПІВ</span><strong>{done}<small> / {steps.length}</small></strong><small>{percent}% робіт</small></article>
        <article><span>ПОТОЧНИЙ ЕТАП</span><strong className="cr-stat-text">{active?.title ?? next?.title ?? '—'}</strong><small>{active ? `з ${dayMonth(active.start_date!)}` : next ? 'ще не почато' : 'усе завершено'}</small></article>
        <article><span>ПОЧАТОК РОБІТ</span><strong className="cr-stat-text">{firstStart ? dayMonth(firstStart) : '—'}</strong><small>{firstStart ? fullDate(firstStart) : 'ще не почато'}</small></article>
        <article><span>ДНІВ НА ОБ’ЄКТІ</span><strong>{onSite}</strong><small>{onSite ? daysWord(onSite) : 'роботи не почалися'}</small></article>
      </div>

      {started.length > 0 && (
        <section className="cabinet-panel cr-timeline">
          <div className="cabinet-panel-head"><h3>Графік робіт</h3><span className="cr-axis-note"><CalendarDays /> {dayMonth(firstStart!)} — {dayMonth(lastDay)}</span></div>
          <ul>
            {started.map((step) => {
              const end = step.end_date ?? now
              const left = position(step.start_date!)
              const width = Math.max(position(end) + (DAY / (rangeEnd - rangeStart)) * 100 - left, 1.5)
              const days = span(step.start_date!, end)
              return (
                <li key={step.id}>
                  <span className="cr-row-label">{step.position}. {step.title}</span>
                  <span className="cr-row-track">
                    <span
                      className={`cr-bar ${step.end_date ? 'is-done' : 'is-active'}`}
                      style={{ left: `${left}%`, width: `${Math.min(width, 100 - left)}%` }}
                      title={`${step.title}: ${dayMonth(step.start_date!)} — ${step.end_date ? dayMonth(step.end_date) : 'триває'} · ${days} ${daysWord(days)}`}
                    />
                  </span>
                  <span className="cr-row-days">{days} {daysWord(days)}</span>
                </li>
              )
            })}
          </ul>
          <div className="cr-axis" aria-hidden="true"><span /><span className="cr-axis-track"><span>{dayMonth(firstStart!)}</span><span>{done === steps.length ? dayMonth(lastDay) : 'сьогодні'}</span></span><span /></div>
        </section>
      )}

      <section className="cabinet-panel cr-table-panel">
        <div className="cabinet-panel-head"><h3>Усі етапи</h3></div>
        <div className="cr-table-wrap">
          <table className="cr-table">
            <thead>
              <tr><th scope="col">№</th><th scope="col">Етап</th><th scope="col">Статус</th><th scope="col">Початок</th><th scope="col">Завершення</th><th scope="col">Тривалість</th></tr>
            </thead>
            <tbody>
              {steps.map((step, index) => {
                const state = stepState(steps, index)
                const days = step.start_date ? span(step.start_date, step.end_date ?? now) : null
                return (
                  <tr key={step.id} className={`is-${state}`}>
                    <td>{step.position}</td>
                    <th scope="row">{step.title}</th>
                    <td><span className={`cr-pill is-${state}`}>{state === 'done' ? <Check /> : state === 'active' ? <CircleDot /> : <Lock />} {stateLabel[state]}</span></td>
                    <td>{step.start_date ? dayMonth(step.start_date) : '—'}</td>
                    <td>{step.end_date ? dayMonth(step.end_date) : step.start_date ? 'триває' : '—'}</td>
                    <td>{days ? `${days} ${daysWord(days)}` : '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}
