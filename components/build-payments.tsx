'use client'

import { Fragment, useState } from 'react'
import { ChevronDown, FileText, Trash2 } from 'lucide-react'
import type { Project, ProjectPayment } from '@/lib/client-projects'
import { formatMoney } from '@/lib/project-format'

type Step = NonNullable<Project['construction_steps']>[number]
type State = 'done' | 'active' | 'ready' | 'waiting'

const stateLabel: Record<State, string> = { done: 'Завершено', active: 'В роботі', ready: 'Можна починати', waiting: 'Чекає' }

export function stepStateOf(steps: Step[], index: number): State {
  const step = steps[index]
  if (step.end_date) return 'done'
  if (step.start_date) return 'active'
  const previous = steps[index - 1]
  return !previous || previous.end_date ? 'ready' : 'waiting'
}

export const payDay = (iso: string | null) => iso
  ? new Intl.DateTimeFormat('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Kyiv' }).format(new Date(iso))
  : '—'

// Payments split by construction step: one row per step with its total and
// share; a click on a step lists its payments with receipts.
export function BuildPaymentsTable({ project, payments, onRemove }: {
  project: Project
  payments: ProjectPayment[]
  onRemove?: (payment: ProjectPayment) => void
}) {
  const steps = project.construction_steps ?? []
  const currency = project.currency || 'UAH'
  const [open, setOpen] = useState<string | null>(null)
  const paid = payments.filter((p) => p.status === 'paid')
  const byStep = new Map<string, ProjectPayment[]>()
  for (const payment of paid) {
    if (!payment.construction_step_id) continue
    byStep.set(payment.construction_step_id, [...(byStep.get(payment.construction_step_id) ?? []), payment])
  }
  const sumOf = (list: ProjectPayment[] = []) => list.reduce((sum, p) => sum + Number(p.amount), 0)
  const buildTotal = steps.reduce((sum, step) => sum + sumOf(byStep.get(step.id)), 0)
  const withPayments = steps.filter((step) => byStep.has(step.id)).length
  const biggest = Math.max(0, ...steps.map((step) => sumOf(byStep.get(step.id))))

  if (steps.length === 0) {
    return <p className="pay-empty-note">Облік будівництва ще не почато. Коли етапи з’являться у вкладці «Хід будівництва», тут можна буде рахувати оплату по кожному з них.</p>
  }

  return (
    <div className="bp">
      <div className="pay-tiles">
        <article className="is-paid"><span>Сплачено за будівництво</span><strong>{formatMoney(buildTotal, currency)}</strong></article>
        <article><span>Етапів з оплатами</span><strong>{withPayments} <small>з {steps.length}</small></strong></article>
        <article><span>Платежів по етапах</span><strong>{steps.reduce((n, step) => n + (byStep.get(step.id)?.length ?? 0), 0)}</strong></article>
      </div>

      <div className="pay-table-wrap">
        <table className="pay-table bp-table">
          <thead>
            <tr><th>№</th><th>Етап</th><th>Статус</th><th className="is-num">Платежів</th><th className="is-num">Сума</th><th className="bp-share-head">Частка</th></tr>
          </thead>
          <tbody>
            {steps.map((step, index) => {
              const list = byStep.get(step.id) ?? []
              const sum = sumOf(list)
              const state = stepStateOf(steps, index)
              const share = buildTotal ? Math.round((sum / buildTotal) * 100) : 0
              const isOpen = open === step.id && list.length > 0
              return (
                <Fragment key={step.id}>
                  <tr className={`bp-row${list.length ? ' has-payments' : ''}${isOpen ? ' is-open' : ''}`} onClick={() => list.length && setOpen(isOpen ? null : step.id)}>
                    <td className="pay-no">{step.position}</td>
                    <td className="bp-title">
                      {list.length > 0
                        ? <button type="button" aria-expanded={isOpen}>{step.title} <ChevronDown /></button>
                        : <span>{step.title}</span>}
                    </td>
                    <td><span className={`cs-pill is-${state}`}>{stateLabel[state]}</span></td>
                    <td className="is-num">{list.length || <span className="pay-none">—</span>}</td>
                    <td className="is-num">{sum ? <strong>{formatMoney(sum, currency)}</strong> : <span className="pay-none">—</span>}</td>
                    <td>
                      <div className="bp-share">
                        <span className="bp-bar" aria-hidden="true"><i style={{ width: `${biggest ? (sum / biggest) * 100 : 0}%` }} /></span>
                        <small>{sum ? `${share}%` : ''}</small>
                      </div>
                    </td>
                  </tr>
                  {isOpen && list.map((payment) => (
                    <tr key={payment.id} className="bp-sub">
                      <td />
                      <td className="pay-comment" colSpan={2}><span className="pay-date">{payDay(payment.paid_at ?? payment.created_at)}</span> · {payment.description}</td>
                      <td>
                        {payment.receipt_url
                          ? <a className="pay-receipt" href={payment.receipt_url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}><FileText /> {payment.receipt_name || 'Чек'}</a>
                          : <span className="pay-none">без чека</span>}
                      </td>
                      <td className="is-num">{formatMoney(Number(payment.amount), payment.currency)}</td>
                      <td className="bp-sub-tools">
                        {onRemove && <button type="button" className="pe-icon-btn is-danger" aria-label="Видалити платіж" onClick={(e) => { e.stopPropagation(); onRemove(payment) }}><Trash2 /></button>}
                      </td>
                    </tr>
                  ))}
                </Fragment>
              )
            })}
          </tbody>
          <tfoot>
            <tr><td colSpan={4}>Разом за будівництво</td><td className="is-num"><strong>{formatMoney(buildTotal, currency)}</strong></td><td /></tr>
          </tfoot>
        </table>
      </div>
    </div>
  )
}
