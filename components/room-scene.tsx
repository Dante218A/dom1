'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'

const steps = [
  { title: 'Порожній простір', text: 'Усе починається з тиші: стіни, вікно і ваші побажання.' },
  { title: 'Світло', text: 'Дивимось, як сонце проходить кімнатою протягом дня.' },
  { title: 'Меблі', text: 'Планування під ваш ритм: де відпочивати, де збиратися разом.' },
  { title: 'Освітлення', text: 'Теплі сценарії світла для довгих вечорів.' },
  { title: 'Деталі', text: 'Рослини, мистецтво, фактури — те, що робить простір вашим.' },
  { title: 'Затишок', text: 'Дім, у якому хочеться залишитися.' },
]

/** Element that animates between scroll progress `s` and `s + l` (0..1). */
function el(s: number, l: number): CSSProperties {
  return { '--s': s, '--l': l } as CSSProperties
}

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
                  <p>{item.text}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="room-scene-progress" aria-hidden="true"><span /></div>
        </div>

        <div className="room-scene-stage" aria-hidden="true">
          <svg viewBox="0 0 800 520" role="presentation">
            <defs>
              <linearGradient id="room-sun" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="var(--gold)" stopOpacity="0.55" />
                <stop offset="1" stopColor="var(--gold)" stopOpacity="0" />
              </linearGradient>
              <radialGradient id="room-glow">
                <stop offset="0" stopColor="#ffd98a" stopOpacity="0.85" />
                <stop offset="1" stopColor="#ffd98a" stopOpacity="0" />
              </radialGradient>
            </defs>

            <g className="room-layer room-layer-back">
              <rect className="scene-el scene-fill room-warm" style={el(0.8, 0.12)} x="180" y="90" width="440" height="280" />
              <g className="scene-el scene-draw" style={el(0, 0.14)}>
                <rect pathLength={1} x="180" y="90" width="440" height="280" />
                <line pathLength={1} x1="0" y1="0" x2="180" y2="90" />
                <line pathLength={1} x1="800" y1="0" x2="620" y2="90" />
                <line pathLength={1} x1="0" y1="520" x2="180" y2="370" />
                <line pathLength={1} x1="800" y1="520" x2="620" y2="370" />
              </g>
              <g className="scene-el scene-draw" style={el(0.12, 0.1)}>
                <rect pathLength={1} x="410" y="135" width="130" height="160" />
                <line pathLength={1} x1="475" y1="135" x2="475" y2="295" />
                <line pathLength={1} x1="410" y1="205" x2="540" y2="205" />
              </g>
              <polygon className="scene-el scene-fade" style={el(0.2, 0.1)} points="410,295 540,295 620,470 380,470" fill="url(#room-sun)" />
              <g className="scene-el scene-drop" style={el(0.64, 0.08)}>
                <rect x="245" y="140" width="100" height="74" className="room-solid" />
                <polyline points="255,200 285,170 305,188 320,175 335,200" className="room-line-accent" />
                <circle cx="320" cy="158" r="7" className="room-dot" />
              </g>
            </g>

            <g className="room-layer room-layer-mid">
              <polygon className="scene-el scene-fade room-rug" style={el(0.3, 0.08)} points="225,420 565,420 615,488 175,488" />
              <g className="scene-el scene-slide-left" style={el(0.32, 0.12)}>
                <rect x="198" y="262" width="194" height="52" rx="16" className="room-solid" />
                <rect x="190" y="300" width="210" height="52" rx="12" className="room-solid" />
                <rect x="180" y="290" width="26" height="66" rx="10" className="room-solid" />
                <rect x="384" y="290" width="26" height="66" rx="10" className="room-solid" />
                <line x1="295" y1="304" x2="295" y2="350" className="room-line" />
                <line x1="200" y1="356" x2="196" y2="372" className="room-line" />
                <line x1="390" y1="356" x2="394" y2="372" className="room-line" />
                <rect x="222" y="276" width="40" height="30" rx="8" className="room-pillow" />
              </g>
              <g className="scene-el scene-rise" style={el(0.4, 0.08)}>
                <ellipse cx="320" cy="425" rx="70" ry="14" className="room-solid" />
                <line x1="275" y1="434" x2="270" y2="466" className="room-line" />
                <line x1="365" y1="434" x2="370" y2="466" className="room-line" />
                <circle cx="300" cy="416" r="6" className="room-dot" />
                <rect x="325" y="412" width="22" height="6" rx="2" className="room-line" />
              </g>
              <circle className="scene-el scene-fade" style={el(0.58, 0.06)} cx="585" cy="205" r="110" fill="url(#room-glow)" />
              <g className="scene-el scene-drop" style={el(0.5, 0.1)}>
                <line x1="585" y1="210" x2="585" y2="378" className="room-line" />
                <line x1="565" y1="380" x2="605" y2="380" className="room-line" />
                <polygon points="562,212 608,212 596,176 574,176" className="room-solid room-shade" />
              </g>
            </g>

            <g className="room-layer room-layer-front">
              <g className="scene-el scene-grow" style={el(0.68, 0.1)}>
                <path d="M118 430 C 100 390, 70 380, 62 350" className="room-leaf" />
                <path d="M120 430 C 125 380, 150 360, 168 330" className="room-leaf" />
                <path d="M119 430 C 112 395, 118 360, 112 320" className="room-leaf" />
                <path d="M62 350 q 18 2 24 22 q -20 -2 -24 -22z" className="room-leaf-fill" />
                <path d="M168 330 q -2 22 -22 28 q 4 -20 22 -28z" className="room-leaf-fill" />
                <path d="M112 320 q 12 14 4 34 q -12 -14 -4 -34z" className="room-leaf-fill" />
                <polygon points="92,428 146,428 138,480 100,480" className="room-solid" />
              </g>
            </g>
          </svg>
          <p className="room-scene-caption"><span>{steps[step].title}</span></p>
        </div>
      </div>
    </section>
  )
}
