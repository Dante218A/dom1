'use client'

import Image from 'next/image'
import { useEffect, useRef, useState, type CSSProperties } from 'react'

const steps = [
  {
    title: 'Порожній простір',
    text: 'Усе починається з тиші: стіни, вікно і ваші побажання.',
    src: '/images/scene/scene-1.jpg',
    alt: 'Світла порожня кімната з дерев’яною підлогою та великим вікном',
  },
  {
    title: 'Світло',
    text: 'Дивимось, як сонце проходить кімнатою протягом дня.',
    src: '/images/scene/scene-2.jpg',
    alt: 'Сонячна вітальня з легкими шторами, кріслами та рослинами',
  },
  {
    title: 'Меблі',
    text: 'Планування під ваш ритм: де відпочивати, де збиратися разом.',
    src: '/images/scene/scene-3.jpg',
    alt: 'Вітальня з кремовим диваном і дерев’яними панелями на стіні',
  },
  {
    title: 'Освітлення',
    text: 'Теплі сценарії світла для довгих вечорів.',
    src: '/images/scene/scene-4.jpg',
    alt: 'Вечірня вітальня з торшером і теплим світлом',
  },
  {
    title: 'Деталі',
    text: 'Рослини, кераміка, фактури — те, що робить простір вашим.',
    src: '/images/scene/scene-5.jpg',
    alt: 'Їдальня з овальним столом, вазами та живою рослиною',
  },
  {
    title: 'Затишок',
    text: 'Дім, у якому хочеться залишитися.',
    src: '/images/scene/scene-6.jpg',
    alt: 'Затишна спальня з картинами на стіні та м’яким текстилем',
  },
]

export function RoomScene() {
  const sectionRef = useRef<HTMLElement>(null)
  const [step, setStep] = useState(0)

  useEffect(() => {
    const section = sectionRef.current
    if (!section) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      section.style.setProperty('--p', '1')
      setStep(steps.length - 1)
      return
    }

    let frame = 0
    const update = () => {
      frame = 0
      const rect = section.getBoundingClientRect()
      const travel = rect.height - window.innerHeight
      const p = travel > 0 ? Math.min(1, Math.max(0, -rect.top / travel)) : 1
      section.style.setProperty('--p', p.toFixed(4))
      setStep(Math.min(steps.length - 1, Math.floor(p * steps.length)))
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

        <div className="room-scene-stage">
          {steps.map((item, index) => (
            <figure
              key={item.src}
              className={index <= step ? 'room-scene-photo is-shown' : 'room-scene-photo'}
              style={{ '--i': index } as CSSProperties}
              aria-hidden={index !== step}
            >
              <Image
                src={item.src}
                alt={item.alt}
                fill
                sizes="(max-width: 900px) 92vw, 60vw"
                priority={index === 0}
              />
            </figure>
          ))}
          <div className="room-scene-caption" aria-live="polite">
            <span>{String(step + 1).padStart(2, '0')} / {String(steps.length).padStart(2, '0')}</span>
            <strong key={step}>{steps[step].title}</strong>
          </div>
        </div>
      </div>
    </section>
  )
}
