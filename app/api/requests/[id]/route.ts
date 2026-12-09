import { NextResponse } from 'next/server'
import { fail, isForeignOrigin, readJson, rest, restError, UUID_PATTERN } from '@/lib/admin-api'

type Context = { params: Promise<{ id: string }> }

// Marks a form request as read / new again, or moves it to the trash and back:
// { status: 'new' | 'done' } or { deleted: true | false }. RLS only lets staff do it.
export async function PATCH(request: Request, { params }: Context) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const { id } = await params
  const body = await readJson(request)
  if (!UUID_PATTERN.test(id) || !body) return fail('Некоректний запит.', 400)

  const fields: Record<string, unknown> = {}
  if (body.status !== undefined) {
    if (body.status !== 'new' && body.status !== 'done') return fail('Некоректний запит.', 400)
    fields.status = body.status
  }
  if (body.deleted !== undefined) {
    if (typeof body.deleted !== 'boolean') return fail('Некоректний запит.', 400)
    fields.deleted_at = body.deleted ? new Date().toISOString() : null
  }
  if (Object.keys(fields).length === 0) return fail('Немає змін.', 400)

  const updated = await rest(`contact_requests?id=eq.${id}`, 'PATCH', fields)
  if (!updated.ok) return restError(updated)
  if (updated.rows.length === 0) return fail('Немає доступу до цієї заявки.', 403)
  return NextResponse.json({ ok: true })
}

// Removes a request for good — only one that is already in the trash.
export async function DELETE(request: Request, { params }: Context) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const { id } = await params
  if (!UUID_PATTERN.test(id)) return fail('Некоректний запит.', 400)
  const removed = await rest(`contact_requests?id=eq.${id}&deleted_at=not.is.null`, 'DELETE')
  if (!removed.ok) return restError(removed)
  if (removed.rows.length === 0) return fail('Спершу перемістіть заявку у «Видалені».', 409)
  return NextResponse.json({ ok: true })
}
