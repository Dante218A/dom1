import { NextResponse } from 'next/server'
import { getAccessToken } from '@/lib/supabase-auth'
import { getSupabaseEnv } from '@/lib/auth-session'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Marks a form request as handled or new again. RLS only lets staff do it.
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const origin = request.headers.get('origin')
  const host = request.headers.get('host')
  if (origin && host && new URL(origin).host !== host) {
    return NextResponse.json({ error: 'Запит відхилено.' }, { status: 403 })
  }

  const { id } = await params
  let status = ''
  try {
    const payload = await request.json() as { status?: unknown }
    status = typeof payload.status === 'string' ? payload.status : ''
  } catch {
    // handled below
  }
  if (!UUID_PATTERN.test(id) || (status !== 'new' && status !== 'done')) {
    return NextResponse.json({ error: 'Некоректний запит.' }, { status: 400 })
  }

  const env = getSupabaseEnv()
  const token = await getAccessToken()
  if (!env || !token) return NextResponse.json({ error: 'Увійдіть ще раз.' }, { status: 401 })

  try {
    const response = await fetch(`${env.url}/rest/v1/contact_requests?id=eq.${id}`, {
      method: 'PATCH',
      headers: {
        apikey: env.key,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      body: JSON.stringify({ status }),
      cache: 'no-store',
    })
    const rows = response.ok ? await response.json() as unknown[] : []
    if (rows.length === 0) return NextResponse.json({ error: 'Немає доступу до цієї заявки.' }, { status: 403 })
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: 'Сервіс тимчасово недоступний.' }, { status: 502 })
  }
}
