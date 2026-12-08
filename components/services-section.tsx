'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { ArrowRight, ArrowUpRight, ChevronDown } from 'lucide-react'
import { serviceCategories, serviceHref } from '@/lib/services'

export function ServicesSection({ kicker = '03 / Послуги та ціни' }: { kicker?: string }) {
  const [open, setOpen] = useState<string[]>([serviceCategories[0].slug])
  const toggle = (slug: string) =>
    setOpen((list) => (list.includes(slug) ? list.filter((s) => s !== slug) : [...list, slug]))
  const reveal = (slug: string) => setOpen((list) => (list.includes(slug) ? list : [...list, slug]))

  useEffect(() => {
    const fromHash = () => {
      const slug = decodeURIComponent(window.location.hash.slice(1))
      if (serviceCategories.some((c) => c.slug === slug)) reveal(slug)
    }
    fromHash()
    window.addEventListener('hashchange', fromHash)
    return () => window.removeEventListener('hashchange', fromHash)
  }, [])

  return (
    <section className="services section-shell" id="services" aria-labelledby="services-title">
      <div className="services-intro">
        <p className="eyebrow section-kicker">{kicker}</p>
        <h2 id="services-title">Від першої<br />ідеї до <em>втілення.</em></h2>
        <p className="services-copy">Оберіть повний проєкт або окремий етап — ми підберемо формат саме під ваш простір, бюджет і темп.</p>
        <nav className="services-toc" aria-label="Категорії послуг">
          {serviceCategories.map((category, index) => (
            <a
              href={`#${category.slug}`}
              key={category.slug}
              className={open.includes(category.slug) ? 'is-open' : undefined}
              aria-expanded={open.includes(category.slug)}
              onClick={(event) => {
                if (open.includes(category.slug)) {
                  event.preventDefault()
                  toggle(category.slug)
                } else {
                  reveal(category.slug)
                }
              }}
            >
              <span>{String(index + 1).padStart(2, '0')}</span>
              {category.title}
            </a>
          ))}
        </nav>
        <a className="text-link" href="#calculator">Розрахувати вартість <ArrowRight aria-hidden="true" /></a>
      </div>

      <div className="service-groups">
        {serviceCategories.map((category, index) => (
          <article className={`service-group${open.includes(category.slug) ? ' is-open' : ''}`} id={category.slug} key={category.slug} aria-labelledby={`${category.slug}-title`}>
            <button
              type="button"
              className="service-group-head"
              aria-expanded={open.includes(category.slug)}
              aria-controls={`${category.slug}-list`}
              onClick={() => toggle(category.slug)}
            >
              <span className="service-group-index">{String(index + 1).padStart(2, '0')}</span>
              <span className="service-group-text">
                <span className="service-group-title" role="heading" aria-level={3} id={`${category.slug}-title`}>{category.title}</span>
                <span className="service-group-intro">{category.intro}</span>
              </span>
              <span className="service-group-toggle" aria-hidden="true">
                <span className="service-group-count">{category.items.length} {category.items.length < 5 ? 'послуги' : 'послуг'}</span>
                <span className="service-group-chevron"><ChevronDown /></span>
              </span>
            </button>
            <div className="service-list-wrap" id={`${category.slug}-list`}>
            <ul className="service-list">
              {category.items.map((item) => (
                <li key={item.slug}>
                  <Link className="service-row" href={serviceHref(item.slug)}>
                    <div className="service-description">
                      <h4>{item.title}</h4>
                      <p>{item.description}</p>
                    </div>
                    <span className="service-price">{item.price}</span>
                    <span className="service-arrow" aria-hidden="true"><span className="service-more">Детальніше</span><ArrowUpRight /></span>
                  </Link>
                </li>
              ))}
            </ul>
            </div>
          </article>
        ))}
        <p className="price-note">* Ціни орієнтовні. Остаточна вартість залежить від площі, складності та складу робіт.</p>
      </div>
    </section>
  )
}
