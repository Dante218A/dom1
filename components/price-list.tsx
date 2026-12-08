'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Calculator } from 'lucide-react'
import { serviceCategories, serviceHref } from '@/lib/services'

const pad = (n: number) => String(n).padStart(2, '0')

/** The full price list, styled like a menu, with a sticky category bar that follows the reader. */
export function PriceList() {
  const [current, setCurrent] = useState(serviceCategories[0].slug)
  const sectionRef = useRef<HTMLElement>(null)

  // Keep the sticky category bar right under the site header, whatever its height.
  useEffect(() => {
    const header = document.querySelector<HTMLElement>('.site-header')
    const section = sectionRef.current
    if (!header || !section) return
    const sync = () => section.style.setProperty('--prx-top', `${header.offsetHeight + 12}px`)
    sync()
    const observer = new ResizeObserver(sync)
    observer.observe(header)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const blocks = serviceCategories
      .map((category) => document.getElementById(`price-${category.slug}`))
      .filter((node): node is HTMLElement => Boolean(node))
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting)
        if (visible.length) setCurrent(visible[0].target.id.replace('price-', ''))
      },
      { rootMargin: '-35% 0px -55% 0px' },
    )
    blocks.forEach((block) => observer.observe(block))
    return () => observer.disconnect()
  }, [])

  return (
    <section ref={sectionRef} className="prx-list section-shell" id="prices" aria-labelledby="prx-list-title">
      <header className="prx-list-head">
        <p className="eyebrow">01 / Прайс</p>
        <h2 id="prx-list-title">Повний перелік <em>послуг</em></h2>
      </header>

      <nav className="prx-tabs" aria-label="Розділи прайсу">
        {serviceCategories.map((category, index) => (
          <a
            key={category.slug}
            href={`#price-${category.slug}`}
            className={current === category.slug ? 'is-current' : undefined}
            aria-current={current === category.slug ? 'true' : undefined}
          >
            <span>{pad(index + 1)}</span>
            {category.title}
          </a>
        ))}
      </nav>

      <div className="prx-groups">
        {serviceCategories.map((category, index) => (
          <article className="prx-group" id={`price-${category.slug}`} key={category.slug} aria-labelledby={`prx-${category.slug}`}>
            <div className="prx-group-side">
              <span className="prx-group-num" aria-hidden="true">{pad(index + 1)}</span>
              <h3 id={`prx-${category.slug}`}>{category.title}</h3>
              <p>{category.intro}</p>
              <a className="prx-group-calc" href="#calculator">
                <Calculator aria-hidden="true" /> Порахувати
              </a>
            </div>

            <ul className="prx-items">
              {category.items.map((item) => (
                <li key={item.slug}>
                  <Link className="prx-item" href={serviceHref(item.slug)}>
                    <span className="prx-item-line">
                      <span className="prx-item-title">{item.title}</span>
                      <span className="prx-item-dots" aria-hidden="true" />
                      <span className="prx-item-price">{item.price}</span>
                    </span>
                    <span className="prx-item-text">{item.description}</span>
                    <span className="prx-item-more">Детальніше <ArrowUpRight aria-hidden="true" /></span>
                  </Link>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>

      <p className="prx-note">* Ціни орієнтовні. Остаточна вартість залежить від площі, складності та складу робіт.</p>
    </section>
  )
}
