import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, Box, Compass, FileSignature, Handshake, PencilRuler } from 'lucide-react'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { StagesSection } from '@/components/stages-section'
import { CountUp } from '@/components/count-up'
import { STUDIO_FOUNDED, studioStats, studioValues } from '@/lib/studio'

export const metadata: Metadata = {
  title: 'Про нас — huge world of design',
  description:
    'Студія інтер’єру huge world of design: хто ми, наша команда, як ми працюємо та які гарантії даємо в договорі.',
}

const sections = [
  { id: 'pro-studiiu', label: 'Про студію' },
  { id: 'komanda', label: 'Команда' },
  { id: 'yak-my-pratsiuiemo', label: 'Як ми працюємо' },
  { id: 'harantii', label: 'Гарантії та договір' },
]

const stats = [studioStats.projects, studioStats.years, studioStats.places]

// What the contract fixes, clause by clause: the same promises as on the home page, told the way the document reads.
const contractClauses = [
  { clause: 'Вартість', text: 'Кошторис складаємо до старту ремонту. Відхилення — не більше ±5%, а кожна зміна погоджується з вами письмово.', mark: '±5%' },
  { clause: 'Оплата', text: 'Платите частинами за етапами і лише після того, як погодили результат попереднього.', mark: 'Поетапно' },
  { clause: 'Терміни', text: 'Графік робіт розписаний по тижнях. Щотижня — фотозвіт з об’єкта, навіть якщо ви за кордоном.', mark: 'Щотижня' },
  { clause: 'Нагляд', text: 'Дизайнер приїжджає на ключових етапах і перевіряє, щоб усе робилося за кресленнями.', mark: 'На об’єкті' },
  { clause: 'Закупівлі', text: 'Чеки та звіт по кожній позиції. Знижки постачальників до 15% передаємо вам.', mark: 'До −15%' },
  { clause: 'Гарантія', text: 'Гарантія на виконані роботи та допомога з гарантійними випадками по меблях і техніці.', mark: '24 міс.' },
]

const team = [
  { icon: PencilRuler, role: 'Дизайнери інтер’єру', text: 'Слухають, як ви живете, і збирають концепцію, палітру та матеріали під ваш ритм.' },
  { icon: Compass, role: 'Архітектори', text: 'Відповідають за планування, ергономіку та креслення, за якими працюють будівельники.' },
  { icon: Box, role: 'Візуалізатори', text: 'Перетворюють ідеї на фотореалістичні 3D-ракурси, щоб ви побачили дім ще до ремонту.' },
  { icon: Handshake, role: 'Менеджер проєкту', text: 'Один контакт на весь проєкт: терміни, закупівлі, звіти й зв’язок із підрядниками.' },
]

export default function AboutPage() {
  return (
    <main className="about-page">
      <SiteHeader />

      <section className="about-hero section-shell" aria-labelledby="about-title">
        <nav className="breadcrumbs" aria-label="Навігаційний ланцюжок">
          <Link href="/">Головна</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Про нас</span>
        </nav>

        <div className="about-hero-grid">
          <div className="about-hero-copy">
            <p className="eyebrow">Про нас · з {STUDIO_FOUNDED} року</p>
            <h1 id="about-title">
              Створюємо простори, у яких <em>живе затишок</em>
            </h1>
            <p className="about-hero-lead">
              huge world of design — студія інтер’єру з Одеси. Ми проєктуємо теплі, продумані житлові та комерційні
              простори з характером — в Україні та за кордоном.
            </p>
            <div className="about-hero-actions">
              <button type="button" className="prx-btn prx-btn-solid" data-project-form>
                Обговорити проєкт <ArrowRight aria-hidden="true" />
              </button>
              <Link className="prx-btn prx-btn-ghost" href="/tsiny">Ціни та калькулятор</Link>
            </div>
          </div>

          <figure className="about-hero-photo">
            <Image
              src="/images/about/studio.png"
              alt="Робочий стіл студії зі зразками тканин, мармуру, деревини та кресленнями"
              fill
              priority
              sizes="(max-width: 1000px) 90vw, 38vw"
            />
            <figcaption>Матеріали, з яких народжується проєкт</figcaption>
          </figure>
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

      <div className="about-body">
      <nav className="about-tabs" aria-label="Розділи сторінки">
        {sections.map((section, index) => (
          <a key={section.id} href={`#${section.id}`}>
            <span>{String(index + 1).padStart(2, '0')}</span>
            {section.label}
          </a>
        ))}
      </nav>

      <section className="about-story section-shell" id="pro-studiiu" aria-labelledby="about-story-title">
        <p className="eyebrow">01 / Про студію</p>
        <div className="about-story-grid">
          <h2 id="about-story-title">
            Ведемо проєкт від заміру <em>до останньої деталі</em>
          </h2>
          <div className="about-story-text">
            <p className="about-story-lead">
              Ми — команда дизайнерів, архітекторів і візуалізаторів, яка з 2018 року створює житлові та комерційні
              інтер’єри в Одесі, по всій Україні та за кордоном.
            </p>
            <p>
              Кожен проєкт ведемо особисто: від першого заміру до вибору фурнітури й авторського нагляду на об’єкті.
              Працюємо з перевіреними постачальниками й будівельниками, тому інтер’єр виглядає в житті так само, як на
              візуалізації.
            </p>
          </div>
        </div>
        <ul className="about-values">
          {studioValues.map((value, index) => (
            <li key={value.title}>
              <span>{String(index + 1).padStart(2, '0')}</span>
              <h3>{value.title}</h3>
              <p>{value.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="about-team section-shell" id="komanda" aria-labelledby="about-team-title">
        <header>
          <p className="eyebrow">02 / Команда</p>
          <h2 id="about-team-title">Хто веде <em>ваш проєкт</em></h2>
          <p>Над кожним інтер’єром працює команда, де кожен відповідає за свою частину — а ви спілкуєтесь з однією людиною.</p>
        </header>
        <ul>
          {team.map((member) => (
            <li key={member.role}>
              <member.icon aria-hidden="true" />
              <h3>{member.role}</h3>
              <p>{member.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <div id="yak-my-pratsiuiemo" className="about-anchor">
        <StagesSection kicker="03 / Як ми працюємо" />
      </div>

      <section className="about-guarantees section-shell" id="harantii" aria-labelledby="about-guarantees-title">
        <header>
          <p className="eyebrow">04 / Гарантії та договір</p>
          <h2 id="about-guarantees-title">Усе прописано <em>в договорі</em></h2>
        </header>
        <article className="contract-sheet" aria-label="Що фіксує договір">
          <div className="contract-sheet-head">
            <FileSignature aria-hidden="true" />
            <span>Договір на дизайн і реалізацію</span>
            <span className="contract-sheet-tag">Основні пункти</span>
          </div>
          <ol>
            {contractClauses.map((item, index) => (
              <li key={item.clause}>
                <span className="contract-num">§ {index + 1}</span>
                <div>
                  <h3>{item.clause}</h3>
                  <p>{item.text}</p>
                </div>
                <strong>{item.mark}</strong>
              </li>
            ))}
          </ol>
        </article>
      </section>
      </div>

      <section className="about-cta section-shell" aria-labelledby="about-cta-title">
        <div className="about-cta-card">
          <h2 id="about-cta-title">Готові почати <em>ваш проєкт?</em></h2>
          <p>Розкажіть про свій простір — ми зв’яжемося, щоб домовитись про першу зустріч.</p>
          <div className="about-cta-actions">
            <button type="button" className="prx-btn prx-btn-light" data-project-form>
              Обговорити проєкт <ArrowRight aria-hidden="true" />
            </button>
            <Link className="about-cta-link" href="/booking">Записатися на консультацію</Link>
          </div>
        </div>
      </section>

      <SiteFooter />
    </main>
  )
}
