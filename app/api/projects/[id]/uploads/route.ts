import { randomUUID } from 'node:crypto'
import { NextResponse } from 'next/server'
import { fail, isForeignOrigin, readJson, restError, storage, UUID_PATTERN } from '@/lib/admin-api'
import { getSupabaseEnv } from '@/lib/auth-session'
import { DOCUMENT_TYPES, FILE_BUCKET, fileExtension, MAX_FILE_BYTES, PHOTO_TYPES } from '@/lib/project-files'

type Context = { params: Promise<{ id: string }> }

// Step 1 of an upload: returns a one-time URL the browser sends the file to
// directly (files do not pass through this server). Storage RLS only signs it
// for project members and staff.
export async function POST(request: Request, { params }: Context) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const { id } = await params
  const body = await readJson(request)
  if (!UUID_PATTERN.test(id) || !body) return fail('Некоректний запит.', 400)

  const stageId = typeof body.stageId === 'string' && body.stageId ? body.stageId : null
  if (stageId && !UUID_PATTERN.test(stageId)) return fail('Некоректний етап.', 400)
  const type = typeof body.type === 'string' ? body.type : ''
  const name = typeof body.fileName === 'string' ? body.fileName : ''
  const size = Number(body.size)
  const category = body.category === 'photo' ? 'photo' : 'document'

  const allowed = category === 'photo' ? PHOTO_TYPES : DOCUMENT_TYPES
  if (!allowed.includes(type || 'application/octet-stream')) {
    return fail(category === 'photo' ? 'Можна завантажити фото JPG, PNG, WEBP або HEIC.' : 'Цей тип файлу не підтримується. PDF, Word, Excel, фото, DWG, ZIP.', 400)
  }
  if (!Number.isFinite(size) || size <= 0 || size > MAX_FILE_BYTES) return fail('Файл завеликий: до 25 МБ.', 400)

  const path = `${id}/${stageId ?? 'general'}/${randomUUID()}.${fileExtension(type, name)}`
  const signed = await storage(`object/upload/sign/${FILE_BUCKET}/${path}`, 'POST')
  if (!signed.ok) return restError(signed)
  const relative = (signed.data as { url?: string } | null)?.url
  const env = getSupabaseEnv()
  if (!relative || !env) return fail('Сервіс тимчасово недоступний.', 502)
  return NextResponse.json({ path, uploadUrl: `${env.url}/storage/v1${relative}` })
}
