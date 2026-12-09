import { NextResponse } from 'next/server'
import { fail, isForeignOrigin, readJson, rest, restError, UUID_PATTERN } from '@/lib/admin-api'
import { clientFields } from '@/lib/admin-client-fields'

type Context = { params: Promise<{ id: string }> }

// Edits a hand-added client.
export async function PATCH(request: Request, { params }: Context) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const { id } = await params
  if (!UUID_PATTERN.test(id)) return fail('Клієнта не знайдено.', 404)
  const body = await readJson(request)
  if (!body) return fail('Перевірте дані.', 400)
  const parsed = clientFields(body, true)
  if ('error' in parsed) return fail(parsed.error, 400)
  if (Object.keys(parsed.fields).length === 0) return NextResponse.json({ ok: true })

  if (parsed.fields.email) {
    const taken = await rest(`client_contacts?select=id&id=neq.${id}&email=ilike.${encodeURIComponent(parsed.fields.email)}`, 'GET')
    if (taken.ok && taken.rows.length > 0) return fail('Клієнт з цим email уже є у списку.', 409)
  }
  const updated = await rest(`client_contacts?id=eq.${id}`, 'PATCH', parsed.fields)
  if (!updated.ok) return restError(updated)
  if (updated.rows.length === 0) return fail('Клієнта не знайдено.', 404)
  return NextResponse.json({ ok: true })
}

// Removes a hand-added client from the list. Projects stay, only without a client.
export async function DELETE(request: Request, { params }: Context) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const { id } = await params
  if (!UUID_PATTERN.test(id)) return fail('Клієнта не знайдено.', 404)
  const removed = await rest(`client_contacts?id=eq.${id}&profile_id=is.null`, 'DELETE')
  if (!removed.ok) return restError(removed)
  if (removed.rows.length === 0) return fail('Клієнт уже має акаунт — його не можна видалити звідси.', 409)
  return NextResponse.json({ ok: true })
}
