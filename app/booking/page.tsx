'use client'

import { useEffect, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { ArrowRight, ArrowUpRight, CalendarDays, Check, Clock3, MapPin, Video } from 'lucide-react'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'

type MeetingFormat = 'online' | 'offline'
type SubmissionStatus = 'success' | 'error' | ''

const timeOptions = ['10:00', '11:30', '13:00', '14:30', '16:00']

export default function BookingPage() {
  const [minimumDate, setMinimumDate] = useState('')
  const [meetingFormat, setMeetingFormat] = useState<MeetingFormat>('online')
  const [status, setStatus] = useState<SubmissionStatus>('')
  const [notice, setNotice] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Kyiv',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date())
    setMinimumDate(
      \`\${parts.find((part) => part.type === 'year')?.value}-\${parts.find((part) => part.type === 'month')?.value}-\${parts.find((part) => part.type === 'day')?.value}\`,
    )
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSubmitting) return

    const form = event.currentTarget
    const data = new FormData(form)
    const payload = {
      name: String(data.get('name') ?? '').trim(),
      phone: String(data.get('phone') ?? '').trim(),
      email: String(data.get('email') ?? '').trim(),
      projectType: String(data.get('projectType') ?? '').trim(),
      bookingDate: String(data.get('bookingDate') ?? ''),
      bookingTime: String(data.get('bookingTime') ?? ''),
      meetingFormat,
      message: String(data.get('message') ?? '').trim(),
      website: String(data.get('website') ?? '').trim(),
    }

    setIsSubmitting(true)
    setNotice('')
    setStatus('')

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(
          typeof result.error === 'string'
            ? result.error
            : 'Не вдалося надіслати заявку. Спробуйте ще раз.',
        )
      }

      form.reset()
      setMeetingFormat('online')
      setStatus('success')
      setNotice('Дякуємо! Заявку надіслано. Ми зв’яжемося з вами, щоб підтвердити дату й час консультації.')
    } catch (error) {
      setStatus('error')
      setNotice(error instanceof Error ? error.message : 'Сталася помилка. Спробуйте ще раз.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main>
      <SiteHeader />
      <section className="section-shell booking-page">
        <nav className="breadcrumbs" aria-label="Навігаційний ланцюжок">
          <Link href="/">Головна</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Запис на консультацію</span>
        </nav>

        <header className="booking-hero">
          <div>
            <p className="eyebrow"><span className="eyebrow-dot" /> Перша розмова · Без зобов’язань</p>
            <h1>Почнемо з <em>розмови.</em></h1>
            <p className="booking-lead">
              Розкажіть нам про свій простір, оберіть зручні дату та час. Ми зв’яжемося з вами й особисто підтвердимо зустріч.
            </p>
          </div>
          <aside className="booking-aside">
            <span className="booking-aside-index">01 / Знайомство</span>
            <p>Допоможемо визначити напрям, відповімо на перші запитання та підкажемо наступні кроки для вашого проєкту.</p>
            <div><Clock3 aria-hidden="true" /> Пн — Пт · 10:00–18:00</div>
          </aside>
        </header>

        <div className="booking-layout">
          <div className="booking-form-panel">
            <div className="booking-form-heading">
              <span>02 / Деталі зустрічі</span>
              <h2>Заповніть коротку форму</h2>
              <p>Поля з позначкою * обов’язкові для заповнення.</p>
            </div>

            <form className="booking-form" onSubmit={handleSubmit}>
              <div className="booking-fields-grid">
                <label className="booking-field">
                  <span>Ваше ім’я <i>*</i></span>
                  <input name="name" autoComplete="name" placeholder="Як до вас звертатися" maxLength={100} required />
                </label>
                <label className="booking-field">
                  <span>Телефон <i>*</i></span>
                  <input name="phone" type="tel" autoComplete="tel" placeholder="+380" maxLength={40} required />
                </label>
                <label className="booking-field booking-field--full">
                  <span>Email</span>
                  <input name="email" type="email" autoComplete="email" placeholder="name@email.com" maxLength={254} />
                </label>
                <label className="booking-field booking-field--full">
                  <span>Що плануємо?</span>
                  <select name="projectType" defaultValue="">
                    <option value="">Оберіть напрям консультації</option>
                    <option value="Дизайн інтер’єру квартири">Дизайн інтер’єру квартири</option>
                    <option value="Дизайн приватного будинку">Дизайн приватного будинку</option>
                    <option value="Дизайн комерційного простору">Дизайн комерційного простору</option>
                    <option value="Планування та перепланування">Планування та перепланування</option>
                    <option value="Інше / поки не визначився">Інше / поки не визначився</option>
                  </select>
                </label>
              </div>

              <fieldset className="booking-format">
                <legend>Формат консультації <i>*</i></legend>
                <div className="booking-format-options">
                  <label className={meetingFormat === 'online' ? 'is-selected' : ''}>
                    <input type="radio" name="meetingFormat" value="online" checked={meetingFormat === 'online'} onChange={() => setMeetingFormat('online')} />
                    <Video aria-hidden="true" />
                    <span><strong>Онлайн</strong><small>Відеозустріч</small></span>
                  </label>
                  <label className={meetingFormat === 'offline' ? 'is-selected' : ''}>
                    <input type="radio" name="meetingFormat" value="offline" checked={meetingFormat === 'offline'} onChange={() => setMeetingFormat('offline')} />
                    <MapPin aria-hidden="true" />
                    <span><strong>Особиста зустріч</strong><small>В Одесі, у студії</small></span>
                  </label>
                </div>
              </fieldset>

              <div className="booking-fields-grid booking-date-grid">
                <label className="booking-field">
                  <span><CalendarDays aria-hidden="true" /> Бажана дата <i>*</i></span>
                  <input name="bookingDate" type="date" min={minimumDate || undefined} required />
                </label>
                <label className="booking-field">
                  <span><Clock3 aria-hidden="true" /> Бажаний час <i>*</i></span>
                  <select name="bookingTime" defaultValue="" required>
                    <option value="" disabled>Оберіть час</option>
                    {timeOptions.map((time) => <option key={time} value={time}>{time}</option>)}
                  </select>
                </label>
              </div>
              <p className="booking-time-note">Час указано за Києвом. Це побажання щодо зустрічі — ми окремо підтвердимо доступність.</p>

              <label className="booking-field booking-message">
                <span>Коротко про ваш проєкт</span>
                <textarea name="message" rows={3} maxLength={3000} placeholder="Місто, площа, стадія ремонту або питання, які хочете обговорити…" />
              </label>

              <label className="booking-honeypot" aria-hidden="true">
                Не заповнюйте це поле
                <input name="website" tabIndex={-1} autoComplete="off" />
              </label>

              <button className="booking-submit" type="submit" disabled={isSubmitting}>
                <span>{isSubmitting ? 'Надсилаємо заявку…' : 'Надіслати запит на консультацію'}</span>
                <ArrowUpRight aria-hidden="true" />
              </button>
              <p className="booking-privacy">Надсилаючи форму, ви погоджуєтесь на обробку контактних даних для зв’язку щодо консультації.</p>
              {notice && (
                <p className={\`booking-notice booking-notice--\${status}\`} role="status">
                  {status === 'success' && <Check aria-hidden="true" />}
                  {notice}
                </p>
              )}
            </form>
          </div>

          <aside className="booking-sidebar">
            <div className="booking-sidebar-top">
              <span>huge world of design</span>
              <h2>Ваші ідеї заслуговують на простір.</h2>
              <p>Перша консультація — це можливість познайомитися, обговорити завдання та зрозуміти, як ми можемо допомогти.</p>
            </div>
            <div className="booking-sidebar-bottom">
              <div><CalendarDays aria-hidden="true" /><span><strong>Зручна дата</strong><small>Запропонуйте день, який підходить вам</small></span></div>
              <div><Video aria-hidden="true" /><span><strong>Два формати</strong><small>Онлайн або особиста зустріч в Одесі</small></span></div>
              <div><Check aria-hidden="true" /><span><strong>Особисте підтвердження</strong><small>Ми зв’яжемося з вами перед зустріччю</small></span></div>
            </div>
            <Link href="/#contact" className="booking-contact-link">Є питання? Напишіть нам <ArrowRight aria-hidden="true" /></Link>
          </aside>
        </div>
      </section>
      <SiteFooter />
    </main>
  )
}
