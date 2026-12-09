import { NextResponse } from 'next/server'
import { getAccessToken, getAuthState } from '@/lib/supabase-auth'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Adds a comment to a project as the signed-in user. RLS only accepts it
// when the user is a member of that project.
export async function POST(request: Request) {
  const origin = request.headers.get('origin')
  const host = request.headers.get('host')
  if (origin && host && new URL(origin).host !== host) {
    return NextResponse.json({ error: 'Запит відхилено.' }, { status: 403 })
  }

  const state = await getAuthState()
  const token = await getAccessToken()
  if (state.status !== 'ok' || !token) {
    return NextResponse.json({ error: 'Увійдіть ще раз, щоб написати коментар.' }, { status: 401 })
  }

  let projectId = ''
  let body = ''
  let stageId: string | null = null
  try {
    const payload = await request.json() as { projectId?: unknown; body?: unknown; stageId?: unknown }
    stageId = typeof payload.stageId === 'string' && payload.stageId ? payload.stageId : null
    projectId = typeof payload.projectId === 'string' ? payload.projectId : ''
    body = typeof payload.body === 'string' ? payload.body.trim() : ''
  } catch {
    return NextResponse.json({ error: 'Некоректний запит.' }, { status: 400 })
  }
  if (stageId && !UUID_PATTERN.test(stageId)) return NextResponse.json({ error: 'Некоректний етап.' }, { status: 400 })
  if (!UUID_PATTERN.test(projectId) || body.length < 1 || body.length > 5000) {
    return NextResponse.json({ error: 'Коментар має містити від 1 до 5000 символів.' }, { status: 400 })
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!.replace(/\/$/, '')
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
  try {
    const response = await fetch(`${url}/rest/v1/project_comments`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({ project_id: projectId, stage_id: stageId, author_id: state.profile.id, body }),
      cache: 'no-store',
    })
    if (!response.ok) {
      return NextResponse.json({ error: 'Не вдалося зберегти коментар. Можливо, у вас немає доступу до цього проєкту.' }, { status: 403 })
    }
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: 'Сервіс тимчасово недоступний.' }, { status: 502 })
  }
}
