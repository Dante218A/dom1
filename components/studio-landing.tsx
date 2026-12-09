import { ArrowDownRight, ArrowRight } from 'lucide-react'
import { RequestCard } from '@/components/project-form-modal'
import { PriceCalculator } from '@/components/price-calculator'
import { ProjectCarousel } from '@/components/project-carousel'
import { StyleFinder } from '@/components/style-finder'
import { HeroPhotoCarousel } from '@/components/hero-photo-carousel'
import { HeroStamp } from '@/components/hero-stamp'
import { SiteHeader } from '@/components/site-header'
import { ServicesSection } from '@/components/services-section'
import { StagesSection } from '@/components/stages-section'
import { SiteFooter } from '@/components/site-footer'
import { AdvantagesSection } from '@/components/advantages-section'
import { TestimonialsSection } from '@/components/testimonials-section'
import { FaqSection } from '@/components/faq-section'
import { RoomScene } from '@/components/room-scene'
import { projects } from '@/lib/projects'
import { STUDIO_FOUNDED } from '@/lib/studio'

export function StudioLanding() {
  return (
    <main>
      <SiteHeader />

      <section className="hero" id="top" aria-labelledby="hero-title">
        <div className="hero-copy">
          <p className="eyebrow hero-eyebrow">Одеса · Україна · Працюємо всюди</p>
          <h1 id="hero-title">Простір,<br />у якому живе<br /><em>затишок</em></h1>
          <p className="hero-lead">
            huge world of design — студія інтер’єру, що створює теплі, продумані простори з характером. У кожній деталі, фактурі й ранковому промені.
          </p>
          <div className="hero-actions">
            <a className="pill-button" href="#contact">
              Почати проєкт <ArrowRight aria-hidden="true" />
            </a>
            <a className="round-link" href="#projects" aria-label="Переглянути проєкти">
              <ArrowDownRight aria-hidden="true" />
            </a>
          </div>
        </div>
        <div className="hero-visual-wrap">
          <HeroPhotoCarousel />
          <HeroStamp />
        </div>
      </section>

      <section className="intro section-shell" id="about" aria-labelledby="intro-title">
        <p className="eyebrow section-kicker">01 / Наш підхід</p>
        <div className="intro-content">
          <h2 id="intro-title">Дім — це не про квадратні метри. Це про <em>відчуття.</em></h2>
          <div className="intro-aside">
            <p>Ми слухаємо, як ви живете, і перетворюємо це на простір, який підтримує щодня. Спокійно, уважно, без зайвого.</p>
            <a className="text-link" href="/pro-nas">Познайомитись зі студією <ArrowRight aria-hidden="true" /></a>
          </div>
        </div>
        <div className="studio-note"><span>Простір із сенсом</span><span>Заснована у {STUDIO_FOUNDED}</span><span>Одеса · Україна · всюди</span></div>
      </section>

      <RoomScene />

      <AdvantagesSection />

      <ServicesSection />

      <StagesSection />

      <ProjectCarousel projects={projects} />

      <StyleFinder />

      <TestimonialsSection />

      <PriceCalculator />

      <FaqSection />

      <section className="request-section section-shell" id="contact" aria-labelledby="contact-title">
        <header className="request-section-head">
          <p className="eyebrow"><span className="eyebrow-dot" /> 10 / Почнемо з розмови</p>
          <h2 id="contact-title">Маєте місце, яке хочеться <em>відчути?</em></h2>
        </header>
        <RequestCard kind="project" />
        <p className="request-section-hours">Пн — Пт · 10:00–18:00 · Одеса, вул. Дерибасівська, 12</p>
      </section>

      <SiteFooter />
    </main>
  )
}
