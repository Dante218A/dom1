import { NextResponse } from 'next/server'
import { fail, isForeignOrigin, readJson, rest, restError, text, UUID_PATTERN } from '@/lib/admin-api'

type Context = { params: Promise<{ id: string }> }

export async function PATCH(request: Request, { params }: Context) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const { id } = await params
  const body = await readJson(request)
  if (!UUID_PATTERN.test(id) || !body) return fail('Некоректний запит.', 400)

  const values = { full_name: text(body.full_name, 120, true), role: text(body.role, 80), phone: text(body.phone, 32) }
  const fields: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(values)) {
    if (body[key] === undefined) continue
    if (value === undefined) return fail(key === 'full_name' ? 'Вкажіть імʼя.' : 'Перевірте поля.', 400)
    fields[key] = value
  }
  if (Object.keys(fields).length === 0) return fail('Немає змін.', 400)

  const updated = await rest(`team_members?id=eq.${id}`, 'PATCH', fields)
  if (!updated.ok) return restError(updated)
  if (updated.rows.length === 0) return fail('Немає доступу.', 403)
  return NextResponse.json({ member: updated.rows[0] })
}

// Removes a team member; their stages and tasks simply lose the assignment.
export async function DELETE(request: Request, { params }: Context) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const { id } = await params
  if (!UUID_PATTERN.test(id)) return fail('Некоректний запит.', 400)

  const deleted = await rest(`team_members?id=eq.${id}`, 'DELETE')
  if (!deleted.ok) return restError(deleted)
  if (deleted.rows.length === 0) return fail('Немає доступу.', 403)
  return NextResponse.json({ ok: true })
}
