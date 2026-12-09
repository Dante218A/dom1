import { NextResponse } from 'next/server'
import { date, fail, isForeignOrigin, memberId, oneOf, readJson, rest, restError, text, UUID_PATTERN } from '@/lib/admin-api'
import { STAGE_STATUSES } from '@/lib/project-template'

type Context = { params: Promise<{ id: string }> }

// Changes a stage's title, description, deadline or status.
// Project progress follows automatically (database trigger).
export async function PATCH(request: Request, { params }: Context) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const { id } = await params
  const body = await readJson(request)
  if (!UUID_PATTERN.test(id) || !body) return fail('Некоректний запит.', 400)

  const values = {
    title: text(body.title, 160, true),
    description: text(body.description, 1000),
    start_date: date(body.start_date),
    due_date: date(body.due_date),
    started_on: date(body.started_on),
    finished_on: date(body.finished_on),
    progress: body.progress === undefined ? undefined : Number.isInteger(body.progress) && Number(body.progress) >= 0 && Number(body.progress) <= 100 ? Number(body.progress) : undefined,
    status: body.status === undefined ? undefined : oneOf(body.status, STAGE_STATUSES),
    responsible_id: memberId(body.responsible_id),
  }
  const fields: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(values)) {
    if (body[key] === undefined) continue
    if (value === undefined) return fail('Перевірте поля етапу.', 400)
    fields[key] = value
  }
  if (Object.keys(fields).length === 0) return fail('Немає змін.', 400)
  if (fields.start_date && fields.due_date && String(fields.due_date) < String(fields.start_date)) return fail('Дата завершення не може бути раніше за дату початку.', 400)
  if (fields.started_on && fields.finished_on && String(fields.finished_on) < String(fields.started_on)) return fail('Дата завершення не може бути раніше за дату початку.', 400)

  const updated = await rest(`project_stages?id=eq.${id}`, 'PATCH', fields)
  if (!updated.ok) return restError(updated)
  if (updated.rows.length === 0) return fail('Немає доступу до цього етапу.', 403)
  return NextResponse.json({ ok: true })
}

export async function DELETE(request: Request, { params }: Context) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const { id } = await params
  if (!UUID_PATTERN.test(id)) return fail('Некоректний запит.', 400)

  const deleted = await rest(`project_stages?id=eq.${id}`, 'DELETE')
  if (!deleted.ok) return restError(deleted)
  if (deleted.rows.length === 0) return fail('Немає доступу до цього етапу.', 403)
  return NextResponse.json({ ok: true })
}
