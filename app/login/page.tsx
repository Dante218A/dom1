'use client'

import { useEffect, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { ArrowLeft, LockKeyhole, LoaderCircle, ShieldCheck } from 'lucide-react'

const authMessages: Record<string, string> = {
  invalid_invite: 'Посилання запрошення неповне або недійсне. Попросіть студію надіслати нове.',
  auth_not_configured: 'Авторизація ще не налаштована на сервері. Повідомте адміністратора.',
  invite_expired: 'Термін дії запрошення минув. Попросіть студію надіслати нове.',
  invalid_session: 'Не вдалося підтвердити запрошення. Спробуйте відкрити лист ще раз.',
  auth_unavailable: 'Сервіс авторизації тимчасово недоступний. Спробуйте пізніше.',
  session_expired: 'Сесія завершилась. Увійдіть ще раз.',
  no_profile: 'Пароль прийнято, але для цього акаунта ще не налаштовано профіль доступу. Зверніться до адміністратора студії.',
  google_failed: 'Не вдалося увійти через Google. Спробуйте ще раз.',
  google_cancelled: 'Вхід через Google скасовано.',
  google_no_account: 'Не вдалося створити кабінет для цього Google-акаунта. Спробуйте пізніше або зверніться до студії.',
  profile_unavailable: 'Пароль прийнято, але не вдалося прочитати профіль доступу (база даних ще не налаштована). Зверніться до адміністратора студії.',
}

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get('error')
    if (code && authMessages[code]) setError(authMessages[code])
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      const result = await response.json() as { error?: string }
      if (!response.ok) {
        setError(result.error || 'Не вдалося увійти. Спробуйте ще раз.')
        return
      }
      window.location.assign('/admin')
    } catch {
      setError('Не вдалося зв’язатися із сервером. Спробуйте пізніше.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link href="/" className="auth-back"><ArrowLeft size={16}/> На головну</Link>
        <div className="auth-mark"><LockKeyhole size={22}/></div>
        <p className="auth-eyebrow">HUGE WORLD OF DESIGN · PRIVATE ACCESS</p>
        <h1>Особистий<br/><em>простір.</em></h1>
        <p className="auth-intro">Увійдіть через Google, щоб відкрити свій особистий кабінет. Якщо студія надіслала вам запрошення, можна увійти з email і паролем.</p>
        <a className="auth-google" href="/auth/google">
          <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true">
            <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/>
            <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
            <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/>
          </svg>
          Увійти через Google
        </a>
        <div className="auth-divider"><span>або з email і паролем</span></div>
        <form className="auth-form" onSubmit={handleSubmit}>
          <label>Email<input type="email" autoComplete="username" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com"/></label>
          <label>Пароль<input type="password" autoComplete="current-password" required minLength={8} maxLength={256} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Ваш пароль"/></label>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button type="submit" disabled={loading}>{loading ? <><LoaderCircle className="auth-spinner" size={16}/> Перевіряємо…</> : <>Увійти <span>→</span></>}</button>
        </form>
        <div className="auth-note"><ShieldCheck size={16}/><span>Під час першого входу через Google кабінет створюється автоматично. Ваш проєкт у ньому з’явиться, коли його додасть студія.</span></div>
      </section>
    </main>
  )
}
