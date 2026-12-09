import { NextResponse } from 'next/server'
import { fail, isForeignOrigin, readJson, restError, rpc, UUID_PATTERN } from '@/lib/admin-api'
import { clientDraft } from '@/lib/client-draft'

type Context = { params: Promise<{ id: string }> }

// A client edits their project while the studio has not confirmed it yet.
export async function PATCH(request: Request, { params }: Context) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const { id } = await params
  if (!UUID_PATTERN.test(id)) return fail('Проєкт не знайдено.', 404)
  const body = await readJson(request)
  if (!body) return fail('Перевірте дані.', 400)
  const parsed = clientDraft(body, body.stages !== undefined)
  if ('error' in parsed) return fail(parsed.error, 400)
  const saved = await rpc('client_update_project', { p_project: id, p: parsed.draft })
  if (!saved.ok) return saved.status === 403 ? fail('Проєкт уже підтверджений студією — зміни узгоджуйте в коментарях.', 403) : restError(saved)
  return NextResponse.json({ ok: true })
}

// A client withdraws a project that is not confirmed yet.
export async function DELETE(request: Request, { params }: Context) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const { id } = await params
  if (!UUID_PATTERN.test(id)) return fail('Проєкт не знайдено.', 404)
  const removed = await rpc('client_withdraw_project', { p_project: id })
  if (!removed.ok) return removed.status === 403 ? fail('Підтверджений проєкт можна закрити лише через студію.', 403) : restError(removed)
  return NextResponse.json({ ok: true })
}
