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
        <p className="auth-intro">Увійдіть за запрошенням студії, щоб перейти до свого робочого простору.</p>
        <form className="auth-form" onSubmit={handleSubmit}>
          <label>Email<input type="email" autoComplete="username" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com"/></label>
          <label>Пароль<input type="password" autoComplete="current-password" required minLength={8} maxLength={256} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Ваш пароль"/></label>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button type="submit" disabled={loading}>{loading ? <><LoaderCircle className="auth-spinner" size={16}/> Перевіряємо…</> : <>Увійти <span>→</span></>}</button>
        </form>
        <div className="auth-note"><ShieldCheck size={16}/><span>Доступ надає студія. Відкрита реєстрація вимкнена.</span></div>
      </section>
    </main>
  )
}
