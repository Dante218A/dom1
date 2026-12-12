'use client'

import { useState, type FormEvent } from 'react'
import { Check } from 'lucide-react'

type SubmissionStatus = 'success' | 'error' | ''

/** Short on purpose: a name and a phone are enough to call back, the rest is discussed in person. */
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
    <form className="ask-form" onSubmit={handleSubmit}>
      <label className="ask-field">
        <span>Як до вас звертатись</span>
        <input name="name" autoComplete="name" placeholder="Ваше ім’я" maxLength={100} required />
      </label>
      <label className="ask-field">
        <span>Телефон</span>
        <input name="phone" type="tel" autoComplete="tel" placeholder="+380" maxLength={40} required />
      </label>
      <label className="form-honeypot" aria-hidden="true">
        Не заповнюйте це поле
        <input name="website" tabIndex={-1} autoComplete="off" />
      </label>
      <button className="ask-submit" type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Надсилаємо…' : 'Надіслати заявку'}
      </button>
      {notice && (
        <p className={`ask-notice ask-notice--${status}`} role="status">
          {status === 'success' && <Check aria-hidden="true" />}
          {notice}
        </p>
      )}
      <p className="ask-privacy">Натискаючи кнопку, ви погоджуєтесь на обробку контактних даних для зв’язку з вами.</p>
    </form>
  )
}
