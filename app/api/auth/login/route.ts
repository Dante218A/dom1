import { NextResponse } from 'next/server'
import { AUTH_COOKIE_NAME, recordLoginEvent } from '@/lib/supabase-auth'

interface LoginPayload {
  email?: unknown
  password?: unknown
}

export async function POST(request: Request) {
  const origin = request.headers.get('origin')
  const host = request.headers.get('host')
  if (origin && host && new URL(origin).host !== host) {
    return NextResponse.json({ error: 'Запит відхилено.' }, { status: 403 })
  }

  let payload: LoginPayload
  try {
    payload = await request.json() as LoginPayload
  } catch {
    return NextResponse.json({ error: 'Перевірте email і пароль.' }, { status: 400 })
  }

  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : ''
  const password = typeof payload.password === 'string' ? payload.password : ''
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || password.length > 256) {
    return NextResponse.json({ error: 'Перевірте email і пароль.' }, { status: 400 })
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) {
    return NextResponse.json({ error: 'Авторизація ще не налаштована на сервері.' }, { status: 503 })
  }

  try {
    const response = await fetch(`${url.replace(/\/$/, '')}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: { apikey: key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
      cache: 'no-store',
    })
    if (!response.ok) {
      return NextResponse.json({ error: 'Не вдалося увійти. Перевірте email і пароль або зверніться до студії.' }, { status: 401 })
    }

    const session = await response.json() as { access_token?: string; expires_in?: number }
    if (!session.access_token) {
      return NextResponse.json({ error: 'Сервіс авторизації повернув некоректну відповідь.' }, { status: 502 })
    }

    await recordLoginEvent(session.access_token, 'password')
    const result = NextResponse.json({ ok: true })
    result.cookies.set(AUTH_COOKIE_NAME, session.access_token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: Math.min(Math.max(session.expires_in ?? 3600, 60), 3600),
    })
    return result
  } catch {
    return NextResponse.json({ error: 'Сервіс авторизації тимчасово недоступний.' }, { status: 502 })
  }
}
