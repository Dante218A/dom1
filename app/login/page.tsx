'use client'

import { useEffect, useState, type FormEvent } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowLeft, LoaderCircle, MailCheck } from 'lucide-react'

const authMessages: Record<string, string> = {
  invalid_invite: 'Посилання запрошення неповне або недійсне. Попросіть студію надіслати нове.',
  auth_not_configured: 'Авторизація ще не налаштована на сервері. Повідомте адміністратора.',
  invite_expired: 'Термін дії посилання минув. Спробуйте ще раз або зверніться до студії.',
  invalid_session: 'Не вдалося підтвердити посилання. Спробуйте відкрити лист ще раз.',
  auth_unavailable: 'Сервіс авторизації тимчасово недоступний. Спробуйте пізніше.',
  session_expired: 'Сесія завершилась. Увійдіть ще раз.',
  no_profile: 'Пароль прийнято, але для цього акаунта ще не налаштовано профіль доступу. Зверніться до адміністратора студії.',
  google_failed: 'Не вдалося увійти через Google. Спробуйте ще раз.',
  google_cancelled: 'Вхід через Google скасовано.',
  google_no_account: 'Не вдалося створити кабінет для цього Google-акаунта. Спробуйте пізніше або зверніться до студії.',
  profile_unavailable: 'Пароль прийнято, але не вдалося прочитати профіль доступу (база даних ще не налаштована). Зверніться до адміністратора студії.',
}

type Mode = 'login' | 'signup'

export default function LoginPage() {
  const [mode, setMode] = useState<Mode>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [city, setCity] = useState('')
  const [about, setAbout] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [sentTo, setSentTo] = useState('')
  // Set when the page is opened from the studio's personal access link.
  const [invited, setInvited] = useState(false)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const code = params.get('error')
    if (code && authMessages[code]) setError(authMessages[code])
    if (params.get('mode') === 'signup') setMode('signup')
    const invite = params.get('invite')
    if (invite) {
      setMode('signup')
      fetch(`/api/invite?token=${encodeURIComponent(invite)}`)
        .then(async (response) => {
          const data = await response.json().catch(() => ({})) as { name?: string; email?: string | null; phone?: string | null; error?: string }
          if (!response.ok) { setMode('login'); setError(data.error || 'Посилання недійсне.'); return }
          setInvited(true)
          if (data.name) setName(data.name)
          if (data.email) setEmail(data.email)
          if (data.phone) setPhone(data.phone)
        })
        .catch(() => undefined)
    }
  }, [])

  function switchMode(next: Mode) {
    setMode(next)
    setError('')
    setSentTo('')
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      const signup = mode === 'signup'
      const response = await fetch(signup ? '/api/auth/signup' : '/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(signup ? { name, email, phone, city, about, password } : { email, password }),
      })
      const result = await response.json() as { error?: string; needsConfirmation?: boolean }
      if (!response.ok) {
        setError(result.error || (signup ? 'Не вдалося зареєструватися.' : 'Не вдалося увійти. Спробуйте ще раз.'))
        return
      }
      if (result.needsConfirmation) {
        setSentTo(email)
        return
      }
      window.location.assign(signup ? '/cabinet' : '/admin')
    } catch {
      setError('Не вдалося зв’язатися із сервером. Спробуйте пізніше.')
    } finally {
      setLoading(false)
    }
  }

  const signup = mode === 'signup'

  return (
    <main className="auth-page">
      <section className="ask-card is-auth">
        <div className="ask-art">
          <Image
            src="/images/request/table-evening.jpg"
            alt="Вечірня їдальня: круглий стіл під увімкненою лампою, за вікном сутінки"
            fill
            priority
            sizes="(max-width: 820px) 100vw, 720px"
          />
        </div>
        <div className="ask-copy">
        <Link href="/" className="auth-back"><ArrowLeft aria-hidden="true" /> На головну</Link>
        <h1>{invited && signup ? 'Ваш кабінет' : signup ? 'Створити кабінет' : 'Особистий простір'}</h1>
        <p className="ask-lead">
          {invited && signup
            ? `${name ? `${name.split(' ')[0]}, с` : 'С'}тудія вже додала ваш проєкт. Придумайте пароль — і одразу побачите етапи, фото, документи й платежі. Або увійдіть через Google з цією ж поштою.`
            : signup
            ? 'Зареєструйтесь за email або через Google. Ваш проєкт з’явиться в кабінеті, щойно студія його додасть.'
            : 'Увійдіть через Google або з email і паролем, щоб відкрити свій особистий кабінет.'}
        </p>

        <div className="auth-tabs" role="tablist" aria-label="Вхід або реєстрація">
          <button type="button" role="tab" aria-selected={!signup} className={!signup ? 'is-active' : ''} onClick={() => switchMode('login')}>Увійти</button>
          <button type="button" role="tab" aria-selected={signup} className={signup ? 'is-active' : ''} onClick={() => switchMode('signup')}>Зареєструватися</button>
        </div>

        <a className="auth-google" href="/auth/google">
          <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true">
            <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/>
            <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
            <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/>
          </svg>
          {signup ? 'Зареєструватися через Google' : 'Увійти через Google'}
        </a>
        <div className="auth-divider"><span>або з email і паролем</span></div>

        {sentTo ? (
          <div className="auth-sent" role="status">
            <MailCheck size={22}/>
            <div>
              <strong>Перевірте пошту</strong>
              <span>Ми надіслали лист на {sentTo}. Підтвердіть email за посиланням з листа, а потім увійдіть тут з email і паролем.</span>
            </div>
          </div>
        ) : (
          <form className="ask-form" onSubmit={handleSubmit}>
            {signup && (
              <>
                <label className="ask-field"><span>Як до вас звертатися</span><input autoComplete="name" required minLength={2} maxLength={120} value={name} onChange={(event) => setName(event.target.value)} placeholder="Олена"/></label>
                <label className="ask-field"><span>Телефон</span><input type="tel" autoComplete="tel" inputMode="tel" required maxLength={32} value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+380 67 123 45 67"/></label>
              </>
            )}
            <label className="ask-field is-wide"><span>Email</span><input type="email" autoComplete={signup ? 'email' : 'username'} required maxLength={254} readOnly={invited && signup} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com"/></label>
            <label className="ask-field is-wide"><span>Пароль</span><input type="password" autoComplete={signup ? 'new-password' : 'current-password'} required minLength={8} maxLength={256} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={signup ? 'Щонайменше 8 символів' : 'Ваш пароль'}/></label>
            {signup && (
              <>
                <label className="ask-field is-wide"><span>Звідки ви (необов’язково)</span><input autoComplete="address-level2" maxLength={120} value={city} onChange={(event) => setCity(event.target.value)} placeholder="Одеса, Аркадія"/></label>
                <label className="ask-field is-wide"><span>Кілька слів про себе (необов’язково)</span><textarea rows={3} maxLength={1000} value={about} onChange={(event) => setAbout(event.target.value)} placeholder="Наприклад: купили квартиру 70 м² у новобудові, хочемо світлий інтер’єр до літа"/></label>
              </>
            )}
            {error && <p className="ask-notice ask-notice--error" role="alert">{error}</p>}
            <button className="ask-submit" type="submit" disabled={loading}>
              {loading
                ? <><LoaderCircle className="auth-spinner" size={18} aria-hidden="true"/> {signup ? 'Створюємо…' : 'Перевіряємо…'}</>
                : (signup ? 'Створити кабінет' : 'Увійти')}
            </button>
          </form>
        )}

        <p className="auth-note">
          {signup
            ? 'Після реєстрації ви одразу потрапите в кабінет. Студія додасть ваш проєкт, і ви бачитимете етапи, документи й платежі.'
            : <>Ще немає кабінету? <button type="button" onClick={() => switchMode('signup')}>Зареєструйтесь</button></>}
        </p>
        </div>
      </section>
    </main>
  )
}
