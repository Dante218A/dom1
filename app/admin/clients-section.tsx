'use client'

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, CalendarDays, Check, ChevronRight, Copy, KeyRound, LogIn, Mail, MapPin, Pencil, Phone, Plus, Search, Send, ShieldAlert, ShieldCheck, Trash2, UserPlus, UserRound, X } from 'lucide-react'
import type { ClientOption, Project } from '@/lib/client-projects'
import type { LoginStat } from '@/lib/admin-stats'
import { initials } from '@/lib/project-format'

const formatDate = (value: string) =>
  new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Kyiv' }).format(new Date(value))
const formatDateTime = (value: string) =>
  new Intl.DateTimeFormat('uk-UA', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Kyiv' }).format(new Date(value))
const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`

const clientProjects = (projects: Project[], client: ClientOption) =>
  projects.filter((project) => client.kind === 'contact'
    ? project.contact_id === client.id
    : project.project_members.some((m) => m.member_role === 'client' && m.user_id === client.id))

async function send(url: string, method: 'POST' | 'PATCH' | 'DELETE', body?: unknown) {
  try {
    const response = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined })
    const data = await response.json().catch(() => ({})) as Record<string, unknown>
    return response.ok ? { data, error: null } : { data, error: String(data.error ?? 'Не вдалося виконати дію.') }
  } catch {
    return { data: {}, error: 'Немає зʼєднання. Спробуйте ще раз.' }
  }
}

function AccessBadge({ client }: { client: ClientOption }) {
  if (client.kind === 'account' && !client.confirmed_at) return <span className="cl-badge is-new">не підтверджений</span>
  if (client.kind === 'account') return <span className="cl-badge is-on">кабінет</span>
  return <span className="cl-badge">{client.invited_at ? 'запрошено' : 'без кабінету'}</span>
}

// All client accounts. They live apart from projects: deleting a project never
// deletes the client, who simply stays here without that project.
export function ClientsSection({ clients, projects, logins, selectedId, onSelect, onNewProject, renderProjects }: {
  clients: ClientOption[]
  /** All projects, trashed ones included. */
  projects: Project[]
  logins: LoginStat[] | null
  selectedId: string | null
  onSelect: (id: string | null) => void
  onNewProject: (clientId: string) => void
  renderProjects: (projects: Project[]) => ReactNode
}) {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [onlyNew, setOnlyNew] = useState(false)
  const [form, setForm] = useState<'new' | 'edit' | null>(null)
  const client = clients.find((c) => c.id === selectedId) ?? null

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return clients.filter((c) => !onlyNew || (c.kind === 'account' && !c.confirmed_at)).filter((c) => !q || [c.full_name, c.email, c.phone, c.city].some((value) => value?.toLowerCase().includes(q)))
  }, [clients, query, onlyNew])
  const newCount = clients.filter((c) => c.kind === 'account' && !c.confirmed_at).length

  if (client) {
    const own = clientProjects(projects, client)
    const active = own.filter((project) => !project.deleted_at)
    const trashed = own.filter((project) => project.deleted_at)
    const login = client.email ? logins?.find((l) => l.email.toLowerCase() === client.email!.toLowerCase()) : undefined

    async function toggleConfirm(confirm: boolean) {
      if (!client) return
      const result = await send(`/api/admin/clients/${client.id}/confirm`, confirm ? 'POST' : 'DELETE')
      if (result.error) { window.alert(result.error); return }
      router.refresh()
    }

    async function removeContact() {
      if (!client || !window.confirm(`Видалити «${client.full_name}» зі списку клієнтів?\n\nПроєкти залишаться, просто без клієнта.`)) return
      const result = await send(`/api/admin/clients/${client.id}`, 'DELETE')
      if (result.error) { window.alert(result.error); return }
      onSelect(null)
      router.refresh()
    }

    return (
      <>
        <button className="admin-back" onClick={() => onSelect(null)}><ArrowLeft /> Усі клієнти</button>
        {form === 'edit' && <ClientFormDialog client={client} onClose={() => setForm(null)} onSaved={() => setForm(null)} />}
        <section className="cl-profile cabinet-panel">
          <span className="cl-avatar is-large">{initials(client.full_name || client.email || '?')}</span>
          <div className="cl-profile-main">
            <span className="cl-kicker">Клієнт <AccessBadge client={client} /></span>
            <h2>{client.full_name || 'Без імені'}</h2>
            <div className="cl-contacts">
              {client.phone && <a href={telHref(client.phone)}><Phone /> {client.phone}</a>}
              {client.email && <a href={`mailto:${client.email}`}><Mail /> {client.email}</a>}
              {client.city && <span><MapPin /> {client.city}</span>}
            </div>
            {client.about && <blockquote className="cl-about">{client.about}</blockquote>}
          </div>
          {client.kind === 'account' ? (
            <dl className="cl-facts">
              <div><dt><CalendarDays /> Зареєструвався</dt><dd>{formatDate(client.created_at)}</dd></div>
              <div className="cl-confirm">
                {client.confirmed_at
                  ? <><dt><ShieldCheck /> Підтверджено</dt><dd>{formatDate(client.confirmed_at)} <button type="button" className="auth-inline-link" onClick={() => toggleConfirm(false)}>скасувати</button></dd></>
                  : <button type="button" className="pe-btn pe-btn-solid" onClick={() => toggleConfirm(true)}><ShieldCheck /> Підтвердити клієнта</button>}
              </div>
              <div><dt><LogIn /> Входів у кабінет</dt><dd>{login ? login.logins : 0}</dd></div>
              {login && <div><dt><LogIn /> Останній вхід</dt><dd>{formatDateTime(login.last_login)}</dd></div>}
            </dl>
          ) : (
            <div className="cl-facts">
              <div><dt><CalendarDays /> Додано студією</dt><dd>{formatDate(client.created_at)}</dd></div>
              <div className="cl-contact-actions">
                <button type="button" className="pe-btn pe-btn-ghost" onClick={() => setForm('edit')}><Pencil /> Редагувати</button>
                <button type="button" className="pe-btn pe-btn-ghost pe-btn-danger-text" onClick={removeContact}><Trash2 /> Видалити</button>
              </div>
            </div>
          )}
        </section>
        {client.kind === 'contact' && <AccessPanel client={client} />}

        <div className="cl-projects-head">
          <h3>Проєкти клієнта <span>{active.length}</span></h3>
          <button type="button" className="pe-btn pe-btn-solid" onClick={() => onNewProject(client.id)}><Plus /> Новий проєкт для клієнта</button>
        </div>
        {active.length === 0
          ? <p className="admin-muted">У клієнта поки немає активних проєктів.</p>
          : renderProjects(active)}
        {trashed.length > 0 && (
          <p className="cl-trashed"><Trash2 /> У видалених: {trashed.map((project) => `«${project.title}»`).join(', ')}</p>
        )}
      </>
    )
  }

  return (
    <>
      {form === 'new' && <ClientFormDialog onClose={() => setForm(null)} onSaved={(id) => { setForm(null); if (id) onSelect(id) }} />}
      <div className="cabinet-section-title">
        <div><span>CLIENTS</span><h2>Клієнти</h2></div>
        <button type="button" className="pe-btn pe-btn-solid" onClick={() => setForm('new')}><UserPlus /> Додати клієнта</button>
      </div>
      <p className="tpl-intro">Тут і ті, хто зареєструвався сам, і клієнти, яких ви додали вручну — без реєстрації. Такому клієнту можна одразу вести проєкт, а потім дати доступ до кабінету. Клієнт зберігається тут, навіть якщо його проєкт видалено.</p>

      {newCount > 0 && (
        <button type="button" className={`cl-new-filter${onlyNew ? ' is-active' : ''}`} onClick={() => setOnlyNew(!onlyNew)}>
          <ShieldAlert /> {onlyNew ? 'Показати всіх' : `Нові, не підтверджені: ${newCount}`}
        </button>
      )}
      <label className="cl-search">
        <Search />
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Пошук: ім’я, пошта, телефон, місто" aria-label="Пошук клієнтів" />
      </label>

      {clients.length === 0 && <p className="admin-muted">Клієнтів ще немає. Додайте першого кнопкою «Додати клієнта».</p>}
      {clients.length > 0 && rows.length === 0 && <p className="admin-muted">Нікого не знайдено.</p>}

      {rows.length > 0 && (
        <div className="cl-table" role="table" aria-label="Клієнти">
          <div className="cl-row cl-row-head" role="row">
            <span role="columnheader">Клієнт</span>
            <span role="columnheader">Пошта</span>
            <span role="columnheader">Телефон</span>
            <span role="columnheader">Проєкти</span>
            <span role="columnheader" aria-hidden="true" />
          </div>
          {rows.map((c) => {
            const own = clientProjects(projects, c).filter((project) => !project.deleted_at)
            return (
              <button key={c.id} type="button" className="cl-row" role="row" onClick={() => onSelect(c.id)}>
                <span className="cl-name" role="cell">
                  <span className="cl-avatar">{initials(c.full_name || c.email || '?')}</span>
                  <span><strong>{c.full_name || 'Без імені'} <AccessBadge client={c} /></strong><small>{[c.city, `з ${formatDate(c.created_at)}`].filter(Boolean).join(' · ')}</small></span>
                </span>
                <span className="cl-cell" role="cell" data-label="Пошта">{c.email ?? '—'}</span>
                <span className="cl-cell" role="cell" data-label="Телефон">{c.phone ?? '—'}</span>
                <span className="cl-cell" role="cell" data-label="Проєкти">
                  {own.length > 0 ? own.map((project) => project.title).join(', ') : <em>немає</em>}
                </span>
                <span className="cl-go" aria-hidden="true"><ChevronRight /></span>
              </button>
            )
          })}
        </div>
      )}
    </>
  )
}

// Access to the cabinet for a client added by hand: a personal link to send in
// Telegram, Viber or by e-mail. The client opens it, sets a password (or uses
// Google with the same e-mail) and sees their projects right away.
function AccessPanel({ client }: { client: ClientOption }) {
  const router = useRouter()
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  async function create() {
    setBusy(true)
    setError('')
    const result = await send(`/api/admin/clients/${client.id}/access`, 'POST')
    setBusy(false)
    if (result.error) { setError(result.error); return }
    setUrl(String(result.data.url))
    if (!client.invited_at) router.refresh()
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setError('Не вдалося скопіювати — виділіть посилання вручну.')
    }
  }

  const message = `Вітаємо! Ваш проєкт у студії huge world of design уже в особистому кабінеті. Створіть пароль за посиланням: ${url}`

  return (
    <section className="cl-access">
      <span className="cl-access-icon" aria-hidden="true"><KeyRound /></span>
      <div className="cl-access-body">
        <strong>Доступ до кабінету</strong>
        {!url && (
          <p>{client.email
            ? <>Клієнт ще не має кабінету. Створіть особисте посилання й надішліть його клієнту — він придумає пароль і одразу побачить свої проєкти. Можна також увійти через Google з поштою <b>{client.email}</b>.</>
            : <>Щоб дати доступ, спочатку вкажіть email клієнта — за ним він входитиме в кабінет.</>}
          </p>
        )}
        {url && (
          <>
            <p>Надішліть це посилання клієнту. Воно діє, доки клієнт не створить кабінет.</p>
            <div className="cl-access-link">
              <input readOnly value={url} onFocus={(event) => event.currentTarget.select()} aria-label="Посилання для клієнта" />
              <button type="button" className="pe-btn pe-btn-solid" onClick={copy}>{copied ? <><Check /> Скопійовано</> : <><Copy /> Копіювати</>}</button>
            </div>
            <div className="cl-access-share">
              <a className="pe-btn pe-btn-ghost" href={`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent('Ваш особистий кабінет у студії huge world of design')}`} target="_blank" rel="noreferrer"><Send /> Telegram</a>
              <a className="pe-btn pe-btn-ghost" href={`viber://forward?text=${encodeURIComponent(message)}`}><Send /> Viber</a>
              {client.email && <a className="pe-btn pe-btn-ghost" href={`mailto:${client.email}?subject=${encodeURIComponent('Ваш особистий кабінет')}&body=${encodeURIComponent(message)}`}><Mail /> Пошта</a>}
            </div>
          </>
        )}
        {error && <p className="pe-error" role="alert">{error}</p>}
      </div>
      {!url && client.email && (
        <button type="button" className="pe-btn pe-btn-solid" onClick={create} disabled={busy}><KeyRound /> {busy ? 'Створюю…' : client.invited_at ? 'Показати посилання' : 'Дати доступ'}</button>
      )}
    </section>
  )
}

// Add or edit a client by hand (no account needed).
function ClientFormDialog({ client, onClose, onSaved }: { client?: ClientOption; onClose: () => void; onSaved: (id: string | null) => void }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const first = useRef<HTMLInputElement>(null)
  useEffect(() => { first.current?.focus() }, [])
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape' && !busy) onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [busy, onClose])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const payload = Object.fromEntries(['full_name', 'email', 'phone', 'city', 'about'].map((key) => [key, String(data.get(key) ?? '')]))
    setBusy(true)
    setError('')
    const result = client
      ? await send(`/api/admin/clients/${client.id}`, 'PATCH', payload)
      : await send('/api/admin/clients', 'POST', payload)
    setBusy(false)
    if (result.error) { setError(result.error); return }
    if (result.data.linked) window.alert('Цей клієнт уже має кабінет — його проєкти будуть видні йому одразу.')
    router.refresh()
    onSaved(client ? client.id : result.data.linked ? null : String(result.data.id))
  }

  return (
    <div className="pe-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose() }}>
      <div className="pe-dialog cl-dialog" role="dialog" aria-modal="true" aria-labelledby="cl-title">
        <header className="pe-dialog-head">
          <div>
            <span>{client ? 'Редагування' : 'Без реєстрації'}</span>
            <h2 id="cl-title">{client ? client.full_name : <>Новий <em>клієнт</em></>}</h2>
          </div>
          <button type="button" className="pe-icon-btn" onClick={onClose} aria-label="Закрити" disabled={busy}><X /></button>
        </header>
        <form className="pe-form" onSubmit={submit}>
          <label className="pe-field pe-span-2">
            <span>Імʼя та прізвище *</span>
            <input ref={first} name="full_name" required minLength={2} maxLength={160} defaultValue={client?.full_name ?? ''} placeholder="Олена Коваль" />
          </label>
          <label className="pe-field">
            <span>Телефон</span>
            <input name="phone" type="tel" maxLength={32} defaultValue={client?.phone ?? ''} placeholder="+380 67 123 45 67" />
          </label>
          <label className="pe-field">
            <span>Email</span>
            <input name="email" type="email" maxLength={320} defaultValue={client?.email ?? ''} placeholder="name@example.com" />
            <small>Потрібен, щоб потім дати доступ до кабінету.</small>
          </label>
          <label className="pe-field pe-span-2">
            <span>Місто</span>
            <input name="city" maxLength={120} defaultValue={client?.city ?? ''} placeholder="Одеса" />
          </label>
          <label className="pe-field pe-span-2">
            <span>Нотатки</span>
            <textarea name="about" rows={3} maxLength={1000} defaultValue={client?.about ?? ''} placeholder="Побажання, звідки дізнався про студію, зручний час для дзвінка…" />
          </label>
          {error && <p className="pe-error pe-span-2" role="alert">{error}</p>}
          <footer className="pe-actions pe-span-2">
            <span />
            <span className="pe-actions-main">
              <button type="button" className="pe-btn pe-btn-ghost" onClick={onClose} disabled={busy}>Скасувати</button>
              <button type="submit" className="pe-btn pe-btn-solid" disabled={busy}>{busy ? 'Зберігаю…' : client ? 'Зберегти' : 'Додати клієнта'}</button>
            </span>
          </footer>
        </form>
      </div>
    </div>
  )
}
