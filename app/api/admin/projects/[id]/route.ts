import { NextResponse } from 'next/server'
import { fail, isForeignOrigin, readJson, rest, restError, rpc, storage, UUID_PATTERN } from '@/lib/admin-api'
import { FILE_BUCKET } from '@/lib/project-files'
import { projectFields } from '@/lib/admin-project-fields'

type Context = { params: Promise<{ id: string }> }

// Edits a project's details and, if clientId is sent, who the client is.
export async function PATCH(request: Request, { params }: Context) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const { id } = await params
  const body = await readJson(request)
  if (!UUID_PATTERN.test(id) || !body) return fail('Некоректний запит.', 400)

  const { clientId, confirmed, ...rest_ } = body
  const hasFields = Object.keys(rest_).length > 0
  const parsedFields = hasFields ? projectFields(rest_, false) : null
  if (hasFields && !parsedFields) return fail('Перевірте поля проєкту.', 400)
  if (confirmed !== undefined && typeof confirmed !== 'boolean') return fail('Некоректний запит.', 400)
  // Confirming a client's project opens all of its features for the client.
  const fields = confirmed === undefined ? parsedFields : { ...(parsedFields ?? {}), confirmed_at: confirmed ? new Date().toISOString() : null }
  if (clientId !== undefined && clientId !== null && (typeof clientId !== 'string' || !UUID_PATTERN.test(clientId))) {
    return fail('Некоректний клієнт.', 400)
  }

  if (fields) {
    const updated = await rest(`client_projects?id=eq.${id}`, 'PATCH', fields)
    if (!updated.ok) return restError(updated)
    if (updated.rows.length === 0) return fail('Немає доступу до цього проєкту.', 403)
  }

  if (clientId !== undefined) {
    // clientId is an account or a hand-added contact without one.
    const member = await rpc('set_project_client', { p_project: id, p_client: clientId || null })
    if (!member.ok) return restError(member)
  }

  return NextResponse.json({ ok: true })
}

// Moves a project to the trash (clients stop seeing it at once). With
// ?permanent=1 a project that is already in the trash is removed for good,
// together with its stages, comments, payments and uploaded files.
export async function DELETE(request: Request, { params }: Context) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const { id } = await params
  if (!UUID_PATTERN.test(id)) return fail('Некоректний запит.', 400)
  const permanent = new URL(request.url).searchParams.get('permanent') === '1'

  if (!permanent) {
    const trashed = await rest(`client_projects?id=eq.${id}&deleted_at=is.null`, 'PATCH', { deleted_at: new Date().toISOString() })
    if (!trashed.ok) return restError(trashed)
    if (trashed.rows.length === 0) return fail('Проєкт не знайдено або він уже у видалених.', 404)
    return NextResponse.json({ ok: true })
  }

  const files = await rest(`project_files?project_id=eq.${id}&storage_path=not.is.null&select=storage_path`, 'GET')
  const paths = files.ok ? files.rows.map((row) => (row as { storage_path: string }).storage_path) : []
  const deleted = await rest(`client_projects?id=eq.${id}&deleted_at=not.is.null`, 'DELETE')
  if (!deleted.ok) return restError(deleted)
  if (deleted.rows.length === 0) return fail('Назавжди можна видалити лише проєкт із видалених.', 409)
  for (let i = 0; i < paths.length; i += 100) {
    await storage(`object/${FILE_BUCKET}`, 'DELETE', { prefixes: paths.slice(i, i + 100) })
  }
  return NextResponse.json({ ok: true })
}
