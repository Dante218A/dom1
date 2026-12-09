import { NextResponse } from 'next/server'
import { fail, isForeignOrigin, restError, rpc, UUID_PATTERN } from '@/lib/admin-api'

type Context = { params: Promise<{ id: string }> }

// Copies a template with all its stages and tasks.
export async function POST(request: Request, { params }: Context) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const { id } = await params
  if (!UUID_PATTERN.test(id)) return fail('Некоректний запит.', 400)

  const copied = await rpc('duplicate_template', { p_id: id })
  if (!copied.ok) return restError(copied)
  return NextResponse.json({ id: copied.value })
}
