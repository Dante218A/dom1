import Link from 'next/link'
import { ArrowRight, ArrowUpRight, Check, Compass, Gem, PencilRuler } from 'lucide-react'
import { formatUsd, serviceRates } from '@/lib/services'

// Package prices are built from the per-m² rates in lib/services, so they follow any price change.
const rate = (slug: string) => serviceRates[slug]?.rate ?? 0
const EXAMPLE_AREA = 60

const plans = [
  {
    id: 'planning',
    icon: Compass,
    name: 'Планування',
    tagline: 'Коли потрібно правильно розставити стіни та меблі',
    perM2: rate('planuvalne-rishennia'),
    base: null,
    features: [
      'Обміри приміщення',
      'Кілька варіантів планування',
      'Розстановка меблів з урахуванням ергономіки',
      'Консультація щодо перепланування',
    ],
  },
  {
    id: 'design',
    icon: PencilRuler,
    name: 'Дизайн-проєкт',
    tagline: 'Повний пакет, за яким будівельники роблять ремонт',
    perM2:
      rate('obmiry-ta-planuvannia') +
      rate('kontseptsiia-ta-mudbordy') +
      rate('3d-vizualizatsiia') +
      rate('robocha-dokumentatsiia'),
    base: 'Планування',
    featured: true,
    features: [
      'Концепція, мудборди та палітра',
      'Фотореалістична 3D-візуалізація',
      'Робоча документація для будівельників',
      'Схеми електрики, світла та сантехніки',
    ],
  },
  {
    id: 'turnkey',
    icon: Gem,
    name: 'Під ключ',
    tagline: 'Ведемо проєкт від заміру до останньої подушки',
    perM2:
      rate('obmiry-ta-planuvannia') +
      rate('kontseptsiia-ta-mudbordy') +
      rate('3d-vizualizatsiia') +
      rate('robocha-dokumentatsiia') +
      rate('pidbir-materialiv-ta-mebliv'),
    base: 'Дизайн-проєкт',
    extra: 'Авторський нагляд і закупівлі — за окремим кошторисом',
    features: [
      'Підбір матеріалів, меблів і світла',
      'Кошторис і відомості закупівель',
      'Авторський нагляд на об’єкті',
      'Один менеджер на весь проєкт',
    ],
  },
]

export function ServicesSection({ kicker = '03 / Формати роботи' }: { kicker?: string }) {
  return (
    <section className="plans section-shell" id="services" aria-labelledby="plans-title">
      <header className="plans-head">
        <p className="eyebrow section-kicker">{kicker}</p>
        <h2 id="plans-title">Оберіть, наскільки <em>глибоко</em> ми занурюємось</h2>
        <p>Три готові формати — від планування до інтер’єру під ключ. Потрібне щось окреме? Усі послуги є в повному прайсі.</p>
      </header>

      <ul className="plans-grid">
        {plans.map((plan) => (
          <li className={`plan-card${plan.featured ? ' is-featured' : ''}`} key={plan.id}>
            {plan.featured && <span className="plan-badge">Оптимальний вибір</span>}
            <div className="plan-top">
              <span className="plan-icon" aria-hidden="true"><plan.icon /></span>
              <h3>{plan.name}</h3>
              <p className="plan-tagline">{plan.tagline}</p>

              <p className="plan-price">
                <small>від</small>
                <strong>{formatUsd(plan.perM2)}</strong>
                <span>за м²<br />дизайн-роботи</span>
              </p>
              <p className="plan-example">
                Квартира {EXAMPLE_AREA} м² — від <b>{formatUsd(plan.perM2 * EXAMPLE_AREA)}</b>
              </p>

              <button type="button" className="plan-cta" data-project-form>
                Обговорити формат <ArrowRight aria-hidden="true" />
              </button>
              <p className="plan-fineprint">{plan.extra ?? 'Фіксуємо вартість у договорі'}</p>
            </div>

            <div className="plan-bottom">
              <p className="plan-includes">{plan.base ? <>Усе з плану «{plan.base}», а також:</> : 'Що входить:'}</p>
              <ul>
                {plan.features.map((feature) => (
                  <li key={feature}><Check aria-hidden="true" />{feature}</li>
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ul>

      <div className="plans-foot">
        <Link className="text-link" href="/tsiny">Повний прайс і окремі послуги <ArrowUpRight aria-hidden="true" /></Link>
        <a className="text-link" href="#calculator">Порахувати свою площу <ArrowRight aria-hidden="true" /></a>
      </div>
    </section>
  )
}
