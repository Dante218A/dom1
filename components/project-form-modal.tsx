'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { CalendarDays, Check, Mail, Phone, Video, X } from 'lucide-react'
import { ConsultationForm } from '@/components/consultation-form'
import { BookingForm } from '@/components/booking-form'
import { STUDIO_PHONE, STUDIO_PHONE_HREF } from '@/lib/site-pages'

export type RequestKind = 'project' | 'booking'

/** Links and buttons that open a request card in a pop-up instead of leaving the page. */
const TRIGGERS: { kind: RequestKind; selector: string }[] = [
  { kind: 'booking', selector: 'a[href="/booking"], [data-booking-form]' },
  { kind: 'project', selector: 'a[href="#contact"], a[href="/#contact"], [data-project-form]' },
]

const copy: Record<RequestKind, { kicker: string; title: ReactNode; text: string }> = {
  project: {
    kicker: 'Обговорити проєкт',
    title: <>Розкажіть про <em>ваш простір</em></>,
    text: 'Залиште контакти — ми зв’яжемося протягом робочого дня та домовимось про першу зустріч.',
  },
  booking: {
    kicker: 'Запис на консультацію',
    title: <>Почнемо з <em>розмови</em></>,
    text: 'Оберіть зручні дату, час і формат — ми зв’яжемося й особисто підтвердимо зустріч.',
  },
}

/** The dark-and-light request card: a short pitch on the left, the form on the right. */
export function RequestCard({ kind, onClose, formKey = 0 }: { kind: RequestKind; onClose?: () => void; formKey?: number }) {
  const text = copy[kind]
  return (
    <div className="project-modal-card">
      {onClose && (
        <button type="button" className="project-modal-close" onClick={onClose} aria-label="Закрити форму">
          <X aria-hidden="true" />
        </button>
      )}
      <div className="project-modal-side">
        <p className="eyebrow">{text.kicker}</p>
        <h2 id={onClose ? 'project-modal-title' : undefined}>{text.title}</h2>
        <p>{text.text}</p>
        {kind === 'booking' ? (
          <ul>
            <li><CalendarDays aria-hidden="true" /><span>Зручна для вас дата</span></li>
            <li><Video aria-hidden="true" /><span>Онлайн або в студії в Одесі</span></li>
            <li><Check aria-hidden="true" /><span>Особисте підтвердження зустрічі</span></li>
          </ul>
        ) : (
          <ul>
            <li><Phone aria-hidden="true" /><a href={STUDIO_PHONE_HREF}>{STUDIO_PHONE}</a></li>
            <li><Mail aria-hidden="true" /><a href="mailto:hello@hugeworld.design">hello@hugeworld.design</a></li>
          </ul>
        )}
      </div>
      <div className="project-modal-form">
        {kind === 'booking' ? <BookingForm key={formKey} /> : <ConsultationForm key={formKey} />}
      </div>
    </div>
  )
}

export function ProjectFormModal() {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [kind, setKind] = useState<RequestKind>('project')
  const [formKey, setFormKey] = useState(0)

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return
      const target = event.target as Element | null
      const dialog = dialogRef.current
      if (!target || !dialog) return
      const match = TRIGGERS.find((trigger) => target.closest(trigger.selector))
      if (!match || dialog.contains(target)) return
      event.preventDefault()
      event.stopPropagation()
      setKind(match.kind)
      setFormKey((key) => key + 1)
      if (!dialog.open) dialog.showModal()
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [])

  const close = () => dialogRef.current?.close()

  return (
    <dialog
      ref={dialogRef}
      className="project-modal"
      aria-labelledby="project-modal-title"
      onClick={(event) => {
        // A click on the dimmed area outside the card closes the pop-up.
        if (event.target === event.currentTarget) close()
      }}
    >
      <RequestCard kind={kind} onClose={close} formKey={formKey} />
    </dialog>
  )
}
