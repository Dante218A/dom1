'use client'

import { useState, type FormEvent } from 'react'
import { ArrowUpRight, Check } from 'lucide-react'

type SubmissionStatus = 'success' | 'error' | ''

export function ConsultationForm() {
  const [notice, setNotice] = useState('')
  const [status, setStatus] = useState<SubmissionStatus>('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSubmitting) return

    const form = event.currentTarget
    const formData = new FormData(form)
    const payload = {
      name: String(formData.get('name') ?? '').trim(),
      phone: String(formData.get('phone') ?? '').trim(),
      email: String(formData.get('email') ?? '').trim(),
      projectType: String(formData.get('projectType') ?? '').trim(),
      message: String(formData.get('message') ?? '').trim(),
      website: String(formData.get('website') ?? '').trim(),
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
            : 'Не вдалося надіслати заявку. Спробуйте ще раз або напишіть нам на hello@hugeworld.design.',
        )
      }

      form.reset()
      setStatus('success')
      setNotice('Дякуємо! Заявку надіслано. Ми зв’яжемося з вами найближчим часом.')
    } catch (error) {
      setStatus('error')
      setNotice(
        error instanceof Error
          ? error.message
          : 'Сталася помилка. Напишіть нам на hello@hugeworld.design.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form className="consultation-form" onSubmit={handleSubmit}>
      <p className="form-heading">Кілька слів про ваш проєкт</p>
      <label className="form-field">
        <span>Як до вас звертатись <i>*</i></span>
        <input name="name" autoComplete="name" placeholder="Ваше ім’я" maxLength={100} required />
      </label>
      <div className="form-row">
        <label className="form-field">
          <span>Телефон <i>*</i></span>
          <input name="phone" type="tel" autoComplete="tel" placeholder="+380" maxLength={40} required />
        </label>
        <label className="form-field">
          <span>Email</span>
          <input name="email" type="email" autoComplete="email" placeholder="name@email.com" maxLength={254} />
        </label>
      </div>
      <label className="form-field">
        <span>Що плануємо?</span>
        <select name="projectType" defaultValue="">
          <option value="" disabled>Оберіть тип проєкту</option>
          <option>Квартира</option>
          <option>Приватний будинок</option>
          <option>Комерційний простір</option>
          <option>Поки не визначились</option>
        </select>
      </label>
      <label className="form-field">
        <span>Коротко про ваш задум</span>
        <textarea name="message" rows={2} maxLength={3000} placeholder="Площа, місто, побажання — усе, що вже знаєте" />
      </label>
      <label className="form-honeypot" aria-hidden="true">
        Не заповнюйте це поле
        <input name="website" tabIndex={-1} autoComplete="off" />
      </label>
      <button className="submit-button" type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Надсилаємо…' : 'Надіслати заявку'}
        <ArrowUpRight aria-hidden="true" />
      </button>
      <p className="form-privacy">Натискаючи кнопку, ви погоджуєтесь на обробку контактних даних для зв’язку з вами.</p>
      {notice && (
        <p className={`form-notice form-notice--${status}`} role="status">
          {status === 'success' && <Check aria-hidden="true" />}
          {notice}
        </p>
      )}
    </form>
  )
}
