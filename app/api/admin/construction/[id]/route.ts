import { NextResponse } from 'next/server'
import { date, fail, isForeignOrigin, oneOf, readJson, restError, rpc, UUID_PATTERN } from '@/lib/admin-api'

type Context = { params: Promise<{ id: string }> }
const ACTIONS = ['start', 'finish', 'undo_start', 'undo_finish'] as const

const day = (value: unknown) => typeof value === 'string' ? value.split('-').reverse().join('.') : ''

function reasonText(value: Record<string, unknown>) {
  switch (value.reason) {
    case 'previous_not_finished': return `Спочатку завершіть попередній етап «${value.previous}».`
    case 'before_previous': return `Дата початку не може бути раніше завершення етапу «${value.previous}» (${day(value.date)}).`
    case 'before_start': return `Дата завершення не може бути раніше початку (${day(value.date)}).`
    case 'next_started': return `Наступний етап «${value.next}» уже почався — спершу скасуйте його початок.`
    case 'already_started': return 'Етап уже розпочато.'
    case 'already_finished': return 'Етап уже завершено.'
    case 'not_started': return 'Етап ще не розпочато.'
    case 'not_finished': return 'Етап ще не завершено.'
    default: return 'Етап не знайдено.'
  }
}

// Marks a construction step as started / finished (or takes the mark back).
export async function PATCH(request: Request, { params }: Context) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const { id } = await params
  const body = await readJson(request)
  const action = oneOf(body?.action, ACTIONS)
  // Undo actions carry no date.
  const when = body?.date === undefined || body?.date === null ? null : date(body.date)
  if (!UUID_PATTERN.test(id) || !action || when === undefined) return fail('Некоректний запит.', 400)
  if (when && when > new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)) return fail('Дата не може бути в майбутньому.', 400)

  const result = await rpc('construction_mark', { p_step: id, p_action: action, p_date: when })
  if (!result.ok) return restError(result)
  const value = (result.value ?? {}) as Record<string, unknown>
  if (!value.ok) return fail(reasonText(value), 409)
  return NextResponse.json({ ok: true })
}
