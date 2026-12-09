import { NextResponse } from 'next/server'
import { fail, isForeignOrigin, readJson, restError, rpc, text, UUID_PATTERN } from '@/lib/admin-api'

type Context = { params: Promise<{ id: string }> }

// Gives a team member a login to the control panel: links the account they
// registered on the site (found by e-mail). Admins only.
export async function POST(request: Request, { params }: Context) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const { id } = await params
  const body = await readJson(request)
  const email = text(body?.email, 320, true)
  if (!UUID_PATTERN.test(id) || !email || !email.includes('@')) return fail('Вкажіть пошту, з якою людина зареєструвалася.', 400)
  const result = await rpc('link_team_account', { p_member: id, p_email: email })
  if (!result.ok) return result.status === 403 || result.status === 400 ? fail('Давати вхід може лише адміністратор.', 403) : restError(result)
  const value = (result.value ?? {}) as { ok?: boolean; reason?: string; name?: string }
  if (!value.ok) {
    if (value.reason === 'not_found') return fail('Акаунт з такою поштою не знайдено. Попросіть людину спершу зареєструватися на сайті.', 404)
    if (value.reason === 'taken') return fail('Цей акаунт уже привʼязаний до іншого члена команди.', 409)
    return fail('Члена команди не знайдено.', 404)
  }
  return NextResponse.json({ ok: true, name: value.name ?? null })
}

// Takes the login away: the account becomes an ordinary client account again.
export async function DELETE(request: Request, { params }: Context) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const { id } = await params
  if (!UUID_PATTERN.test(id)) return fail('Некоректний запит.', 400)
  const result = await rpc('unlink_team_account', { p_member: id })
  if (!result.ok) return result.status === 403 || result.status === 400 ? fail('Забирати вхід може лише адміністратор.', 403) : restError(result)
  const value = (result.value ?? {}) as { ok?: boolean; reason?: string }
  if (!value.ok) return fail('Не можна забрати вхід у самого себе.', 409)
  return NextResponse.json({ ok: true })
}
