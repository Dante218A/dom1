'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { HardHat, Pencil, Phone, Plus, Trash2 } from 'lucide-react'
import type { TeamMember } from '@/lib/admin-templates'

const ROLES = ['Прораб', 'Будівельник', 'Електрик', 'Сантехнік', 'Плиточник', 'Маляр', 'Дизайнер', 'Архітектор', 'Менеджер проєкту']

async function call(url: string, method: 'POST' | 'PATCH' | 'DELETE', body?: unknown) {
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

// The studio team: people who can be put in charge of stages and tasks. No logins.
export function TeamSection({ team }: { team: TeamMember[] | null }) {
  const router = useRouter()
  const [editing, setEditing] = useState<string | 'new' | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function save(event: FormEvent<HTMLFormElement>, member: TeamMember | null) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const payload = { full_name: String(form.get('full_name') ?? ''), role: String(form.get('role') ?? ''), phone: String(form.get('phone') ?? '') }
    setBusy(true)
    const problem = member ? await call(`/api/admin/team/${member.id}`, 'PATCH', payload) : await call('/api/admin/team', 'POST', payload)
    setBusy(false)
    setError(problem ?? '')
    if (!problem) { setEditing(null); router.refresh() }
  }

  async function remove(member: TeamMember) {
    if (!window.confirm(`Видалити «${member.full_name}» з команди? Етапи й задачі залишаться без відповідального.`)) return
    setBusy(true)
    const problem = await call(`/api/admin/team/${member.id}`, 'DELETE')
    setBusy(false)
    setError(problem ?? '')
    router.refresh()
  }

  const form = (member: TeamMember | null) => (
    <form className="team-form" onSubmit={(event) => save(event, member)}>
      <input name="full_name" required maxLength={120} defaultValue={member?.full_name ?? ''} placeholder="Імʼя та прізвище" aria-label="Імʼя" autoFocus />
      <input name="role" maxLength={80} defaultValue={member?.role ?? ''} placeholder="Роль" list="team-roles" aria-label="Роль" />
      <input name="phone" type="tel" maxLength={32} defaultValue={member?.phone ?? ''} placeholder="+380 …" aria-label="Телефон" />
      <span className="pe-actions-main">
        <button type="button" className="pe-btn pe-btn-ghost" onClick={() => setEditing(null)} disabled={busy}>Скасувати</button>
        <button type="submit" className="pe-btn pe-btn-solid" disabled={busy}>{busy ? 'Зберігаю…' : 'Зберегти'}</button>
      </span>
    </form>
  )

  return (
    <>
      <div className="cabinet-section-title">
        <div><span>05 / TEAM</span><h2>Команда</h2></div>
        <button type="button" className="pe-btn pe-btn-solid pe-new" onClick={() => setEditing('new')} disabled={editing === 'new'}><Plus /> Додати людину</button>
      </div>
      <p className="tpl-intro">Прораби, будівельники та інші спеціалісти. Їх можна призначати відповідальними за етапи й виконавцями задач. Клієнт бачить, хто веде його етап. Входити на сайт їм не потрібно.</p>
      <datalist id="team-roles">{ROLES.map((role) => <option key={role} value={role} />)}</datalist>
      {error && <p className="pe-error" role="alert">{error}</p>}
      {team === null && <p className="admin-muted">Не вдалося завантажити команду.</p>}

      <div className="team-list">
        {editing === 'new' && <div className="team-card is-editing">{form(null)}</div>}
        {team?.length === 0 && editing !== 'new' && <p className="admin-muted">У команді ще нікого немає. Додайте прораба та спеціалістів.</p>}
        {team?.map((member) => (
          <div key={member.id} className={`team-card${editing === member.id ? ' is-editing' : ''}`}>
            {editing === member.id ? form(member) : (
              <>
                <span className="team-avatar"><HardHat /></span>
                <span className="team-info">
                  <strong>{member.full_name}</strong>
                  <small>{member.role || 'Роль не вказано'}</small>
                </span>
                {member.phone && <a className="team-phone" href={`tel:${member.phone.replace(/[^\d+]/g, '')}`}><Phone /> {member.phone}</a>}
                <span className="team-tools">
                  <button type="button" className="pe-icon-btn" onClick={() => setEditing(member.id)} aria-label={`Редагувати ${member.full_name}`}><Pencil /></button>
                  <button type="button" className="pe-icon-btn is-danger" onClick={() => remove(member)} disabled={busy} aria-label={`Видалити ${member.full_name}`}><Trash2 /></button>
                </span>
              </>
            )}
          </div>
        ))}
      </div>
    </>
  )
}
