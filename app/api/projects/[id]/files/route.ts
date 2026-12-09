import { NextResponse } from 'next/server'
import { fail, isForeignOrigin, readJson, rest, restError, UUID_PATTERN } from '@/lib/admin-api'
import { getAuthState } from '@/lib/supabase-auth'
import { DOCUMENT_TYPES, MAX_FILE_BYTES, parseVideoLink, PHOTO_PHASES } from '@/lib/project-files'

type Context = { params: Promise<{ id: string }> }

// Step 2 of an upload (or a video link): records the file in the project so
// everyone in it sees it. RLS accepts it from project members and staff.
export async function POST(request: Request, { params }: Context) {
  if (isForeignOrigin(request)) return fail('Запит відхилено.', 403)
  const { id } = await params
  const body = await readJson(request)
  if (!UUID_PATTERN.test(id) || !body) return fail('Некоректний запит.', 400)

  const state = await getAuthState()
  if (state.status !== 'ok') return fail('Увійдіть ще раз.', 401)

  const stageId = typeof body.stageId === 'string' && body.stageId ? body.stageId : null
  if (stageId && !UUID_PATTERN.test(stageId)) return fail('Некоректний етап.', 400)
  const caption = typeof body.caption === 'string' ? body.caption.trim().slice(0, 300) || null : null
  const row: Record<string, unknown> = { project_id: id, stage_id: stageId, uploaded_by: state.profile.id, caption }

  if (body.category === 'video') {
    const url = typeof body.url === 'string' ? body.url.trim() : ''
    if (url.length > 500 || !parseVideoLink(url)) return fail('Вставте посилання, що починається з https:// (YouTube, Google Диск, Telegram…).', 400)
    Object.assign(row, { category: 'video', external_url: url, file_name: caption ?? 'Відео', file_type: 'video/link' })
  } else {
    const path = typeof body.path === 'string' ? body.path : ''
    const prefix = `${id}/${stageId ?? 'general'}/`
    if (!path.startsWith(prefix) || !/^[0-9a-f-]{36}\.[a-z0-9]{1,8}$/.test(path.slice(prefix.length))) return fail('Некоректний файл.', 400)
    const name = typeof body.fileName === 'string' ? body.fileName.trim().slice(0, 200) : ''
    const type = typeof body.type === 'string' && DOCUMENT_TYPES.includes(body.type) ? body.type : 'application/octet-stream'
    const size = Number(body.size)
    if (!name || !Number.isFinite(size) || size <= 0 || size > MAX_FILE_BYTES) return fail('Некоректний файл.', 400)
    const category = body.category === 'photo' ? 'photo' : 'document'
    const phase = category === 'photo' && typeof body.phase === 'string' && (PHOTO_PHASES as readonly string[]).includes(body.phase) ? body.phase : category === 'photo' ? 'progress' : null
    Object.assign(row, { category, storage_path: path, file_name: name, file_type: type, file_size: Math.round(size), photo_phase: phase })
  }

  const created = await rest('project_files', 'POST', row)
  if (!created.ok) return restError(created)
  return NextResponse.json({ id: created.rows[0]?.id })
}
