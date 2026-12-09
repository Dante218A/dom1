import { NextResponse } from 'next/server'
import { fail, isForeignOrigin, rest, restError, storage, UUID_PATTERN } from '@/lib/admin-api'
import { FILE_BUCKET } from '@/lib/project-files'

type Context = { params: Promise<{ id: string }> }

// Removes a file: staff may remove any, clients only their own (RLS).
export async function DELETE(request: Request, { params }: Context) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const { id } = await params
  if (!UUID_PATTERN.test(id)) return fail('Некоректний запит.', 400)

  const deleted = await rest(`project_files?id=eq.${id}`, 'DELETE')
  if (!deleted.ok) return restError(deleted)
  const row = deleted.rows[0] as { storage_path?: string | null } | undefined
  if (!row) return fail('Можна видаляти лише власні файли.', 403)
  if (row.storage_path) await storage(`object/${FILE_BUCKET}`, 'DELETE', { prefixes: [row.storage_path] })
  return NextResponse.json({ ok: true })
}
