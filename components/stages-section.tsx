'use client'

import Image from 'next/image'
import { useEffect, useRef, useState, type KeyboardEvent, type TouchEvent } from 'react'
import { ArrowLeft, ArrowRight, Check, Clock, FileCheck } from 'lucide-react'

type Stage = {
  title: string
  short: string
  duration: string
  result: string
  image: string
  alt: string
  steps: { title: string; text: string }[]
}

const stages: Stage[] = [
  {
    title: 'Знайомство, обміри та ТЗ',
    short: 'Обміри й бриф',
    duration: '1–3 дні',
    result: 'Обмірний план і заповнений бриф',
    image: '/images/stages/stage-1.png',
    alt: 'Дизайнер вимірює стіну лазерним далекоміром у порожній квартирі',
    steps: [
      { title: 'Зустріч на об’єкті', text: 'Знайомимось, обговорюємо задачі, оглядаємо приміщення.' },
      { title: 'Точні обміри', text: 'Заміряємо стіни, висоти, вікна й комунікації або робимо лазерне 3D-сканування.' },
      { title: 'Бриф', text: 'Ви описуєте спосіб життя, склад сім’ї, стиль, потрібну техніку та орієнтовний бюджет.' },
    ],
  },
  {
    title: 'Планувальне рішення',
    short: 'Зонування',
    duration: '5–7 днів',
    result: 'Затверджене планування з меблями',
    image: '/images/stages/stage-2.png',
    alt: 'Ескізи планувань квартири з варіантами розстановки меблів',
    steps: [
      { title: '2–4 варіанти', text: 'Пропонуємо кілька сценаріїв зонування та розстановки меблів.' },
      { title: 'Ергономіка', text: 'Перевіряємо проходи, відкривання дверей, місця для техніки та зберігання.' },
      { title: 'Погодження', text: 'Доопрацьовуємо обраний варіант і фіксуємо фінальне планування.' },
    ],
  },
  {
    title: 'Стильова концепція',
    short: 'Мудборди',
    duration: '5–7 днів',
    result: 'Мудборди для кожної кімнати',
    image: '/images/stages/stage-3.png',
    alt: 'Мудборд зі зразками тканин, каменю, дерева та фарби',
    steps: [
      { title: 'Референси', text: 'Збираємо приклади інтер’єрів, що передають ваш настрій.' },
      { title: 'Палітра й матеріали', text: 'Підбираємо кольори, текстури, камінь, дерево, тканини.' },
      { title: 'Мудборди', text: 'Збираємо концепцію по кожній кімнаті та погоджуємо її з вами.' },
    ],
  },
  {
    title: '3D-візуалізація',
    short: 'Візуалізація',
    duration: '2–4 тижні',
    result: 'Фотореалістичні ракурси всіх приміщень',
    image: '/images/stages/stage-4.png',
    alt: 'Фотореалістична візуалізація вітальні з бежевим диваном і травертиновим столиком',
    steps: [
      { title: '3D-модель', text: 'Будуємо точну модель простору з меблями та освітленням.' },
      { title: 'Ракурси', text: 'Готуємо фотореалістичні зображення кожної кімнати.' },
      { title: 'Правки', text: 'Коригуємо кольори й деталі, доки результат вам не сподобається.' },
    ],
  },
  {
    title: 'Робоча документація',
    short: 'Креслення',
    duration: '2–3 тижні',
    result: 'Альбом креслень для будівельників',
    image: '/images/stages/stage-5.png',
    alt: 'Альбом технічних креслень квартири з планами електрики та освітлення',
    steps: [
      { title: 'Будівельні плани', text: 'Плани демонтажу та монтажу перегородок, підлоги та стелі.' },
      { title: 'Інженерні схеми', text: 'Розетки, вимикачі, світильники, сантехніка, розкладка плитки.' },
      { title: 'Передача альбому', text: 'Видаємо готовий альбом і пояснюємо його вашій бригаді.' },
    ],
  },
]

const pad = (n: number) => String(n).padStart(2, '0')

/** How long each stage stays on screen before the next one plays in. */
const STAGE_MS = 7000

export function StagesSection({ kicker = '04 / Етапи роботи' }: { kicker?: string }) {
  const [active, setActive] = useState(0)
  const [prev, setPrev] = useState(0)
  const [dir, setDir] = useState<1 | -1>(1)
  const [hovered, setHovered] = useState(false)
  const [inView, setInView] = useState(false)
  const sectionRef = useRef<HTMLElement>(null)
  const mapRef = useRef<HTMLDivElement>(null)
  const touchX = useRef<number | null>(null)
  const stage = stages[active]
  const progress = (active / (stages.length - 1)) * 100

  const show = (next: number, direction?: 1 | -1) => {
    if (next === active) return
    setPrev(active)
    setDir(direction ?? (next > active ? 1 : -1))
    setActive(next)
  }
  const go = (delta: 1 | -1) => show((active + delta + stages.length) % stages.length, delta)

  // Only play the stages on their own while the section is on screen.
  useEffect(() => {
    const node = sectionRef.current
    if (!node) return
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.35 })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  // On phones the stage list scrolls sideways: keep the active stage in view.
  useEffect(() => {
    const map = mapRef.current
    const node = map?.querySelectorAll<HTMLElement>('.stage-node')[active]
    if (!map || !node || map.scrollWidth <= map.clientWidth) return
    map.scrollTo({ left: node.offsetLeft - (map.clientWidth - node.clientWidth) / 2, behavior: 'smooth' })
  }, [active])

  const onMapKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
    event.preventDefault()
    const next = (active + (event.key === 'ArrowRight' ? 1 : -1) + stages.length) % stages.length
    show(next, event.key === 'ArrowRight' ? 1 : -1)
    mapRef.current?.querySelectorAll<HTMLElement>('.stage-node')[next]?.focus()
  }

  const onTouchStart = (event: TouchEvent) => { touchX.current = event.touches[0].clientX }
  const onTouchEnd = (event: TouchEvent) => {
    if (touchX.current === null) return
    const dx = event.changedTouches[0].clientX - touchX.current
    touchX.current = null
    if (Math.abs(dx) > 45) go(dx < 0 ? 1 : -1)
  }

  const playing = inView && !hovered

  return (
    <section
      ref={sectionRef}
      className={`stages section-shell${playing ? ' is-playing' : ''}`}
      id="stages"
      aria-labelledby="stages-title"
      style={{ '--stage-ms': `${STAGE_MS}ms` } as React.CSSProperties}
    >
      <header className="stages-head">
        <div>
          <p className="eyebrow section-kicker">{kicker}</p>
          <h2 id="stages-title">П’ять кроків<br />до вашого <em>інтер’єру.</em></h2>
        </div>
        <p className="stages-lead">Кожен етап завершується погодженням — ви точно знаєте, що отримаєте, ще до початку ремонту.</p>
      </header>

      <div
        ref={mapRef}
        className="stages-map"
        role="tablist"
        aria-label="Схема етапів роботи"
        style={{ '--stage-progress': `${progress}%` } as React.CSSProperties}
        onKeyDown={onMapKey}
        onPointerEnter={(event) => event.pointerType === 'mouse' && setHovered(true)}
        onPointerLeave={() => setHovered(false)}
      >
        <span className="stages-map-rail" aria-hidden="true" />
        {stages.map((item, index) => {
          const state = index === active ? ' is-active' : index < active ? ' is-done' : ''
          return (
            <button
              key={item.title}
              type="button"
              role="tab"
              id={`stage-tab-${index}`}
              aria-selected={index === active}
              aria-controls="stage-panel"
              tabIndex={index === active ? 0 : -1}
              className={`stage-node${state}`}
              onClick={() => show(index)}
            >
              <span className="stage-node-dot" aria-hidden="true">
                {index < active ? <Check key={`done-${active}`} className="stage-node-check" /> : pad(index + 1)}
                {index === active && (
                  <svg className="stage-node-ring" viewBox="0 0 64 64" key={`ring-${active}`}>
                    <circle className="stage-node-ring-track" cx="32" cy="32" r="30" />
                    <circle className="stage-node-ring-fill" cx="32" cy="32" r="30" pathLength="100" onAnimationEnd={() => go(1)} />
                  </svg>
                )}
              </span>
              <span className="stage-node-title">{item.short}</span>
              <span className="stage-node-time">{item.duration}</span>
            </button>
          )
        })}
      </div>

      <article
        className="stage-panel"
        id="stage-panel"
        role="tabpanel"
        aria-labelledby={`stage-tab-${active}`}
        onPointerEnter={(event) => event.pointerType === 'mouse' && setHovered(true)}
        onPointerLeave={() => setHovered(false)}
      >
        <div className="stage-media" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
          <div className="stage-media-layer is-under" aria-hidden="true">
            <Image src={stages[prev].image} alt="" fill sizes="(max-width: 1000px) 100vw, 45vw" className="stage-image" />
          </div>
          <div className={`stage-media-layer is-top ${dir === 1 ? 'from-right' : 'from-left'}`} key={stage.image}>
            <Image src={stage.image} alt={stage.alt} fill sizes="(max-width: 1000px) 100vw, 45vw" className="stage-image" />
          </div>
          <span className="stage-counter"><b key={active}>{pad(active + 1)}</b> <i>/ {pad(stages.length)}</i></span>
        </div>

        <div className={`stage-content ${dir === 1 ? 'from-right' : 'from-left'}`} key={stage.title}>
          <span className="stage-bignum" aria-hidden="true">{pad(active + 1)}</span>
          <div className="stage-copy">
            <p className="stage-step-label">Етап {pad(active + 1)}</p>
            <h3><span>{stage.title}</span></h3>
          </div>

          <ol className="stage-flow" aria-label={`Покрокова схема: ${stage.title}`}>
            {stage.steps.map((step, index) => (
              <li key={step.title} className="stage-flow-item" style={{ '--i': index } as React.CSSProperties}>
                <span className="stage-flow-marker" aria-hidden="true">{index + 1}</span>
                <div>
                  <p className="stage-flow-title">{step.title}</p>
                  <p className="stage-flow-text">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>

          <dl className="stage-meta">
            <div>
              <dt><Clock aria-hidden="true" /> Термін</dt>
              <dd>{stage.duration}</dd>
            </div>
            <div>
              <dt><FileCheck aria-hidden="true" /> Результат</dt>
              <dd>{stage.result}</dd>
            </div>
          </dl>

          <div className="stage-controls">
            <button type="button" onClick={() => go(-1)} aria-label="Попередній етап"><ArrowLeft aria-hidden="true" /></button>
            <button type="button" onClick={() => go(1)} aria-label="Наступний етап"><ArrowRight aria-hidden="true" /></button>
          </div>
        </div>
      </article>
    </section>
  )
}
