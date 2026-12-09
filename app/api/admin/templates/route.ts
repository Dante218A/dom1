import { NextResponse } from 'next/server'
import { fail, isForeignOrigin, readJson, restError, rpc } from '@/lib/admin-api'
import { templateData } from '@/lib/admin-template-data'

// Creates a template from the editor's full data.
export async function POST(request: Request) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const body = await readJson(request)
  if (!body) return fail('Некоректний запит.', 400)
  const checked = templateData(body)
  if ('error' in checked) return fail(checked.error, 400)

  const saved = await rpc('save_template', { p_id: null, p_data: checked.data })
  if (!saved.ok) return restError(saved)
  return NextResponse.json({ id: saved.value })
}
