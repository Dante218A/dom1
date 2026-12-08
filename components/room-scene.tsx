'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'

const PHOTO = '/images/scene/room.jpg'

/** Soft oval spot on the photo: centre x/y and radius x/y, all in % of the photo. */
type Spot = [number, number, number, number]

const steps: {
  title: string
  text: string
  spots?: Spot[]
  pin?: { x: number; y: number; label: string }
}[] = [
  {
    title: 'Порожній простір',
    text: 'Поки що лише ескіз: стіни, підлога і ваші побажання.',
  },
  {
    title: 'Світло',
    text: 'Відкриваємо вікна — денне світло стає головним матеріалом.',
    spots: [[52.6, 35.7, 31, 8], [91, 45, 12, 55], [60, 42, 18, 16]],
    pin: { x: 40, y: 35.7, label: 'Вікна' },
  },
  {
    title: 'Меблі',
    text: 'Диван, крісла, столик і килим — планування під ваш ритм.',
    spots: [[50, 69, 21, 12], [50, 81, 15, 12], [22.5, 74, 9, 15], [83, 77, 12, 17], [52, 86, 42, 9]],
    pin: { x: 38, y: 70, label: 'Диван і крісла' },
  },
  {
    title: 'Освітлення',
    text: 'Торшер дає теплий сценарій світла на вечір.',
    spots: [[62.4, 43.8, 4, 6.5], [69, 36, 7.5, 5.5], [74.8, 58, 2.2, 23]],
    pin: { x: 62.4, y: 49, label: 'Торшер' },
  },
  {
    title: 'Деталі',
    text: 'Рослини, подушки, кераміка — те, що робить простір вашим.',
    spots: [[29.9, 51.5, 5, 7.5], [22.7, 57.4, 4.5, 7.5], [49.7, 61, 18, 6.5], [46.6, 66, 4, 9.5], [78.8, 53, 4.5, 23], [95, 59, 6.5, 31], [27, 62.6, 2, 3.5]],
    pin: { x: 29.9, y: 44, label: 'Рослини' },
  },
  {
    title: 'Затишок',
    text: 'Усе разом — дім, у якому хочеться залишитися.',
  },
]

const FINAL = steps.length - 1

function spotMask(spots: Spot[]): CSSProperties {
  const mask = spots
    .map(([x, y, rx, ry]) => `radial-gradient(${rx}% ${ry}% at ${x}% ${y}%, #000 45%, transparent 100%)`)
    .join(', ')
  return { maskImage: mask, WebkitMaskImage: mask }
}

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
                className="room-scene-base"
                src={PHOTO}
                alt="Світла вітальня з сірим диваном, шкіряними кріслами, дерев’яним столиком, латунним торшером і рослинами біля великих вікон"
                width={2600}
                height={1371}
              />
              {steps.map((item, index) =>
                item.spots ? (
                  <div
                    key={item.title}
                    className={index <= step ? 'room-scene-layer is-on' : 'room-scene-layer'}
                    style={spotMask(item.spots)}
                    aria-hidden="true"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={PHOTO} alt="" width={2600} height={1371} />
                  </div>
                ) : null,
              )}
              <div className={step >= FINAL ? 'room-scene-layer is-on' : 'room-scene-layer'} aria-hidden="true">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={PHOTO} alt="" width={2600} height={1371} />
              </div>
              <div className={step >= 3 ? 'room-scene-glow is-on' : 'room-scene-glow'} aria-hidden="true" />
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
