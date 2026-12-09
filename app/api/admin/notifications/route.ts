import { NextResponse } from 'next/server'
import { fail, isForeignOrigin, readJson, rest, restError, UUID_PATTERN } from '@/lib/admin-api'

// Marks notifications as read: { ids: [...] } or { all: true }. Only your own (RLS).
export async function PATCH(request: Request) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const body = await readJson(request)
  const ids = Array.isArray(body?.ids) ? body.ids.filter((id): id is string => typeof id === 'string' && UUID_PATTERN.test(id)).slice(0, 100) : []
  if (!body?.all && ids.length === 0) return fail('Некоректний запит.', 400)
  const filter = body?.all ? 'read_at=is.null' : `id=in.(${ids.join(',')})`
  const updated = await rest(`staff_notifications?${filter}`, 'PATCH', { read_at: new Date().toISOString() })
  if (!updated.ok) return restError(updated)
  return NextResponse.json({ ok: true })
}

// Clears read notifications.
export async function DELETE(request: Request) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const removed = await rest('staff_notifications?read_at=not.is.null', 'DELETE')
  if (!removed.ok) return restError(removed)
  return NextResponse.json({ ok: true })
}
