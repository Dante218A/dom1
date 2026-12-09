'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { LockKeyhole, ArrowDownToLine, CalendarDays, Check, CheckCircle2, ChevronDown, CreditCard, FileText, HardHat, Image as ImageIcon, Phone, Send } from 'lucide-react'
import type { Project, ProjectFile, ProjectStage } from '@/lib/client-projects'
import { StageMaterials } from '@/components/stage-materials'
import { ConstructionReport } from '@/components/construction-report'
import { photoPhaseLabel } from '@/lib/project-files'
import {
  formatDate, formatDateTime, formatDay, formatMoney, formatShort, formatSize, initials,
  paymentStatusLabel, projectStatusLabel, projectSummary, stageStatusLabel,
} from '@/lib/project-format'

export type ProjectTab = 'overview' | 'stages' | 'construction' | 'files' | 'messages' | 'payments'

const stageMark = (status: string) => (status === 'completed' ? 'is-done' : status === 'upcoming' ? '' : 'is-current')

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

export function ProjectDetail({ project, tab, onTab, currentUserId, isStaff = false }: {
  project: Project
  tab: ProjectTab
  onTab: (tab: ProjectTab) => void
  currentUserId: string
  isStaff?: boolean
}) {
  const stageTitle = (id: string | null) => project.project_stages.find((stage) => stage.id === id)?.title ?? null
  const summary = projectSummary(project)
  const stages = project.project_stages
  // A project the client started opens fully once the studio confirms it.
  const pending = !project.confirmed_at && !isStaff

  if (pending && (tab === 'files' || tab === 'messages' || tab === 'payments')) {
    return (
      <section className="cabinet-panel cp-locked">
        <LockKeyhole />
        <div>
          <h3>Відкриється після підтвердження</h3>
          <p>Студія ще переглядає ваш запит. Щойно проєкт буде підтверджено, тут з’являться документи й візуалізації, коментарі та платежі.</p>
        </div>
      </section>
    )
  }

  if (tab === 'construction') return <ConstructionReport steps={project.construction_steps ?? []} />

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
        {project.wishes && (
          <section className="cabinet-panel cp-wishes">
            <div className="cabinet-panel-heading"><h3>Побажання клієнта</h3></div>
            <p>{project.wishes}</p>
          </section>
        )}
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
          {stages.map((stage, i) => <StageCard key={stage.id} stage={stage} number={i + 1} project={project} currentUserId={currentUserId} isStaff={isStaff} />)}
        </section>
      </>
    )
  }

  if (tab === 'files') {
    return (
      <>
        <SectionTitle number="03" kicker="PROJECT LIBRARY" title="Документи й візуалізації" />
        <section className="cabinet-panel cabinet-documents">
          <p className="cabinet-muted">Усі фото й документи проєкту. Додавати нові можна у вкладці «Етапи» — у потрібному етапі.</p>
          {project.project_files.filter((file) => file.category !== 'video').length === 0 && <p className="cabinet-muted">Файлів поки немає.</p>}
          {project.project_files.filter((file) => file.category !== 'video').map((file) => (
            <article key={file.id}>
              <span className="cabinet-file-icon">{file.category === 'photo' && file.url ? <img src={file.url} alt="" loading="lazy" /> : <FileIcon type={file.file_type} />}</span>
              <div><strong>{file.file_name}</strong><small>{fileMeta(file, stageTitle(file.stage_id))}</small></div>
              {file.download_url
                ? <a href={file.download_url} aria-label={`Завантажити ${file.file_name}`}><ArrowDownToLine /></a>
                : <button disabled aria-label="Файл недоступний"><ArrowDownToLine /></button>}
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
                <div><div><strong>{name}</strong><small>{formatDateTime(comment.created_at)}</small>{stageTitle(comment.stage_id) && <em className="cabinet-chat-stage">{stageTitle(comment.stage_id)}</em>}</div><p>{comment.body}</p></div>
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

function StageCard({ stage, number, project, currentUserId, isStaff }: { stage: ProjectStage; number: number; project: Project; currentUserId: string; isStaff: boolean }) {
  const [open, setOpen] = useState(stage.status !== 'upcoming' && stage.status !== 'completed')
  const marker = stage.status === 'completed' ? 'done' : stage.status === 'upcoming' ? 'upcoming' : 'current'
  const progress = stage.status === 'completed' ? 100 : stage.progress
  const tasks = stage.project_tasks ?? []
  const done = tasks.filter((task) => task.done).length
  return (
    <article className={`cabinet-stage is-${stage.status}`}>
      <span className={`cabinet-stage-marker ${marker}`}>{stage.status === 'completed' ? <Check /> : number}</span>
      <div>
        <div className="cabinet-stage-heading">
          <h3>{stage.title}</h3>
          <span className={`cabinet-stage-chip is-${stage.status}`}>{stageStatusLabel[stage.status]}</span>
        </div>
        {(stage.start_date || stage.due_date) && (
          <p className="cabinet-stage-dates">
            <CalendarDays />
            {stage.start_date && <span>Початок <strong>{formatDay(stage.start_date)}</strong></span>}
            {stage.due_date && <span>{stage.status === 'completed' ? 'Завершено' : 'Планове завершення'} <strong>{formatDate(stage.due_date)}</strong></span>}
          </p>
        )}
        <div className="cabinet-stage-progress" aria-label={`Виконано ${progress}%`}>
          <span><i style={{ width: `${progress}%` }} /></span>
          <strong>{progress}%</strong>
        </div>
        {stage.description && <p>{stage.description}</p>}
        {stage.status === 'needs_changes' && <p className="cabinet-stage-note">Студія вносить правки за вашими коментарями.</p>}
        {stage.status === 'review' && <p className="cabinet-stage-note">Етап чекає вашого погодження. Залиште коментар, якщо потрібні зміни.</p>}
        {stage.responsible && (
          <div className="cabinet-stage-person">
            <HardHat />
            <span>Відповідальний: <strong>{stage.responsible.full_name}</strong>{stage.responsible.role ? ` · ${stage.responsible.role}` : ''}</span>
            {stage.responsible.phone && <a href={`tel:${stage.responsible.phone.replace(/[^\d+]/g, '')}`}><Phone /> {stage.responsible.phone}</a>}
          </div>
        )}
        {tasks.length > 0 && (
          <div className="cabinet-stage-tasks">
            <button type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
              Задачі етапу <strong>{done} з {tasks.length}</strong> <ChevronDown />
            </button>
            {open && (
              <ul>
                {tasks.map((task) => (
                  <li key={task.id} className={task.done ? 'is-done' : ''}>
                    <span className="cabinet-task-mark">{task.done && <Check />}</span>
                    <span>{task.title}</span>
                    {task.assignee && <small>{task.assignee.full_name}</small>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {(project.confirmed_at || isStaff) && <StageMaterials project={project} stage={stage} currentUserId={currentUserId} isStaff={isStaff} />}
      </div>
    </article>
  )
}

function fileMeta(file: ProjectFile, stage: string | null) {
  return [
    file.category === 'photo' && file.photo_phase ? `Фото · ${photoPhaseLabel[file.photo_phase]}` : null,
    stage ? `Етап «${stage}»` : null,
    formatSize(file.file_size),
    formatDay(file.created_at),
  ].filter(Boolean).join(' · ')
}
