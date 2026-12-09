'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { FileText, Paperclip, Plus, Trash2, X } from 'lucide-react'
import type { Project, ProjectPayment } from '@/lib/client-projects'
import { formatMoney } from '@/lib/project-format'
import { DOCUMENT_ACCEPT, MAX_FILE_BYTES } from '@/lib/project-files'
import { BuildPaymentsTable, stepStateOf } from '@/components/build-payments'

async function api(url: string, method: 'POST' | 'DELETE', body?: unknown) {
  try {
    const response = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const data = await response.json().catch(() => ({})) as Record<string, unknown>
    return response.ok ? { error: null, data } : { error: String(data.error ?? 'Не вдалося зберегти.'), data }
  } catch {
    return { error: 'Немає зʼєднання. Спробуйте ще раз.', data: {} as Record<string, unknown> }
  }
}

const todayKyiv = () => {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Kyiv', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date())
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

const dayLabel = (iso: string | null) => iso
  ? new Intl.DateTimeFormat('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Kyiv' }).format(new Date(iso))
  : '—'

// "12 500,50" / "12500.5" → 12500.5
const parseAmount = (raw: string) => Number(raw.replace(/\s/g, '').replace(',', '.'))

// Receipt goes straight from the browser to storage, like stage documents.
async function uploadReceipt(projectId: string, file: File): Promise<{ error: string | null; path?: string }> {
  if (file.size > MAX_FILE_BYTES) return { error: 'Файл завеликий: до 25 МБ.' }
  const type = file.type || 'application/octet-stream'
  const signed = await api(`/api/projects/${projectId}/uploads`, 'POST', { stageId: null, category: 'document', fileName: file.name, type, size: file.size })
  if (signed.error) return { error: signed.error }
  const form = new FormData()
  form.append('cacheControl', '3600')
  form.append('', file, file.name)
  try {
    const put = await fetch(String(signed.data.uploadUrl), { method: 'PUT', body: form, headers: { 'x-upsert': 'false' } })
    if (!put.ok) return { error: 'Не вдалося завантажити чек. Спробуйте ще раз.' }
  } catch {
    return { error: 'Немає зʼєднання. Спробуйте ще раз.' }
  }
  return { error: null, path: String(signed.data.path) }
}

// Payments of one project: a running total as you type, receipts and comments.
export function ProjectPayments({ project }: { project: Project }) {
  const router = useRouter()
  const currency = project.currency || 'UAH'
  const [payments, setPayments] = useState<ProjectPayment[]>(project.project_payments)
  const [day, setDay] = useState(todayKyiv())
  const [amount, setAmount] = useState('')
  const [comment, setComment] = useState('')
  const [receipt, setReceipt] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const steps = project.construction_steps ?? []
  const [view, setView] = useState<'all' | 'build'>('all')
  // Default step for a construction payment: the one in progress, else the next one.
  const currentStep = steps.find((_, i) => stepStateOf(steps, i) === 'active') ?? steps.find((_, i) => stepStateOf(steps, i) === 'ready') ?? steps[0]
  const [stepId, setStepId] = useState(currentStep?.id ?? '')
  const stepTitle = (id?: string | null) => { const s = steps.find((x) => x.id === id); return s ? `${s.position}. ${s.title}` : null }

  useEffect(() => { setPayments(project.project_payments) }, [project.project_payments])

  // Project payments and construction-step payments are counted separately.
  const projectPayments = payments.filter((p) => !p.construction_step_id)
  const buildPaid = payments.filter((p) => p.construction_step_id && p.status === 'paid').reduce((sum, p) => sum + Number(p.amount), 0)
  const paidList = projectPayments.filter((p) => p.status === 'paid')
  const paid = paidList.reduce((sum, p) => sum + Number(p.amount), 0)
  const typed = parseAmount(amount)
  const typedOk = amount.trim() !== '' && Number.isFinite(typed) && typed > 0
  const total = project.total_amount != null ? Number(project.total_amount) : null
  const remaining = total != null ? Math.max(total - paid, 0) : null
  const percent = total ? Math.min(100, Math.round((paid / total) * 100)) : null

  async function add(event: React.FormEvent) {
    event.preventDefault()
    if (!typedOk) { setError('Вкажіть суму більше нуля.'); return }
    setBusy(true)
    setError('')
    let receiptPath: string | undefined
    if (receipt) {
      const uploaded = await uploadReceipt(project.id, receipt)
      if (uploaded.error) { setError(uploaded.error); setBusy(false); return }
      receiptPath = uploaded.path
    }
    const result = await api(`/api/admin/projects/${project.id}/payments`, 'POST', {
      amount: typed, date: day, comment, currency, receiptPath, receiptName: receipt?.name,
      stepId: view === 'build' && stepId ? stepId : undefined,
    })
    setBusy(false)
    if (result.error) { setError(result.error); return }
    // Show it at once; the server copy (with the receipt link) follows.
    const added: ProjectPayment = {
      id: String(result.data.id), description: comment.trim() || 'Платіж', amount: typed, currency, status: 'paid',
      paid_at: `${day}T12:00:00Z`, created_at: new Date().toISOString(), receipt_name: receipt?.name ?? null,
      construction_step_id: view === 'build' && stepId ? stepId : null,
    }
    setPayments((list) => [...list, added].sort((a, b) => (a.paid_at ?? a.created_at).localeCompare(b.paid_at ?? b.created_at)))
    setAmount('')
    setComment('')
    setReceipt(null)
    if (fileRef.current) fileRef.current.value = ''
    router.refresh()
  }

  async function remove(payment: ProjectPayment) {
    if (!window.confirm(`Видалити платіж ${formatMoney(Number(payment.amount), payment.currency)} від ${dayLabel(payment.paid_at)}?${payment.receipt_name ? ' Чек теж буде видалено.' : ''}`)) return
    const before = payments
    setPayments((list) => list.filter((p) => p.id !== payment.id))
    const result = await api(`/api/admin/payments/${payment.id}`, 'DELETE')
    if (result.error) { setError(result.error); setPayments(before); return }
    router.refresh()
  }

  let running = 0
  return (
    <section className="pay-board" aria-label={`Платежі: ${project.title}`}>
      <header className="pay-head">
        <div>
          <span className="cs-kicker">FINANCE / PAYMENTS</span>
          <h3>Платежі</h3>
        </div>
        {view === 'all' && percent != null && <span className="pay-percent">{percent}% сплачено</span>}
      </header>

      {view === 'all' && <><div className="pay-tiles">
        <article><span>Вартість проєкту</span><strong>{total != null ? formatMoney(total, currency) : '—'}</strong></article>
        <article className="is-paid"><span>Сплачено</span><strong>{formatMoney(paid, currency)}</strong></article>
        <article><span>Залишок</span><strong>{remaining != null ? formatMoney(remaining, currency) : '—'}</strong></article>
      </div>
      {total != null && <div className="pay-bar" aria-hidden="true"><i style={{ width: `${percent}%` }} /></div>}</>}

      <div className="pay-views" role="tablist" aria-label="Розділи платежів">
        <button type="button" role="tab" aria-selected={view === 'all'} className={view === 'all' ? 'is-active' : ''} onClick={() => setView('all')}>Оплата проєкту</button>
        <button type="button" role="tab" aria-selected={view === 'build'} className={view === 'build' ? 'is-active' : ''} onClick={() => setView('build')}>Хід будівництва</button>
      </div>

      {(view === 'all' || steps.length > 0) && <form className={`pay-form${view === 'build' ? ' is-build' : ''}`} onSubmit={add}>
        {view === 'build' && (
          <label className="pay-field pay-field-step">
            <span>Етап будівництва</span>
            <select value={stepId} onChange={(e) => setStepId(e.target.value)} required>
              {steps.map((step) => <option key={step.id} value={step.id}>{step.position}. {step.title}</option>)}
            </select>
          </label>
        )}
        <label className="pay-field pay-field-date">
          <span>Дата</span>
          <input type="date" value={day} max={todayKyiv()} onChange={(e) => setDay(e.target.value)} required />
        </label>
        <label className="pay-field pay-field-amount">
          <span>Сума, {currency === 'UAH' ? 'грн' : currency}</span>
          <input inputMode="decimal" placeholder="0" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.,\s]/g, ''))} aria-label="Сума платежу" />
        </label>
        <label className="pay-field pay-field-comment">
          <span>Коментар</span>
          <input maxLength={500} placeholder={view === 'build' ? 'Напр. матеріали, оплата бригаді' : 'Напр. аванс за дизайн-проєкт'} value={comment} onChange={(e) => setComment(e.target.value)} />
        </label>
        <div className="pay-field pay-field-receipt">
          <span>Чек</span>
          <input ref={fileRef} type="file" accept={DOCUMENT_ACCEPT} hidden onChange={(e) => setReceipt(e.target.files?.[0] ?? null)} />
          {receipt ? (
            <span className="pay-file">
              <FileText /> <em title={receipt.name}>{receipt.name}</em>
              <button type="button" aria-label="Прибрати чек" onClick={() => { setReceipt(null); if (fileRef.current) fileRef.current.value = '' }}><X /></button>
            </span>
          ) : (
            <button type="button" className="pay-attach" onClick={() => fileRef.current?.click()}><Paperclip /> Прикріпити</button>
          )}
        </div>
        <button type="submit" className="pe-btn pe-btn-solid pay-add" disabled={busy}><Plus /> {busy ? 'Зберігаю…' : 'Додати'}</button>
        <p className="pay-preview" aria-live="polite">
          {typedOk && view === 'build'
            ? <>Разом за будівництво буде: <strong>{formatMoney(buildPaid + typed, currency)}</strong></>
            : typedOk
            ? <>Разом буде сплачено: <strong>{formatMoney(paid + typed, currency)}</strong>{total != null && <> · залишок {formatMoney(Math.max(total - paid - typed, 0), currency)}</>}</>
            : view === 'build' ? <>Оберіть етап і введіть суму — вона додасться до цього етапу. Оплата проєкту від цього не змінюється.</> : <>Введіть суму — вона додасться до сплаченого.</>}
        </p>
      </form>}
      {error && <p className="pe-error" role="alert">{error}</p>}

      {view === 'build' ? <BuildPaymentsTable project={project} payments={payments} onRemove={remove} /> : <div className="pay-table-wrap">
        <table className="pay-table">
          <thead>
            <tr><th>№</th><th>Дата</th><th>Коментар</th><th>Чек</th><th className="is-num">Сума</th><th className="is-num">Разом</th><th aria-label="Дії" /></tr>
          </thead>
          <tbody>
            {projectPayments.length === 0 && <tr><td colSpan={7} className="pay-empty">Платежів ще немає. Додайте перший вище.</td></tr>}
            {projectPayments.map((payment, index) => {
              if (payment.status === 'paid') running += Number(payment.amount)
              return (
                <tr key={payment.id} className={payment.status !== 'paid' ? 'is-muted' : undefined}>
                  <td className="pay-no">{index + 1}</td>
                  <td className="pay-date">{dayLabel(payment.paid_at ?? payment.created_at)}</td>
                  <td className="pay-comment">{payment.description}{stepTitle(payment.construction_step_id) && <small className="pay-step"> · {stepTitle(payment.construction_step_id)}</small>}{payment.status === 'pending' && <small> · очікує оплати</small>}{payment.status === 'cancelled' && <small> · скасовано</small>}</td>
                  <td>
                    {payment.receipt_url
                      ? <a className="pay-receipt" href={payment.receipt_url} target="_blank" rel="noreferrer"><FileText /> {payment.receipt_name || 'Чек'}</a>
                      : payment.receipt_name ? <span className="pay-receipt is-wait"><FileText /> {payment.receipt_name}</span> : <span className="pay-none">—</span>}
                  </td>
                  <td className="is-num"><strong>{formatMoney(Number(payment.amount), payment.currency)}</strong></td>
                  <td className="is-num pay-running">{payment.status === 'paid' ? formatMoney(running, currency) : '—'}</td>
                  <td><button type="button" className="pe-icon-btn is-danger" aria-label="Видалити платіж" onClick={() => remove(payment)}><Trash2 /></button></td>
                </tr>
              )
            })}
          </tbody>
          {paidList.length > 0 && (
            <tfoot>
              <tr><td colSpan={4}>Разом сплачено · {paidList.length} {paidList.length === 1 ? 'платіж' : paidList.length < 5 ? 'платежі' : 'платежів'}</td><td className="is-num" colSpan={2}><strong>{formatMoney(paid, currency)}</strong></td><td /></tr>
            </tfoot>
          )}
        </table>
      </div>}
    </section>
  )
}
