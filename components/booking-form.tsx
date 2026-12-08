'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { ArrowUpRight, Check, MapPin, Video } from 'lucide-react'

type MeetingFormat = 'online' | 'offline'
type SubmissionStatus = 'success' | 'error' | ''

const timeOptions = ['10:00', '11:30', '13:00', '14:30', '16:00']

/** Short consultation booking form: contacts, meeting format, preferred date and time. */
export function BookingForm() {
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
    const part = (type: string) => parts.find((item) => item.type === type)?.value
    setMinimumDate(`${part('year')}-${part('month')}-${part('day')}`)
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
        throw new Error(typeof result.error === 'string' ? result.error : 'Не вдалося надіслати заявку. Спробуйте ще раз.')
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
    <form className="consultation-form booking-card-form" onSubmit={handleSubmit}>
      <p className="form-heading">Оберіть зручний час</p>
      <div className="form-row">
        <label className="form-field">
          <span>Як до вас звертатись <i>*</i></span>
          <input name="name" autoComplete="name" placeholder="Ваше ім’я" maxLength={100} required />
        </label>
        <label className="form-field">
          <span>Телефон <i>*</i></span>
          <input name="phone" type="tel" autoComplete="tel" placeholder="+380" maxLength={40} required />
        </label>
      </div>

      <fieldset className="booking-pills">
        <legend>Формат консультації <i>*</i></legend>
        <label className={meetingFormat === 'online' ? 'is-selected' : ''}>
          <input type="radio" name="meetingFormat" value="online" checked={meetingFormat === 'online'} onChange={() => setMeetingFormat('online')} />
          <Video aria-hidden="true" />
          <span><strong>Онлайн</strong><small>Відеозустріч</small></span>
        </label>
        <label className={meetingFormat === 'offline' ? 'is-selected' : ''}>
          <input type="radio" name="meetingFormat" value="offline" checked={meetingFormat === 'offline'} onChange={() => setMeetingFormat('offline')} />
          <MapPin aria-hidden="true" />
          <span><strong>У студії</strong><small>Одеса</small></span>
        </label>
      </fieldset>

      <div className="form-row">
        <label className="form-field">
          <span>Бажана дата <i>*</i></span>
          <input name="bookingDate" type="date" min={minimumDate || undefined} required />
        </label>
        <label className="form-field">
          <span>Бажаний час <i>*</i></span>
          <select name="bookingTime" defaultValue="" required>
            <option value="" disabled>Оберіть час</option>
            {timeOptions.map((time) => <option key={time} value={time}>{time}</option>)}
          </select>
        </label>
      </div>

      <label className="form-field">
        <span>Коротко про ваш проєкт</span>
        <textarea name="message" rows={2} maxLength={3000} placeholder="Місто, площа або питання, які хочете обговорити" />
      </label>

      <label className="booking-honeypot" aria-hidden="true">
        Не заповнюйте це поле
        <input name="website" tabIndex={-1} autoComplete="off" />
      </label>

      <button className="submit-button" type="submit" disabled={isSubmitting}>
        <span>{isSubmitting ? 'Надсилаємо…' : 'Записатися на консультацію'}</span>
        <ArrowUpRight aria-hidden="true" />
      </button>
      <p className="form-privacy">Час за Києвом. Ми окремо підтвердимо зустріч телефоном або в месенджері.</p>
      {notice && (
        <p className={`form-notice form-notice--${status}`} role="status">
          {status === 'success' && <Check aria-hidden="true" />}
          {notice}
        </p>
      )}
    </form>
  )
}
