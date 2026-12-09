import { randomUUID } from 'node:crypto'
import { NextResponse } from 'next/server'
import { fail, isForeignOrigin, rest, restError, UUID_PATTERN } from '@/lib/admin-api'
import { getSiteUrl } from '@/lib/site-url'

type Context = { params: Promise<{ id: string }> }

// Gives a hand-added client access: returns a personal sign-up link (created
// once, the same link afterwards). Signing up with the contact's e-mail, by
// password or Google, links the account to all of the client's projects.
export async function POST(request: Request, { params }: Context) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const { id } = await params
  if (!UUID_PATTERN.test(id)) return fail('Клієнта не знайдено.', 404)

  const found = await rest(`client_contacts?select=id,email,profile_id,invite_token&id=eq.${id}`, 'GET')
  if (!found.ok) return restError(found)
  const contact = found.rows[0] as { email: string | null; profile_id: string | null; invite_token: string | null } | undefined
  if (!contact) return fail('Клієнта не знайдено.', 404)
  if (contact.profile_id) return fail('Клієнт уже має доступ до кабінету.', 409)
  if (!contact.email) return fail('Спочатку вкажіть email клієнта — за ним він увійде в кабінет.', 400)

  let token = contact.invite_token
  if (!token) {
    token = randomUUID()
    const saved = await rest(`client_contacts?id=eq.${id}`, 'PATCH', { invite_token: token, invited_at: new Date().toISOString() })
    if (!saved.ok) return restError(saved)
  }
  const siteUrl = getSiteUrl(new URL(request.url))
  return NextResponse.json({ url: `${siteUrl}/login?invite=${token}` })
}
