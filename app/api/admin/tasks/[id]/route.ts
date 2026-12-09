import { NextResponse } from 'next/server'
import { fail, isForeignOrigin, memberId, readJson, rest, restError, text, UUID_PATTERN } from '@/lib/admin-api'

type Context = { params: Promise<{ id: string }> }

// Ticks a task off, renames it or changes who does it.
export async function PATCH(request: Request, { params }: Context) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const { id } = await params
  const body = await readJson(request)
  if (!UUID_PATTERN.test(id) || !body) return fail('Некоректний запит.', 400)

  const fields: Record<string, unknown> = {}
  if (body.title !== undefined) {
    const title = text(body.title, 200, true)
    if (!title) return fail('Вкажіть задачу.', 400)
    fields.title = title
  }
  if (body.done !== undefined) {
    if (typeof body.done !== 'boolean') return fail('Некоректний запит.', 400)
    fields.done = body.done
    fields.done_at = body.done ? new Date().toISOString() : null
  }
  if (body.assignee_id !== undefined) {
    const assignee = memberId(body.assignee_id)
    if (assignee === undefined) return fail('Некоректний виконавець.', 400)
    fields.assignee_id = assignee
  }
  if (Object.keys(fields).length === 0) return fail('Немає змін.', 400)

  const updated = await rest(`project_tasks?id=eq.${id}`, 'PATCH', fields)
  if (!updated.ok) return restError(updated)
  if (updated.rows.length === 0) return fail('Немає доступу.', 403)
  return NextResponse.json({ ok: true })
}

export async function DELETE(request: Request, { params }: Context) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const { id } = await params
  if (!UUID_PATTERN.test(id)) return fail('Некоректний запит.', 400)

  const deleted = await rest(`project_tasks?id=eq.${id}`, 'DELETE')
  if (!deleted.ok) return restError(deleted)
  if (deleted.rows.length === 0) return fail('Немає доступу.', 403)
  return NextResponse.json({ ok: true })
}
