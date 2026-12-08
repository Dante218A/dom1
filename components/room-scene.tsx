'use client'

import { useEffect, useRef, useState } from 'react'

const STAGES = {
  empty: '/images/scene/stage-1.jpg',
  furniture: '/images/scene/stage-3.jpg',
  lamp: '/images/scene/stage-4.jpg',
  full: '/images/scene/stage-5.jpg',
}

const steps: { title: string; text: string; pin?: { x: number; y: number; label: string } }[] = [
  { title: 'Порожній простір', text: 'Голі стіни, підлога і ваші побажання — з цього все починається.' },
  { title: 'Світло', text: 'Відкриваємо вікна — денне світло стає головним матеріалом.', pin: { x: 40, y: 36, label: 'Вікна' } },
  { title: 'Меблі', text: 'Диван, крісла, столик, пуфи й килим — планування під ваш ритм.', pin: { x: 36, y: 63, label: 'Диван і крісла' } },
  { title: 'Освітлення', text: 'Латунний торшер дає теплий сценарій світла на вечір.', pin: { x: 62.4, y: 49, label: 'Торшер' } },
  { title: 'Деталі', text: 'Рослини, подушки, кераміка — те, що робить простір вашим.', pin: { x: 79, y: 45, label: 'Рослини і декор' } },
  { title: 'Затишок', text: 'Усе разом — дім, у якому хочеться залишитися.' },
]

const FINAL = steps.length - 1

export function RoomScene() {
  const sectionRef = useRef<HTMLElement>(null)
  const [step, setStep] = useState(0)

  useEffect(() => {
    const section = sectionRef.current
    if (!section) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      section.style.setProperty('--p', '1')
      setStep(FINAL)
      return
    }

    let frame = 0
    const update = () => {
      frame = 0
      const rect = section.getBoundingClientRect()
      const travel = rect.height - window.innerHeight
      const p = travel > 0 ? Math.min(1, Math.max(0, -rect.top / travel)) : 1
      section.style.setProperty('--p', p.toFixed(4))
      setStep(Math.min(FINAL, Math.floor(p * steps.length)))
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      const x = (event.clientX / window.innerWidth) * 2 - 1
      const y = (event.clientY / window.innerHeight) * 2 - 1
      section.style.setProperty('--mx', x.toFixed(3))
      section.style.setProperty('--my', y.toFixed(3))
    }

    update()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    section.addEventListener('pointermove', onPointer)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      section.removeEventListener('pointermove', onPointer)
    }
  }, [])

  return (
    <section ref={sectionRef} className="room-scene" aria-labelledby="room-scene-title">
      <div className="room-scene-sticky">
        <div className="room-scene-copy">
          <p className="eyebrow section-kicker">Як народжується інтер’єр</p>
          <h2 id="room-scene-title">Від порожніх стін — до <em>дому</em></h2>
          <ol className="room-scene-steps">
            {steps.map((item, index) => (
              <li key={item.title} className={index === step ? 'is-active' : index < step ? 'is-done' : undefined}>
                <span>{String(index + 1).padStart(2, '0')}</span>
                <div>
                  <strong>{item.title}</strong>
                  <p><span>{item.text}</span></p>
                </div>
              </li>
            ))}
          </ol>
          <div className="room-scene-progress" aria-hidden="true"><span /></div>
        </div>

        <div className="room-scene-stage" data-step={step}>
          <div className="room-scene-canvas">
            <div className="room-scene-zoom">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className={step === 0 ? 'room-scene-base is-dim' : 'room-scene-base'}
                src={STAGES.empty}
                alt="Вітальня, що поступово наповнюється: від голих стін до готового інтер’єру з диваном, кріслами, торшером і рослинами"
                width={1776}
                height={896}
              />
              <div className={step >= 1 ? 'room-scene-sun is-on' : 'room-scene-sun'} aria-hidden="true" />
              {([
                [STAGES.furniture, 2],
                [STAGES.lamp, 3],
                [STAGES.full, 4],
              ] as const).map(([src, from]) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={src} className={step >= from ? 'room-scene-layer is-on' : 'room-scene-layer'} src={src} alt="" aria-hidden="true" width={1776} height={896} />
              ))}
              <div className={step >= 3 ? 'room-scene-glow is-on' : 'room-scene-glow'} aria-hidden="true" />
              <div className={step >= FINAL ? 'room-scene-warm is-on' : 'room-scene-warm'} aria-hidden="true" />
              {steps.map((item, index) =>
                item.pin ? (
                  <span
                    key={item.title}
                    className={index === step ? 'room-scene-pin is-active' : index < step ? 'room-scene-pin is-done' : 'room-scene-pin'}
                    style={{ left: `${item.pin.x}%`, top: `${item.pin.y}%` }}
                    aria-hidden="true"
                  >
                    <i />
                    <b>{item.pin.label}</b>
                  </span>
                ) : null,
              )}
            </div>
          </div>
          <div className="room-scene-caption" aria-live="polite">
            <span>{String(step + 1).padStart(2, '0')} / {String(steps.length).padStart(2, '0')}</span>
            <strong key={step}>{steps[step].title}</strong>
          </div>
        </div>
      </div>
    </section>
  )
}
