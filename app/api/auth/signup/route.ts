import { NextResponse } from 'next/server'
import { getSupabaseEnv, setSessionCookies, type SupabaseSession } from '@/lib/auth-session'
import { recordLoginEvent } from '@/lib/supabase-auth'
import { getSiteUrl } from '@/lib/site-url'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Creates a client account with email and password. The database trigger
// handle_new_user gives every new account a 'client' profile, so the visitor
// lands in their own (empty) cabinet until the studio assigns a project.
export async function POST(request: Request) {
  const origin = request.headers.get('origin')
  const host = request.headers.get('host')
  if (origin && host && new URL(origin).host !== host) {
    return NextResponse.json({ error: 'Запит відхилено.' }, { status: 403 })
  }

  let payload: Record<string, unknown>
  try {
    payload = await request.json()
  } catch {
    return NextResponse.json({ error: 'Перевірте дані.' }, { status: 400 })
  }

  const field = (key: string, max: number) => typeof payload[key] === 'string' ? (payload[key] as string).trim().replace(/\s+/g, ' ').slice(0, max) : ''
  const name = field('name', 120)
  const email = field('email', 254).toLowerCase()
  const password = typeof payload.password === 'string' ? payload.password : ''
  const phone = field('phone', 33)
  const phoneDigits = phone.replace(/\D/g, '')
  const city = field('city', 120)
  const about = typeof payload.about === 'string' ? payload.about.trim().slice(0, 1000) : ''
  if (name.length < 2) return NextResponse.json({ error: 'Вкажіть, як до вас звертатися.' }, { status: 400 })
  if (!email || !EMAIL_PATTERN.test(email)) return NextResponse.json({ error: 'Перевірте email.' }, { status: 400 })
  if (phone.length > 32 || !/^\+?[\d\s()-]+$/.test(phone) || phoneDigits.length < 9 || phoneDigits.length > 15) {
    return NextResponse.json({ error: 'Перевірте номер телефону, наприклад +380 67 123 45 67.' }, { status: 400 })
  }
  if (password.length < 8 || password.length > 256) return NextResponse.json({ error: 'Пароль має бути не коротшим за 8 символів.' }, { status: 400 })

  const env = getSupabaseEnv()
  if (!env) return NextResponse.json({ error: 'Авторизація ще не налаштована на сервері.' }, { status: 503 })

  const siteUrl = getSiteUrl(new URL(request.url))
  try {
    const response = await fetch(`${env.url}/auth/v1/signup?redirect_to=${encodeURIComponent(`${siteUrl}/login`)}`, {
      method: 'POST',
      headers: { apikey: env.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, data: { full_name: name, phone, city, about } }),
      cache: 'no-store',
    })
    const data = await response.json().catch(() => ({})) as SupabaseSession & { error_code?: string; code?: string | number; msg?: string }

    if (!response.ok) {
      const code = String(data.error_code ?? data.code ?? '')
      if (code === 'user_already_exists' || code === 'email_exists') {
        return NextResponse.json({ error: 'Акаунт з цим email уже є. Увійдіть з паролем або через Google.' }, { status: 409 })
      }
      if (code === 'weak_password') return NextResponse.json({ error: 'Пароль занадто простий. Додайте цифри або інші символи.' }, { status: 400 })
      if (code === 'signup_disabled' || code === 'email_provider_disabled') {
        return NextResponse.json({ error: 'Реєстрація за email зараз вимкнена. Увійдіть через Google або зверніться до студії.' }, { status: 403 })
      }
      if (code.includes('rate_limit')) return NextResponse.json({ error: 'Забагато спроб. Спробуйте трохи пізніше.' }, { status: 429 })
      if (code === 'email_address_invalid') return NextResponse.json({ error: 'Цей email не приймається. Перевірте адресу.' }, { status: 400 })
      return NextResponse.json({ error: 'Не вдалося зареєструватися. Спробуйте пізніше або зверніться до студії.' }, { status: 400 })
    }

    // Email confirmation is on: Supabase sent a letter and returned no session.
    if (!data.access_token) return NextResponse.json({ ok: true, needsConfirmation: true })

    await recordLoginEvent(data.access_token, 'password')
    const result = NextResponse.json({ ok: true })
    setSessionCookies(result, data, siteUrl.startsWith('https://'))
    return result
  } catch {
    return NextResponse.json({ error: 'Сервіс авторизації тимчасово недоступний.' }, { status: 502 })
  }
}
