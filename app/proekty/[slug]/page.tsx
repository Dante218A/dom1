import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ViewTransition } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { findProject, projects } from '@/lib/projects'

type PageProps = { params: Promise<{ slug: string }> }

export function generateStaticParams() {
  return projects.map((project) => ({ slug: project.id }))
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params
  const project = findProject(slug)
  if (!project) return {}
  return {
    title: `${project.name} — портфоліо huge world of design`,
    description: `${project.type}, ${project.area}. Інтер’єр у стилі «${project.style}» від huge world of design.`,
    openGraph: { title: project.name, description: `${project.type} · ${project.area}`, images: [project.image] },
  }
}

export default async function ProjectDetailPage({ params }: PageProps) {
  const { slug } = await params
  const project = findProject(slug)
  if (!project) notFound()
  const nextProject = projects[(projects.findIndex((item) => item.id === project.id) + 1) % projects.length]

  return (
    <main>
      <SiteHeader />
      <article className="project-detail section-shell">
        <nav className="breadcrumbs" aria-label="Навігаційний ланцюжок">
          <Link href="/">Головна</Link>
          <span aria-hidden="true">/</span>
          <Link href="/nashi-roboty">Наші роботи</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{project.name}</span>
        </nav>

        <header className="project-detail-head">
          <div>
            <p className="eyebrow">Проєкт {project.number} · {project.style}</p>
            <h1>{project.name}</h1>
            <p className="service-page-lead">{project.type}</p>
          </div>
          <dl className="project-detail-facts">
            <div><dt>Тип простору</dt><dd>{project.type}</dd></div>
            <div><dt>Площа</dt><dd>{project.area}</dd></div>
            <div><dt>Стиль</dt><dd>{project.style}</dd></div>
          </dl>
        </header>

        <figure className="project-detail-image">
          <ViewTransition name={`project-photo-${project.id}`} share="project-photo" default="none">
            <Image src={project.image} alt={project.alt} fill priority sizes="(max-width: 900px) 100vw, 90vw" />
          </ViewTransition>
          <figcaption>{project.alt}</figcaption>
        </figure>

        <section className="project-detail-story" aria-labelledby="project-story-title">
          <div>
            <p className="eyebrow">Ідея простору</p>
            <h2 id="project-story-title">Інтер’єр із власним <em>характером.</em></h2>
          </div>
          <div>
            <p>Цей проєкт представлений у портфоліо студії як приклад роботи з напрямом «{project.style}». Ключові параметри простору — {project.type.toLowerCase()} та площа {project.area}.</p>
            <p>Хочете обговорити схожий за настроєм інтер’єр? Розкажіть нам про своє приміщення — підберемо рішення під ваші задачі, побажання та бюджет.</p>
            <a className="text-link" href="/#contact">Обговорити свій проєкт <ArrowRight aria-hidden="true" /></a>
          </div>
        </section>

        <aside className="project-detail-next">
          <div>
            <p className="eyebrow">Наступний проєкт</p>
            <h2>{nextProject.name}</h2>
            <p>{nextProject.style} · {nextProject.area}</p>
          </div>
          <Link className="pill-button" href={`/proekty/${nextProject.id}`}>Переглянути <ArrowUpRight aria-hidden="true" /></Link>
        </aside>
        <Link className="text-link service-back" href="/nashi-roboty"><ArrowLeft aria-hidden="true" /> До всіх проєктів</Link>
      </article>
      <SiteFooter />
    </main>
  )
}
