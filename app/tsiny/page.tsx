import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  CalendarCheck,
  Clock,
  Layers,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Ruler,
  Send,
  Sparkles,
} from 'lucide-react'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { PriceList } from '@/components/price-list'
import { PriceCalculator } from '@/components/price-calculator'
import { serviceCategories } from '@/lib/services'
import { STUDIO_PHONE, STUDIO_PHONE_HREF } from '@/lib/site-pages'

export const metadata: Metadata = {
  title: 'Ціни та калькулятор — huge world of design',
  description:
    'Прайс студії huge world of design: дизайн-проєкт, комплектація, авторський нагляд та окремі послуги. Калькулятор вартості й запис на консультацію.',
}

const allItems = serviceCategories.flatMap((category) => category.items)
const heroChips = ['3d-vizualizatsiia', 'obmiry-ta-planuvannia', 'pidbir-materialiv-ta-mebliv']
  .map((slug) => allItems.find((item) => item.slug === slug))
  .filter((item): item is (typeof allItems)[number] => Boolean(item))

const factors = [
  { icon: Ruler, title: 'Площа', text: 'Більшість послуг рахуються за квадратний метр, тому площа — головне, від чого залежить сума.' },
  { icon: Building2, title: 'Тип об’єкта', text: 'Квартира, будинок, кав’ярня чи офіс — у кожного свої вимоги та обсяг креслень.' },
  { icon: Layers, title: 'Склад послуг', text: 'Можна замовити повний проєкт або лише потрібні етапи — платите тільки за них.' },
  { icon: Sparkles, title: 'Складність', text: 'Перепланування, нестандартні меблі та інженерія впливають на обсяг роботи.' },
]

const channels = [
  { icon: Phone, label: 'Подзвонити', value: STUDIO_PHONE, href: STUDIO_PHONE_HREF },
  { icon: MessageCircle, label: 'Viber', value: 'Написати у Viber', href: 'viber://chat?number=%2B380487007777' },
  { icon: MessageCircle, label: 'WhatsApp', value: 'Написати у WhatsApp', href: 'https://wa.me/380487007777' },
  { icon: Send, label: 'Telegram', value: 'Написати в Telegram', href: 'https://t.me/' },
  { icon: Mail, label: 'Email', value: 'hello@hugeworld.design', href: 'mailto:hello@hugeworld.design' },
]

export default function PricesPage() {
  const marquee = [...allItems, ...allItems]

  return (
    <main className="prx-page">
      <SiteHeader />

      <section className="prx-hero section-shell" aria-labelledby="prx-title">
        <nav className="breadcrumbs" aria-label="Навігаційний ланцюжок">
          <Link href="/">Головна</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Ціни</span>
        </nav>

        <div className="prx-hero-grid">
          <div className="prx-hero-copy">
            <p className="eyebrow">Послуги та ціни · 2026</p>
            <h1 id="prx-title">
              Прозора <em>вартість</em> кожного кроку
            </h1>
            <p className="prx-hero-lead">
              Усі ціни студії на одній сторінці. Оберіть потрібні послуги, порахуйте свій простір у калькуляторі
              та запишіться на консультацію.
            </p>
            <div className="prx-hero-actions">
              <a className="prx-btn prx-btn-solid" href="#calculator">
                Розрахувати вартість <ArrowRight aria-hidden="true" />
              </a>
              <Link className="prx-btn prx-btn-ghost" href="/booking">
                <CalendarCheck aria-hidden="true" /> Записатися
              </Link>
              <a className="prx-hero-phone" href={STUDIO_PHONE_HREF}>
                <Phone aria-hidden="true" /> {STUDIO_PHONE}
              </a>
            </div>
          </div>

          <div className="prx-hero-art" aria-hidden="true">
            <div className="prx-hero-photo">
              <Image src="/images/scene/stage-1.jpg" alt="" fill priority sizes="(max-width: 1000px) 100vw, 42vw" className="prx-hero-before" />
              <div className="prx-hero-after">
                <Image src="/images/scene/stage-5.jpg" alt="" fill priority sizes="(max-width: 1000px) 100vw, 42vw" />
              </div>
              <span className="prx-hero-sweep" />
              <span className="prx-hero-caption">Від голих стін — до готового інтер’єру</span>
            </div>
            {heroChips.map((item, index) => (
              <div className={`prx-chip prx-chip-${index + 1}`} key={item.slug}>
                <span>{item.title}</span>
                <b>{item.price}</b>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="prx-marquee" aria-hidden="true">
        <div className="prx-marquee-track">
          {marquee.map((item, index) => (
            <span key={`${item.slug}-${index}`}>
              {item.title} <i>{item.price}</i>
            </span>
          ))}
        </div>
      </div>

      <PriceList />

      <section className="prx-factors section-shell" aria-labelledby="prx-factors-title">
        <header>
          <p className="eyebrow">02 / Як формується ціна</p>
          <h2 id="prx-factors-title">Від чого залежить <em>вартість</em></h2>
        </header>
        <ul>
          {factors.map((factor, index) => (
            <li key={factor.title}>
              <span className="prx-factor-index">{String(index + 1).padStart(2, '0')}</span>
              <factor.icon aria-hidden="true" />
              <h3>{factor.title}</h3>
              <p>{factor.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <PriceCalculator kicker="03 / Калькулятор вартості" />

      <section className="prx-contact section-shell" id="contact" aria-labelledby="prx-contact-title">
        <div className="prx-contact-card">
          <div className="prx-contact-main">
            <p className="eyebrow">04 / Зв’язатися</p>
            <h2 id="prx-contact-title">Обговоримо <em>ваш простір?</em></h2>
            <p>
              Розкажемо, з чого почати, відповімо на питання і назвемо точну вартість для вашого об’єкта.
            </p>
            <Link className="prx-btn prx-btn-light" href="/booking">
              Записатися на консультацію <ArrowRight aria-hidden="true" />
            </Link>
            <ul className="prx-contact-meta">
              <li><MapPin aria-hidden="true" /> вул. Дерибасівська, 12, Одеса</li>
              <li><Clock aria-hidden="true" /> Пн — Пт · 10:00–18:00</li>
            </ul>
          </div>

          <ul className="prx-channels">
            {channels.map((channel) => (
              <li key={channel.label}>
                <a href={channel.href} {...(channel.href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
                  <channel.icon aria-hidden="true" />
                  <span>
                    <small>{channel.label}</small>
                    {channel.value}
                  </span>
                  <ArrowUpRight aria-hidden="true" className="prx-channel-arrow" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <SiteFooter />
    </main>
  )
}
