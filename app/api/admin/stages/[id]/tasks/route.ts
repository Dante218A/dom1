import { NextResponse } from 'next/server'
import { fail, isForeignOrigin, memberId, readJson, rest, restError, text, UUID_PATTERN } from '@/lib/admin-api'

type Context = { params: Promise<{ id: string }> }

// Adds a task at the end of a stage.
export async function POST(request: Request, { params }: Context) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const { id } = await params
  const body = await readJson(request)
  if (!UUID_PATTERN.test(id) || !body) return fail('Некоректний запит.', 400)

  const title = text(body.title, 200, true)
  const assignee_id = memberId(body.assignee_id)
  if (!title) return fail('Вкажіть задачу.', 400)
  if (assignee_id === undefined && body.assignee_id !== undefined) return fail('Некоректний виконавець.', 400)

  const last = await rest(`project_tasks?stage_id=eq.${id}&select=position&order=position.desc&limit=1`, 'GET')
  if (!last.ok) return restError(last)
  const position = last.rows.length ? Number(last.rows[0].position) + 1 : 0

  const created = await rest('project_tasks', 'POST', { stage_id: id, title, position, assignee_id: assignee_id ?? null })
  if (!created.ok) return restError(created)
  return NextResponse.json({ task: created.rows[0] })
}
