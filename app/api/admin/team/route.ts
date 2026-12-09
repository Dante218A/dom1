import { NextResponse } from 'next/server'
import { fail, isForeignOrigin, readJson, rest, restError, text } from '@/lib/admin-api'

// Adds a team member (foreman, builder, designer…). They do not get a login.
export async function POST(request: Request) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const body = await readJson(request)
  if (!body) return fail('Некоректний запит.', 400)

  const full_name = text(body.full_name, 120, true)
  const role = text(body.role, 80)
  const phone = text(body.phone, 32)
  if (!full_name) return fail('Вкажіть імʼя.', 400)
  if (role === undefined && body.role !== undefined || phone === undefined && body.phone !== undefined) return fail('Перевірте поля.', 400)

  const created = await rest('team_members', 'POST', { full_name, role: role ?? null, phone: phone ?? null })
  if (!created.ok) return restError(created)
  return NextResponse.json({ member: created.rows[0] })
}
