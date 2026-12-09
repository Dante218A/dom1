import { NextResponse } from 'next/server'
import { fail, isForeignOrigin, readJson, rest, restError, rpc } from '@/lib/admin-api'
import { clientFields } from '@/lib/admin-client-fields'

// Adds a client by hand, without an account. If someone has already signed up
// with this e-mail, the contact is linked to that account straight away.
export async function POST(request: Request) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const body = await readJson(request)
  if (!body) return fail('Перевірте дані.', 400)
  const parsed = clientFields(body)
  if ('error' in parsed) return fail(parsed.error, 400)

  const { email } = parsed.fields
  if (email) {
    const taken = await rest(`client_contacts?select=id&email=ilike.${encodeURIComponent(email)}`, 'GET')
    if (taken.ok && taken.rows.length > 0) return fail('Клієнт з цим email уже є у списку.', 409)
  }

  const created = await rest('client_contacts', 'POST', parsed.fields)
  if (!created.ok) return restError(created)
  const id = created.rows[0]?.id as string | undefined
  if (!id) return fail('Немає доступу.', 403)

  let linked = false
  if (email) {
    const account = await rest(`client_profiles?select=id&email=ilike.${encodeURIComponent(email)}`, 'GET')
    const profileId = account.ok ? account.rows[0]?.id as string | undefined : undefined
    if (profileId) linked = (await rpc('staff_link_contact', { p_contact: id, p_profile: profileId })).ok
  }
  return NextResponse.json({ id, linked })
}
