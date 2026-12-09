'use client'

import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, MoveHorizontal } from 'lucide-react'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'

interface Comparison {
  number: string
  title: string
  category: string
  description: string
  before: string
  after: string
  beforeAlt: string
  afterAlt: string
}

const comparisons: Comparison[] = [
  {
    number: '01',
    title: 'Вітальня з панорамними вікнами',
    category: 'Житловий інтер’єр · Вітальня',
    description: 'Порожня коробка з гарним світлом стає теплою вітальнею: природні фактури, м’які меблі та зелень.',
    before: '/images/scene/stage-1.jpg',
    after: '/images/scene/stage-5.jpg',
    beforeAlt: 'Порожня вітальня з панорамними вікнами до ремонту',
    afterAlt: 'Та сама вітальня з диваном, килимом і рослинами після оновлення',
  },
  {
    number: '02',
    title: 'Простір гостинності',
    category: 'Комерційний інтер’єр · Кав’ярня',
    description: 'Звичайне приміщення перетворюється на затишне місце зустрічей із виразним характером.',
    before: 'https://cdn.decorilla.com/images/1600/88f11c58-60ac-4d51-a240-c7d49162492c/Boho-Style-Small-Cafe-Interior-Design-Before-Photo.jpg?cv=1',
    after: '/project-cafe.png',
    beforeAlt: 'Приміщення кав’ярні до оновлення',
    afterAlt: 'Дизайн інтер’єру кав’ярні',
  },
  {
    number: '03',
    title: 'Сучасний сімейний дім',
    category: 'Житловий інтер’єр · Приватний будинок',
    description: 'Тепла палітра, природні матеріали та цілісна атмосфера для щоденного комфорту.',
    before: 'https://ireland.apollo.olxcdn.com/v1/files/tje4v36qx3gr2-UA/image%3Bs%3D1000x750',
    after: '/project-house.png',
    beforeAlt: 'Інтер’єр будинку до оновлення',
    afterAlt: 'Оновлений інтер’єр приватного будинку',
  },
  {
    number: '04',
    title: 'Новий погляд на простір',
    category: 'Дизайн інтер’єру · Загальна зона',
    description: 'Лаконічне планування, правильне освітлення та деталі, що об’єднують інтер’єр.',
    before: 'https://st.dg-home.ru/upload/blog_editor/408/fyl0suqchqex9ho90i832zxy3jcbn0me/1.jpg',
    after: '/studio-hero.png',
    beforeAlt: 'Простір до дизайнерського оновлення',
    afterAlt: 'Інтер’єр після дизайнерського оновлення',
  },
]

function BeforeAfterSlider({ item }: { item: Comparison }) {
  const [position, setPosition] = useState(50)

  return (
    <div className="group">
      <div className="relative isolate aspect-[16/10] overflow-hidden bg-[var(--card)]">
        <Image
          src={item.after}
          alt={item.afterAlt}
          fill
          sizes="(max-width: 760px) 100vw, 50vw"
          className="object-cover"
        />
        <div
          className="absolute inset-0 z-[1] overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
        >
          <img
            src={item.before}
            alt={item.beforeAlt}
            className="absolute inset-0 h-full w-full object-cover"
            loading="lazy"
          />
        </div>
        <span className="absolute left-4 top-4 z-[2] bg-black/65 px-3 py-2 text-[10px] uppercase tracking-[0.2em] text-white backdrop-blur-sm">До</span>
        <span className="absolute right-4 top-4 z-[2] bg-black/65 px-3 py-2 text-[10px] uppercase tracking-[0.2em] text-white backdrop-blur-sm">Після</span>
        <div
          className="pointer-events-none absolute bottom-0 top-0 z-[3] w-px bg-white shadow-[0_0_0_1px_rgba(0,0,0,.12)]"
          style={{ left: `${position}%` }}
        >
          <span className="absolute left-1/2 top-1/2 grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-white/80 bg-[var(--background)] text-[var(--foreground)] shadow-lg">
            <MoveHorizontal size={18} strokeWidth={1.5} />
          </span>
        </div>
        <input
          type="range"
          min="0"
          max="100"
          value={position}
          onChange={(event) => setPosition(Number(event.target.value))}
          aria-label={`Порівняти стан до та після: ${item.title}`}
          className="absolute inset-0 z-[4] h-full w-full cursor-ew-resize opacity-0"
        />
      </div>
      <div className="flex items-start justify-between gap-5 border-b border-[var(--border)] py-5">
        <div>
          <p className="mb-2 text-[10px] uppercase tracking-[0.2em] text-[var(--accent)]">{item.number} / {item.category}</p>
          <h2 className="font-serif text-2xl font-normal tracking-tight text-[var(--foreground)] sm:text-3xl">{item.title}</h2>
          <p className="mt-3 max-w-xl text-sm leading-7 text-[var(--muted-foreground)]">{item.description}</p>
        </div>
      </div>
      <label className="mt-4 flex items-center gap-4 text-xs text-[var(--muted-foreground)]">
        <span>До</span>
        <input
          type="range"
          min="0"
          max="100"
          value={position}
          onChange={(event) => setPosition(Number(event.target.value))}
          aria-label={`Повзунок порівняння: ${item.title}`}
          className="h-1 min-w-0 flex-1 cursor-ew-resize accent-[var(--accent)]"
        />
        <span>Після</span>
        <span className="w-10 text-right tabular-nums">{position}%</span>
      </label>
    </div>
  )
}

export default function BeforeAfterPage() {
  return (
    <main>
      <SiteHeader />
      <section className="section-shell service-page">
        <nav className="breadcrumbs" aria-label="Навігаційний ланцюжок">
          <Link href="/">Головна</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">До / після</span>
        </nav>

        <header className="ba-head">
          <p className="eyebrow"><span className="eyebrow-dot" /> Трансформація простору</p>
          <h1>
            До та <em>після.</em>
          </h1>
          <p className="ba-lead">
            Один простір — два різні відчуття. Перетягуйте повзунок, щоб побачити, як дизайн змінює інтер’єр.
          </p>
          <p className="ba-hint">
            <MoveHorizontal aria-hidden="true" /> Переміщуйте лінію на зображенні або повзунок під ним
          </p>
        </header>

        <div className="grid grid-cols-1 gap-x-10 gap-y-14 pb-16 md:grid-cols-2 md:gap-y-20">
          {comparisons.map((item) => <BeforeAfterSlider key={item.number} item={item} />)}
        </div>

        <aside className="about-cta ba-cta" aria-labelledby="ba-cta-title">
          <div className="about-cta-card">
            <h2 id="ba-cta-title">Почнемо створювати <em>зміни?</em></h2>
            <p>Розкажіть про свою ідею — допоможемо знайти рішення для вашого простору.</p>
            <div className="about-cta-actions">
              <button type="button" className="prx-btn prx-btn-light" data-project-form>
                Обговорити проєкт <ArrowRight aria-hidden="true" />
              </button>
              <Link className="about-cta-link" href="/nashi-roboty">Дивитися всі роботи</Link>
            </div>
          </div>
        </aside>
        <p className="ba-note">
          Зображення «до» показують типові порожні приміщення на старті ремонту, а «після» — готові інтер’єри. Це ілюстративні приклади, а не фото одного й того самого об’єкта.
        </p>
      </section>
      <SiteFooter />
    </main>
  )
}
