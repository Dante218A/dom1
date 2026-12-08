import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { WorksGallery } from '@/components/works-gallery'
import { CountUp } from '@/components/count-up'
import { projects } from '@/lib/projects'

export const metadata: Metadata = {
  title: 'Наші роботи — портфоліо huge world of design',
  description:
    'Портфоліо студії huge world of design: квартири, будинки та комерційні інтер’єри в різних стилях — від мінімалізму до ар-деко.',
}

export default function WorksPage() {
  const styles = new Set(projects.map((project) => project.style)).size
  const [main, second, third] = projects

  const stats = [
    { value: '120+', label: 'Реалізованих проєктів' },
    { value: String(styles), label: 'Стилів у добірці' },
    { value: '8', label: 'Років досвіду' },
  ]

  return (
    <main className="works-page">
      <SiteHeader />

      <section className="about-hero works-hero section-shell" aria-labelledby="works-title">
        <nav className="breadcrumbs" aria-label="Навігаційний ланцюжок">
          <Link href="/">Головна</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Наші роботи</span>
        </nav>

        <div className="about-hero-grid">
          <div className="about-hero-copy">
            <p className="eyebrow"><span className="eyebrow-dot" /> Наші роботи · портфоліо</p>
            <h1 id="works-title">
              Простори, що <em>розповідають</em>
            </h1>
            <p className="about-hero-lead">
              Кожен проєкт починається з розмови і закінчується відчуттям «це моє». Оберіть стиль або просто
              гортайте — натисніть на проєкт, щоб побачити його ближче.
            </p>
            <div className="about-hero-actions">
              <a className="prx-btn prx-btn-solid" href="#portfolio">
                Дивитись проєкти <ArrowRight aria-hidden="true" />
              </a>
              <button type="button" className="prx-btn prx-btn-ghost" data-project-form>Обговорити проєкт</button>
            </div>
          </div>

          <div className="works-hero-stack" aria-hidden="true">
            <figure className="works-hero-main">
              <Image src={main.image} alt="" fill priority sizes="(max-width: 1000px) 80vw, 32vw" />
              <figcaption>{main.name} · {main.style}</figcaption>
            </figure>
            <figure className="works-hero-mini is-a">
              <Image src={second.image} alt="" fill sizes="200px" />
            </figure>
            <figure className="works-hero-mini is-b">
              <Image src={third.image} alt="" fill sizes="200px" />
            </figure>
          </div>
        </div>

        <dl className="about-stats">
          {stats.map((stat) => (
            <div key={stat.label}>
              <dd><CountUp value={stat.value} /></dd>
              <dt>{stat.label}</dt>
            </div>
          ))}
        </dl>
      </section>

      <section className="works-list section-shell" id="portfolio" aria-label="Проєкти студії">
        <WorksGallery projects={projects} />
      </section>

      <section className="about-cta section-shell" aria-labelledby="works-cta-title">
        <div className="about-cta-card">
          <h2 id="works-cta-title">Ваш простір — <em>наступний?</em></h2>
          <p>Розкажіть про свій простір — ми зв’яжемося, щоб домовитись про першу зустріч.</p>
          <div className="about-cta-actions">
            <button type="button" className="prx-btn prx-btn-light" data-project-form>
              Обговорити проєкт <ArrowRight aria-hidden="true" />
            </button>
            <Link className="about-cta-link" href="/do-pislia">Подивитися «До / після»</Link>
          </div>
        </div>
      </section>

      <SiteFooter />
    </main>
  )
}
