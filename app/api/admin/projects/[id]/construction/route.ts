import { NextResponse } from 'next/server'
import { fail, isForeignOrigin, restError, rpc, UUID_PATTERN } from '@/lib/admin-api'

type Context = { params: Promise<{ id: string }> }

// Starts construction tracking for a project: creates the standard list of steps.
export async function POST(request: Request, { params }: Context) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const { id } = await params
  if (!UUID_PATTERN.test(id)) return fail('Проєкт не знайдено.', 404)
  const result = await rpc('construction_init', { p_project: id })
  if (!result.ok) return restError(result)
  const value = result.value as { ok?: boolean } | null
  if (!value?.ok) return fail('Проєкт не знайдено.', 404)
  return NextResponse.json({ ok: true })
}
