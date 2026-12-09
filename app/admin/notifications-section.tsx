'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Bell, CheckCheck, CircleCheck, Play, RotateCcw, Trash2 } from 'lucide-react'
import type { StaffNotification } from '@/lib/construction-shared'

const when = (value: string) =>
  new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' }).format(new Date(value))

const icons: Record<string, typeof Bell> = {
  construction_started: Play,
  construction_finished: CircleCheck,
  construction_reopened: RotateCcw,
}

async function send(method: 'PATCH' | 'DELETE', body?: unknown) {
  try {
    const response = await fetch('/api/admin/notifications', {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    return response.ok
  } catch {
    return false
  }
}

// Section «Сповіщення»: starts and finishes of construction steps.
export function NotificationsSection({ notifications, onOpenProject }: {
  notifications: StaffNotification[]
  onOpenProject: (id: string) => void
}) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const unread = notifications.filter((n) => !n.read_at)
  const read = notifications.length - unread.length

  async function run(method: 'PATCH' | 'DELETE', body?: unknown) {
    setBusy(true)
    const ok = await send(method, body)
    setBusy(false)
    if (!ok) window.alert('Не вдалося зберегти. Спробуйте ще раз.')
    else router.refresh()
  }

  async function open(item: StaffNotification) {
    if (!item.read_at) void send('PATCH', { ids: [item.id] }).then(() => router.refresh())
    if (item.project_id) onOpenProject(item.project_id)
  }

  return (
    <>
      <div className="cabinet-section-title">
        <div><span>NOTIFICATIONS</span><h2>Сповіщення</h2></div>
        <div className="nt-tools">
          {unread.length > 0 && <button type="button" className="pe-btn" disabled={busy} onClick={() => run('PATCH', { all: true })}><CheckCheck /> Позначити все прочитаним</button>}
          {read > 0 && <button type="button" className="pe-btn" disabled={busy} onClick={() => run('DELETE')}><Trash2 /> Очистити прочитані</button>}
        </div>
      </div>
      {notifications.length === 0 ? (
        <div className="cs-empty"><Bell /><p>Сповіщень поки немає. Тут з’являтимуться початок і завершення етапів будівництва.</p></div>
      ) : (
        <ul className="nt-list">
          {notifications.map((item) => {
            const Icon = icons[item.kind] ?? Bell
            return (
              <li key={item.id} className={`nt-item${item.read_at ? '' : ' is-unread'} is-${item.kind}`}>
                <button type="button" onClick={() => open(item)}>
                  <span className="nt-icon"><Icon /></span>
                  <span className="nt-text">
                    <strong>{item.title}</strong>
                    {item.body && <small>{item.body}</small>}
                  </span>
                  <time dateTime={item.created_at}>{when(item.created_at)}</time>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
