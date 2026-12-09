import { NextResponse } from 'next/server'
import { fail, isForeignOrigin, readJson, rest, restError, UUID_PATTERN } from '@/lib/admin-api'
import { projectFields } from '@/lib/admin-project-fields'

type Context = { params: Promise<{ id: string }> }

// Edits a project's details and, if clientId is sent, who the client is.
export async function PATCH(request: Request, { params }: Context) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const { id } = await params
  const body = await readJson(request)
  if (!UUID_PATTERN.test(id) || !body) return fail('Некоректний запит.', 400)

  const { clientId, ...rest_ } = body
  const hasFields = Object.keys(rest_).length > 0
  const fields = hasFields ? projectFields(rest_, false) : null
  if (hasFields && !fields) return fail('Перевірте поля проєкту.', 400)
  if (clientId !== undefined && clientId !== null && (typeof clientId !== 'string' || !UUID_PATTERN.test(clientId))) {
    return fail('Некоректний клієнт.', 400)
  }

  if (fields) {
    const updated = await rest(`client_projects?id=eq.${id}`, 'PATCH', fields)
    if (!updated.ok) return restError(updated)
    if (updated.rows.length === 0) return fail('Немає доступу до цього проєкту.', 403)
  }

  if (clientId !== undefined) {
    const cleared = await rest(`project_members?project_id=eq.${id}&member_role=eq.client`, 'DELETE')
    if (!cleared.ok) return restError(cleared)
    if (clientId) {
      const member = await rest('project_members', 'POST', { project_id: id, user_id: clientId, member_role: 'client' })
      if (!member.ok) return restError(member)
    }
  }

  return NextResponse.json({ ok: true })
}

// Deletes a project with its stages, members, comments and payments (cascade).
export async function DELETE(request: Request, { params }: Context) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const { id } = await params
  if (!UUID_PATTERN.test(id)) return fail('Некоректний запит.', 400)

  const deleted = await rest(`client_projects?id=eq.${id}`, 'DELETE')
  if (!deleted.ok) return restError(deleted)
  if (deleted.rows.length === 0) return fail('Немає доступу до цього проєкту.', 403)
  return NextResponse.json({ ok: true })
}
