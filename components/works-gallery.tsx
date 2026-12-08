'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useState, ViewTransition, type MouseEvent } from 'react'
import { ArrowUpRight } from 'lucide-react'
import type { StudioProject } from '@/lib/projects'

/** Portfolio grid: style filters, cards that tilt toward the cursor and a "Дивитись" bubble that follows it. */
export function WorksGallery({ projects }: { projects: StudioProject[] }) {
  const styles = ['Усі', ...Array.from(new Set(projects.map((project) => project.style)))]
  const [active, setActive] = useState('Усі')
  const shown = active === 'Усі' ? projects : projects.filter((project) => project.style === active)

  const onMove = (event: MouseEvent<HTMLAnchorElement>) => {
    const card = event.currentTarget
    const rect = card.getBoundingClientRect()
    const x = (event.clientX - rect.left) / rect.width
    const y = (event.clientY - rect.top) / rect.height
    card.style.setProperty('--mx', `${x * 100}%`)
    card.style.setProperty('--my', `${y * 100}%`)
    card.style.setProperty('--rx', `${(0.5 - y) * 6}deg`)
    card.style.setProperty('--ry', `${(x - 0.5) * 8}deg`)
  }
  const onLeave = (event: MouseEvent<HTMLAnchorElement>) => {
    event.currentTarget.style.setProperty('--rx', '0deg')
    event.currentTarget.style.setProperty('--ry', '0deg')
  }

  return (
    <>
      <div className="works-filters" role="group" aria-label="Фільтр за стилем">
        {styles.map((style) => {
          const count = style === 'Усі' ? projects.length : projects.filter((project) => project.style === style).length
          return (
            <button
              key={style}
              type="button"
              className={active === style ? 'is-active' : undefined}
              aria-pressed={active === style}
              onClick={() => setActive(style)}
            >
              {style}
              <sup>{count}</sup>
            </button>
          )
        })}
      </div>

      <ul className="works-grid" key={active}>
        {shown.map((project, index) => (
          <li key={project.id} className="works-item" style={{ '--i': index } as React.CSSProperties}>
            <Link
              className="works-card"
              href={`/proekty/${project.id}`}
              onMouseMove={onMove}
              onMouseLeave={onLeave}
              aria-label={`Дивитись проєкт: ${project.name}`}
            >
              <span className="works-photo">
                <ViewTransition name={`project-photo-${project.id}`} share="project-photo" default="none">
                  <Image src={project.image} alt={project.alt} fill sizes="(max-width: 760px) 92vw, (max-width: 1100px) 46vw, 40vw" />
                </ViewTransition>
              </span>
              <span className="works-shade" aria-hidden="true" />
              <span className="works-number" aria-hidden="true">{project.number}</span>
              <span className="works-tag">{project.style}</span>
              <span className="works-info">
                <strong>{project.name}</strong>
                <span>{project.type} · {project.area}</span>
              </span>
              <span className="works-cursor" aria-hidden="true">
                Дивитись <ArrowUpRight />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
