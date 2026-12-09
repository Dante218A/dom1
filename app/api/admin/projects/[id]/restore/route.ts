import { NextResponse } from 'next/server'
import { fail, isForeignOrigin, rest, restError, UUID_PATTERN } from '@/lib/admin-api'

type Context = { params: Promise<{ id: string }> }

// Brings a project back from the trash; the client sees it again.
export async function POST(request: Request, { params }: Context) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const { id } = await params
  if (!UUID_PATTERN.test(id)) return fail('Некоректний запит.', 400)
  const restored = await rest(`client_projects?id=eq.${id}&deleted_at=not.is.null`, 'PATCH', { deleted_at: null })
  if (!restored.ok) return restError(restored)
  if (restored.rows.length === 0) return fail('Проєкт не знайдено у видалених.', 404)
  return NextResponse.json({ ok: true })
}
