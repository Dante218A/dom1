import { NextResponse } from 'next/server'
import { date, fail, isForeignOrigin, readJson, rest, restError, text, UUID_PATTERN } from '@/lib/admin-api'

type Context = { params: Promise<{ id: string }> }

// Adds a stage at the end of the project's list.
export async function POST(request: Request, { params }: Context) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const { id } = await params
  const body = await readJson(request)
  if (!UUID_PATTERN.test(id) || !body) return fail('Некоректний запит.', 400)

  const title = text(body.title, 160, true)
  const description = text(body.description, 1000)
  const due_date = date(body.due_date)
  const start_date = date(body.start_date)
  if (!title || description === undefined && body.description !== undefined || due_date === undefined && body.due_date !== undefined || start_date === undefined && body.start_date !== undefined) {
    return fail('Вкажіть назву етапу.', 400)
  }
  if (start_date && due_date && due_date < start_date) return fail('Дата завершення не може бути раніше за дату початку.', 400)

  const last = await rest(`project_stages?project_id=eq.${id}&select=position&order=position.desc&limit=1`, 'GET')
  if (!last.ok) return restError(last)
  const position = last.rows.length ? Number(last.rows[0].position) + 1 : 0

  const created = await rest('project_stages', 'POST', {
    project_id: id, title, description: description ?? null, start_date: start_date ?? null, due_date: due_date ?? null, position, status: 'upcoming',
  })
  if (!created.ok) return restError(created)
  return NextResponse.json({ id: created.rows[0]?.id })
}

// Saves a new order: { order: [stageId, …] } from first to last.
export async function PATCH(request: Request, { params }: Context) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const { id } = await params
  const body = await readJson(request)
  const order = body?.order
  if (!UUID_PATTERN.test(id) || !Array.isArray(order) || order.length === 0 || order.length > 50
    || !order.every((stageId) => typeof stageId === 'string' && UUID_PATTERN.test(stageId))) {
    return fail('Некоректний запит.', 400)
  }

  for (const [position, stageId] of (order as string[]).entries()) {
    const updated = await rest(`project_stages?id=eq.${stageId}&project_id=eq.${id}`, 'PATCH', { position })
    if (!updated.ok) return restError(updated)
  }
  return NextResponse.json({ ok: true })
}
