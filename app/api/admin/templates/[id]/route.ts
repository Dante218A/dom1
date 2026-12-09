import { NextResponse } from 'next/server'
import { fail, isForeignOrigin, readJson, rest, restError, rpc, UUID_PATTERN } from '@/lib/admin-api'
import { templateData } from '@/lib/admin-template-data'

type Context = { params: Promise<{ id: string }> }

// Saves the whole template (title, stages in order, tasks) in one transaction.
export async function PUT(request: Request, { params }: Context) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const { id } = await params
  const body = await readJson(request)
  if (!UUID_PATTERN.test(id) || !body) return fail('Некоректний запит.', 400)
  const checked = templateData(body)
  if ('error' in checked) return fail(checked.error, 400)

  const saved = await rpc('save_template', { p_id: id, p_data: checked.data })
  if (!saved.ok) return restError(saved)
  return NextResponse.json({ id })
}

// Deletes a template. Projects already created from it keep their stages.
export async function DELETE(request: Request, { params }: Context) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const { id } = await params
  if (!UUID_PATTERN.test(id)) return fail('Некоректний запит.', 400)

  const deleted = await rest(`project_templates?id=eq.${id}`, 'DELETE')
  if (!deleted.ok) return restError(deleted)
  if (deleted.rows.length === 0) return fail('Немає доступу до цього шаблону.', 403)
  return NextResponse.json({ ok: true })
}
