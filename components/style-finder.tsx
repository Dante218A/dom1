'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { projects } from '@/lib/projects'

export function StyleFinder() {
  const styles = useMemo(() => Array.from(new Set(projects.map((project) => project.style))), [])
  const [activeStyle, setActiveStyle] = useState('Усі стилі')
  const visibleProjects = activeStyle === 'Усі стилі'
    ? projects.slice(0, 3)
    : projects.filter((project) => project.style === activeStyle)

  return (
    <section className="style-finder section-shell" aria-labelledby="style-finder-title">
      <div className="style-finder-heading">
        <div>
          <p className="eyebrow section-kicker">06 / Знайдіть свій напрям</p>
          <h2 id="style-finder-title">Який настрій <em>вам близький?</em></h2>
        </div>
        <p>Оберіть стиль — покажемо приклади з портфоліо, щоб було легше визначитися з власним простором.</p>
      </div>
      <div className="style-finder-options" role="group" aria-label="Фільтр за стилем інтер’єру">
        <button type="button" className={activeStyle === 'Усі стилі' ? 'is-active' : ''} aria-pressed={activeStyle === 'Усі стилі'} onClick={() => setActiveStyle('Усі стилі')}>Усі стилі</button>
        {styles.map((style) => (
          <button key={style} type="button" className={activeStyle === style ? 'is-active' : ''} aria-pressed={activeStyle === style} onClick={() => setActiveStyle(style)}>{style}</button>
        ))}
      </div>
      <div className="style-finder-results" aria-live="polite">
        {visibleProjects.map((project) => (
          <Link className="style-finder-card" href={`/proekty/${project.id}`} key={project.id}>
            <span className="style-finder-image">
              <Image src={project.image} alt={project.alt} fill sizes="(max-width: 760px) 88vw, 30vw" />
              <span><ArrowUpRight aria-hidden="true" /></span>
            </span>
            <span className="style-finder-meta"><strong>{project.name}</strong><small>{project.style} · {project.area}</small></span>
          </Link>
        ))}
      </div>
    </section>
  )
}
