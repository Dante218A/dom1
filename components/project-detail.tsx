'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowDownToLine, CalendarDays, Check, CheckCircle2, CreditCard, FileText, Image as ImageIcon, Send } from 'lucide-react'
import type { Project } from '@/lib/client-projects'
import {
  formatDate, formatDateTime, formatDay, formatMoney, formatShort, formatSize, initials,
  paymentStatusLabel, projectStatusLabel, projectSummary, stageStatusLabel,
} from '@/lib/project-format'

export type ProjectTab = 'overview' | 'stages' | 'files' | 'messages' | 'payments'

const stageMark = (status: string) => (status === 'completed' ? 'is-done' : status === 'in_progress' || status === 'review' ? 'is-current' : '')

function SectionTitle({ number, kicker, title, status }: { number: string; kicker: string; title: string; status?: string }) {
  return (
    <div className="cabinet-section-title">
      <div><span>{number} / {kicker}</span><h2>{title}</h2></div>
      {status && <span className="cabinet-status"><i /> {status}</span>}
    </div>
  )
}

function FileIcon({ type }: { type: string | null }) {
  return type?.startsWith('image/') ? <ImageIcon /> : <FileText />
}

export function ProjectDetail({ project, tab, onTab, currentUserId }: {
  project: Project
  tab: ProjectTab
  onTab: (tab: ProjectTab) => void
  currentUserId: string
}) {
  const summary = projectSummary(project)
  const stages = project.project_stages

  if (tab === 'overview') {
    return (
      <>
        <SectionTitle number="01" kicker="DASHBOARD" title="Огляд проєкту" status={projectStatusLabel[project.status]} />
        <div className="cabinet-stat-grid">
          <article><span>ПРОГРЕС ПРОЄКТУ</span><strong>{project.progress}%</strong><small>{summary.current?.title ?? 'Етапи ще не додані'}</small></article>
          <article><span>ПОТОЧНИЙ ЕТАП</span><strong className="cabinet-stat-word">{String(summary.currentNumber).padStart(2, '0')} / {String(stages.length).padStart(2, '0')}</strong><small>{summary.current?.title ?? '—'}</small></article>
          <article><span>НАСТУПНИЙ ТЕРМІН</span><strong className="cabinet-stat-word">{summary.next?.due_date ? formatShort(summary.next.due_date) : '—'}</strong><small>{summary.next?.title ?? 'Терміни ще не призначені'}</small></article>
        </div>
        <div className="cabinet-overview-grid">
          <section className="cabinet-panel">
            <div className="cabinet-panel-heading"><h3>Етапи проєкту</h3><button onClick={() => onTab('stages')}>Усі етапи ›</button></div>
            <div className="cabinet-mini-stages">
              {stages.length === 0 && <p className="cabinet-muted">Студія ще не додала етапи.</p>}
              {stages.slice(0, 4).map((stage, i) => (
                <div className="cabinet-mini-stage" key={`${stage.position}-${stage.title}`}>
                  <span className={stageMark(stage.status)}>{stage.status === 'completed' ? <Check /> : i + 1}</span>
                  <div><strong>{stage.title}</strong><small>{stage.status === 'completed' && stage.due_date ? formatDay(stage.due_date) : stageStatusLabel[stage.status]}</small></div>
                </div>
              ))}
            </div>
          </section>
          <section className="cabinet-panel">
            <div className="cabinet-panel-heading"><h3>Останні файли</h3><button onClick={() => onTab('files')}>Усі файли ›</button></div>
            <div className="cabinet-file-list">
              {project.project_files.length === 0 && <p className="cabinet-muted">Файлів поки немає.</p>}
              {project.project_files.slice(0, 3).map((file) => (
                <div key={file.id}><FileIcon type={file.file_type} /><span><strong>{file.file_name}</strong><small>{[formatSize(file.file_size), formatDay(file.created_at)].filter(Boolean).join(' · ')}</small></span></div>
              ))}
            </div>
          </section>
        </div>
        {summary.next?.due_date && (
          <section className="cabinet-panel cabinet-next-step">
            <CalendarDays />
            <div><span>НАСТУПНА ПОДІЯ</span><h3>{summary.next.title}</h3><p>{summary.next.description || `Заплановано на ${formatDate(summary.next.due_date)}.`}</p></div>
            <strong>{new Date(summary.next.due_date).getDate().toString().padStart(2, '0')}<small>{new Intl.DateTimeFormat('uk-UA', { month: 'short' }).format(new Date(summary.next.due_date)).replace('.', '').toUpperCase()}</small></strong>
          </section>
        )}
      </>
    )
  }

  if (tab === 'stages') {
    return (
      <>
        <SectionTitle number="02" kicker="PROCESS" title="Етапи проєкту" />
        <section className="cabinet-panel cabinet-stage-list">
          {stages.length === 0 && <p className="cabinet-muted">Студія ще не додала етапи.</p>}
          {stages.map((stage, i) => {
            const marker = stage.status === 'completed' ? 'done' : stage.status === 'upcoming' ? 'upcoming' : 'current'
            return (
              <article key={`${stage.position}-${stage.title}`}>
                <span className={`cabinet-stage-marker ${marker}`}>{stage.status === 'completed' ? <Check /> : i + 1}</span>
                <div>
                  <div className="cabinet-stage-heading"><h3>{stage.title}</h3><small>{stage.due_date ? formatDate(stage.due_date) : stageStatusLabel[stage.status]}</small></div>
                  {stage.description && <p>{stage.description}</p>}
                  {marker === 'current' && <span className="cabinet-stage-current">{stage.status === 'review' ? 'На погодженні' : 'Поточний етап'}</span>}
                </div>
              </article>
            )
          })}
        </section>
      </>
    )
  }

  if (tab === 'files') {
    return (
      <>
        <SectionTitle number="03" kicker="PROJECT LIBRARY" title="Документи й візуалізації" />
        <section className="cabinet-panel cabinet-documents">
          <p className="cabinet-muted">Файли, якими студія поділилася в цьому проєкті.</p>
          {project.project_files.length === 0 && <p className="cabinet-muted">Файлів поки немає.</p>}
          {project.project_files.map((file) => (
            <article key={file.id}>
              <span className="cabinet-file-icon"><FileIcon type={file.file_type} /></span>
              <div><strong>{file.file_name}</strong><small>{[formatSize(file.file_size), formatDay(file.created_at)].filter(Boolean).join(' · ')}</small></div>
              <button disabled aria-label="Завантаження буде доступне згодом"><ArrowDownToLine /></button>
            </article>
          ))}
        </section>
      </>
    )
  }

  if (tab === 'messages') {
    return (
      <>
        <SectionTitle number="04" kicker="DISCUSSION" title="Коментарі" />
        <section className="cabinet-panel cabinet-chat">
          {project.project_comments.length === 0 && <p className="cabinet-muted">Коментарів поки немає. Напишіть перше повідомлення студії.</p>}
          {project.project_comments.map((comment) => {
            const mine = comment.author_id === currentUserId
            const fromStudio = !mine && (comment.client_profiles == null || comment.client_profiles.role !== 'client')
            const name = mine ? 'Ви' : fromStudio ? 'Команда студії' : comment.client_profiles?.full_name || 'Клієнт'
            return (
              <div className={`cabinet-chat-message${fromStudio ? '' : ' is-client'}`} key={comment.id}>
                <span className="cabinet-chat-avatar">{fromStudio ? 'HW' : initials(comment.client_profiles?.full_name || name)}</span>
                <div><div><strong>{name}</strong><small>{formatDateTime(comment.created_at)}</small></div><p>{comment.body}</p></div>
              </div>
            )
          })}
          <CommentBox projectId={project.id} />
        </section>
      </>
    )
  }

  return (
    <>
      <SectionTitle number="05" kicker="FINANCE" title="Платежі" />
      <div className="cabinet-finance-summary">
        <article><span>ЗАГАЛЬНА ВАРТІСТЬ</span><strong>{formatMoney(summary.total, project.currency)}</strong></article>
        <article><span>СПЛАЧЕНО</span><strong>{formatMoney(summary.paid, project.currency)}</strong></article>
        <article><span>ЗАЛИШОК</span><strong>{formatMoney(summary.remaining, project.currency)}</strong></article>
      </div>
      <section className="cabinet-panel cabinet-payment-list">
        <div className="cabinet-panel-heading"><h3>Історія платежів</h3><span className="cabinet-paid-label"><CheckCircle2 /> {summary.paidPercent}% сплачено</span></div>
        {project.project_payments.length === 0 && <p className="cabinet-muted">Платежів поки немає.</p>}
        {project.project_payments.map((payment) => (
          <article key={payment.id}>
            <span className="cabinet-payment-icon"><CreditCard /></span>
            <div><strong>{payment.description}</strong><small>{payment.paid_at ? formatDate(payment.paid_at) : 'Дата буде після оплати'}</small></div>
            <strong>{formatMoney(Number(payment.amount), payment.currency)}</strong>
            <span className={payment.status === 'paid' ? 'cabinet-payment-done' : 'cabinet-payment-pending'}>{paymentStatusLabel[payment.status]}</span>
          </article>
        ))}
      </section>
    </>
  )
}

function CommentBox({ projectId }: { projectId: string }) {
  const router = useRouter()
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  async function send(event: FormEvent) {
    event.preventDefault()
    const body = draft.trim()
    if (!body) return
    setSending(true)
    setError('')
    try {
      const response = await fetch('/api/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId, body }),
      })
      if (!response.ok) {
        const result = await response.json().catch(() => ({})) as { error?: string }
        setError(result.error || 'Не вдалося надіслати коментар.')
        return
      }
      setDraft('')
      router.refresh()
    } catch {
      setError('Не вдалося зв’язатися із сервером.')
    } finally {
      setSending(false)
    }
  }

  return (
    <form className="cabinet-chat-compose" onSubmit={send}>
      <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={5000} placeholder="Напишіть коментар…" aria-label="Текст коментаря" />
      <button type="submit" disabled={!draft.trim() || sending}><Send /> {sending ? 'Надсилаємо…' : 'Надіслати'}</button>
      {error && <p className="auth-error" role="alert">{error}</p>}
    </form>
  )
}
