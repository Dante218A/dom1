import { NextResponse } from 'next/server'
import { date, fail, isForeignOrigin, readJson, rest, restError, text, UUID_PATTERN } from '@/lib/admin-api'
import { getAuthState } from '@/lib/supabase-auth'

type Context = { params: Promise<{ id: string }> }

const RECEIPT_FILE = /^[0-9a-f-]{36}\.[a-z0-9]{1,8}$/

// Adds a payment to the project: amount, day, comment and an optional receipt
// (uploaded beforehand through /api/projects/[id]/uploads). Staff only (RLS).
export async function POST(request: Request, { params }: Context) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const { id } = await params
  const body = await readJson(request)
  if (!UUID_PATTERN.test(id) || !body) return fail('Некоректний запит.', 400)

  const state = await getAuthState()
  if (state.status !== 'ok') return fail('Увійдіть ще раз.', 401)
  if (state.profile.role !== 'admin' && state.profile.role !== 'staff') return fail('Додавати платежі може лише студія.', 403)

  const amount = Number(body.amount)
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1e10) return fail('Вкажіть суму більше нуля.', 400)
  const day = date(body.date)
  if (!day) return fail('Вкажіть дату платежу.', 400)
  const comment = text(body.comment, 500) || 'Платіж'
  const currency = body.currency === 'USD' || body.currency === 'EUR' ? body.currency : 'UAH'

  const row: Record<string, unknown> = {
    project_id: id,
    amount: Math.round(amount * 100) / 100,
    currency,
    description: comment,
    status: 'paid',
    paid_at: `${day}T12:00:00Z`,
    created_by: state.profile.id,
  }
  if (body.stepId) {
    const stepId = typeof body.stepId === 'string' ? body.stepId : ''
    if (!UUID_PATTERN.test(stepId)) return fail('Некоректний етап будівництва.', 400)
    const step = await rest(`construction_steps?id=eq.${stepId}&project_id=eq.${id}&select=id`, 'GET')
    if (!step.ok) return restError(step)
    if (step.rows.length === 0) return fail('Цей етап не належить до проєкту.', 400)
    row.construction_step_id = stepId
  }
  if (body.receiptPath) {
    const path = typeof body.receiptPath === 'string' ? body.receiptPath : ''
    const prefix = `${id}/general/`
    if (!path.startsWith(prefix) || !RECEIPT_FILE.test(path.slice(prefix.length))) return fail('Некоректний файл чека.', 400)
    row.receipt_path = path
    row.receipt_name = (typeof body.receiptName === 'string' ? body.receiptName.trim().slice(0, 200) : '') || 'Чек'
  }

  const created = await rest('project_payments', 'POST', row)
  if (!created.ok) return restError(created)
  if (created.rows.length === 0) return fail('Додавати платежі може лише студія.', 403)
  return NextResponse.json({ ok: true, id: (created.rows[0] as { id: string }).id })
}
