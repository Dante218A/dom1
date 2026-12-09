import { NextResponse } from 'next/server'
import { fail, isForeignOrigin, rest, restError, UUID_PATTERN } from '@/lib/admin-api'

type Context = { params: Promise<{ id: string }> }

// Deletes a comment: authors may remove their own, staff any (RLS).
export async function DELETE(request: Request, { params }: Context) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const { id } = await params
  if (!UUID_PATTERN.test(id)) return fail('Некоректний запит.', 400)

  const deleted = await rest(`project_comments?id=eq.${id}`, 'DELETE')
  if (!deleted.ok) return restError(deleted)
  if (deleted.rows.length === 0) return fail('Можна видаляти лише власні коментарі.', 403)
  return NextResponse.json({ ok: true })
}
