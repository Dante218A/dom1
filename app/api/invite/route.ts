import { NextResponse } from 'next/server'
import { getSupabaseEnv } from '@/lib/auth-session'
import { UUID_PATTERN } from '@/lib/admin-api'

// Public: what the sign-up form should be pre-filled with for an access link.
export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get('token') ?? ''
  if (!UUID_PATTERN.test(token)) return NextResponse.json({ error: 'Посилання недійсне.' }, { status: 404 })
  const env = getSupabaseEnv()
  if (!env) return NextResponse.json({ error: 'Сервіс недоступний.' }, { status: 503 })
  try {
    const response = await fetch(`${env.url}/rest/v1/rpc/invite_info`, {
      method: 'POST',
      headers: { apikey: env.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_token: token }),
      cache: 'no-store',
    })
    const rows = await response.json().catch(() => []) as { full_name: string; email: string | null; phone: string | null }[]
    const invite = Array.isArray(rows) ? rows[0] : undefined
    if (!response.ok || !invite) return NextResponse.json({ error: 'Посилання вже використане або недійсне. Спробуйте просто увійти.' }, { status: 404 })
    return NextResponse.json({ name: invite.full_name, email: invite.email, phone: invite.phone })
  } catch {
    return NextResponse.json({ error: 'Сервіс недоступний.' }, { status: 502 })
  }
}
