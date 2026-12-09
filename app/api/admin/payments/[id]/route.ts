import { NextResponse } from 'next/server'
import { fail, isForeignOrigin, rest, restError, storage, UUID_PATTERN } from '@/lib/admin-api'
import { FILE_BUCKET } from '@/lib/project-files'

type Context = { params: Promise<{ id: string }> }

// Removes a payment and its receipt file. Staff only (RLS).
export async function DELETE(request: Request, { params }: Context) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const { id } = await params
  if (!UUID_PATTERN.test(id)) return fail('Некоректний запит.', 400)

  const deleted = await rest(`project_payments?id=eq.${id}&select=receipt_path`, 'DELETE')
  if (!deleted.ok) return restError(deleted)
  if (deleted.rows.length === 0) return fail('Немає доступу до цього платежу.', 403)
  const path = (deleted.rows[0] as { receipt_path: string | null }).receipt_path
  if (path) await storage(`object/${FILE_BUCKET}`, 'DELETE', { prefixes: [path] })
  return NextResponse.json({ ok: true })
}
