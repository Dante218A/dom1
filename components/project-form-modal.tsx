'use client'

import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { ConsultationForm } from '@/components/consultation-form'
import { BookingForm } from '@/components/booking-form'
import { STUDIO_PHONE, STUDIO_PHONE_HREF } from '@/lib/site-pages'

export type RequestKind = 'project' | 'booking'

/** Links and buttons that open a request card in a pop-up instead of leaving the page. */
const TRIGGERS: { kind: RequestKind; selector: string }[] = [
  { kind: 'booking', selector: 'a[href="/booking"], [data-booking-form]' },
  { kind: 'project', selector: 'a[href="#contact"], a[href="/#contact"], [data-project-form]' },
]

const pictures: Record<RequestKind, { src: string; alt: string }> = {
  project: {
    src: '/images/request/room-evening.jpg',
    alt: 'Вечірня вітальня з увімкненим латунним торшером, диваном і шкіряними кріслами',
  },
  booking: {
    src: '/images/request/studio-evening.jpg',
    alt: 'Стіл у студії ввечері: латунна лампа, плани квартир, зразки тканин і каменю',
  },
}

/**
 * The request card: an evening scene painted from the studio's own photo, with the form over its dark side.
 * «Обговорити проєкт» asks only for a name and a phone, the booking also for a date, time and format.
 */
export function RequestCard({ kind, onClose, formKey = 0 }: { kind: RequestKind; onClose?: () => void; formKey?: number }) {
  const titleId = onClose ? 'project-modal-title' : undefined
  return (
    <div className={`ask-card is-${kind}`}>
      {onClose && (
        <button type="button" className="project-modal-close" onClick={onClose} aria-label="Закрити форму">
          <X aria-hidden="true" />
        </button>
      )}
      <div className="ask-art">
        <Image key={kind} {...pictures[kind]} fill sizes="(max-width: 820px) 100vw, 800px" />
      </div>
      {kind === 'booking' ? (
        <div className="ask-copy">
          <h2 id={titleId}>Почнемо з розмови</h2>
          <p className="ask-lead">Оберіть зручні дату, час і формат, а ми зв’яжемося й особисто підтвердимо зустріч.</p>
          <BookingForm key={formKey} />
        </div>
      ) : (
        <div className="ask-copy">
          <h2 id={titleId}>Розкажіть про ваш простір</h2>
          <p className="ask-lead">Залиште контакти, і ми зв’яжемося протягом робочого дня та домовимось про першу зустріч.</p>
          <ConsultationForm key={formKey} />
          <p className="ask-call">Або зателефонуйте: <a href={STUDIO_PHONE_HREF}>{STUDIO_PHONE}</a></p>
        </div>
      )}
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
