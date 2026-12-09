'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ProjectFormModal } from '@/components/project-form-modal'
import { HeaderHeight } from '@/components/header-height'
import { BrandLogo } from '@/components/brand-logo'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  MapPin,
  Menu,
  Plus,
  Search,
  X,
} from 'lucide-react'
import { LanguageSwitcher } from '@/components/language-switcher'
import { ThemeToggle } from '@/components/theme-toggle'
import { serviceCategories, serviceHref } from '@/lib/services'
import { objectCategories, objectHref } from '@/lib/objects'
import { EXAMPLE_HREF } from '@/lib/design-example'
import { STUDIO_PHONE, STUDIO_PHONE_HREF, pageHref, siteSections, type SiteSection } from '@/lib/site-pages'

const SERVICES_HREF = '/tsiny'

type NavItem =
  | { kind: 'link'; label: string; href: string; emphasis?: boolean; menuOnly?: boolean; home?: boolean }
  | { kind: 'mega'; label: string; id: 'services' | 'objects' }
  | { kind: 'menu'; label: string; id: string; section: SiteSection }



const navItems: NavItem[] = [
  { kind: 'link', label: 'Головна', href: '/', home: true },
  { kind: 'link', label: 'Про нас', href: '/pro-nas' },
  { kind: 'mega', label: 'Послуги та ціни', id: 'services' },
  { kind: 'link', label: 'Наші роботи', href: '/nashi-roboty' },
  { kind: 'link', label: 'Приклади проєкту', href: EXAMPLE_HREF },
  { kind: 'link', label: 'До / після', href: '/do-pislia' },
  { kind: 'link', label: 'Запис на консультацію', href: '/booking', emphasis: true, menuOnly: true },
  // /login: the sign-in form, or straight into the panel / cabinet when already signed in.
  { kind: 'link', label: 'Особистий кабінет', href: '/login', emphasis: true },
  { kind: 'mega', label: 'Об’єкти', id: 'objects' },
  { kind: 'link', label: 'Відгуки', href: pageHref('vidhuky'), menuOnly: true },
  { kind: 'link', label: 'Калькулятор', href: '/tsiny#calculator' },
  { kind: 'link', label: 'Акції', href: pageHref('aktsii'), menuOnly: true },
  { kind: 'link', label: 'Оплата', href: pageHref('oplata'), menuOnly: true },
  { kind: 'link', label: 'Блог', href: pageHref('blog'), menuOnly: true },
  { kind: 'link', label: 'Співпраця', href: pageHref('spivpratsia'), menuOnly: true },
  { kind: 'link', label: 'Вакансії', href: pageHref('vakansii'), menuOnly: true },
  { kind: 'link', label: 'Контакти', href: pageHref('kontakty'), menuOnly: true },
]

const mainNavItems = navItems.filter((item) => !(item.kind === 'link' && item.menuOnly))

// Which top-level item owns the page we are on, so the menu can mark it.
function isCurrentItem(item: NavItem, pathname: string) {
  if (item.kind === 'mega') {
    return item.id === 'services'
      ? pathname === SERVICES_HREF || pathname.startsWith('/posluhy/')
      : pathname.startsWith('/obiekty/')
  }
  if (item.kind === 'menu') return item.section.pages.some((page) => pathname === pageHref(page.slug))
  if (item.href.includes('#')) return false
  if (item.href === '/') return pathname === '/'
  if (item.href === '/nashi-roboty') return pathname === '/nashi-roboty' || pathname.startsWith('/proekty/')
  return pathname === item.href || pathname.startsWith(item.href + '/')
}
// Which top-level item owns the page we are on, so the menu can mark it.function isCurrentItem(item: NavItem, pathname: string) {  if (item.kind === 'mega') {    return item.id === 'services'      ? pathname === SERVICES_HREF || pathname.startsWith('/posluhy/')      : pathname.startsWith('/obiekty/')  }  if (item.kind === 'menu') return item.section.pages.some((page) => pathname === pageHref(page.slug))  if (item.href.includes('#')) return false  if (item.href === '/') return pathname === '/'  if (item.href === '/nashi-roboty') return pathname === '/nashi-roboty' || pathname.startsWith('/proekty/')  return pathname === item.href || pathname.startsWith(item.href + '/')}

const CLOSE_DELAY_MS = 260

export function SiteHeader() {
  const pathname = usePathname() ?? '/'
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isScrolled, setIsScrolled] = useState(false)
  const [openDropdown, setOpenDropdown] = useState<string | null>(null)
  const [mobileOpen, setMobileOpen] = useState<string | null>(null)
  const [activeObjectCategory, setActiveObjectCategory] = useState(objectCategories[0].slug)
  const navRef = useRef<HTMLElement>(null)
  const openedByHoverRef = useRef(false)
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const activeCategory = objectCategories.find((category) => category.slug === activeObjectCategory) ?? objectCategories[0]

  function cancelClose() {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
  }

  function scheduleClose() {
    cancelClose()
    closeTimerRef.current = setTimeout(() => {
      openedByHoverRef.current = false
      setOpenDropdown(null)
    }, CLOSE_DELAY_MS)
  }

  function closeDropdown() {
    cancelClose()
    setOpenDropdown(null)
  }

  function closeMobileMenu() {
    setIsMenuOpen(false)
    setMobileOpen(null)
  }

  function handleHomeClick(event: React.MouseEvent<HTMLAnchorElement>) {
    closeMobileMenu()
    closeDropdown()
    if (window.location.pathname === '/') {
      event.preventDefault()
      window.scrollTo({ top: 0, behavior: 'smooth' })
      if (window.location.hash) history.replaceState(null, '', '/')
    }
  }

  useEffect(() => cancelClose, [])

  // Keep the page from scrolling behind the open menu.
  useEffect(() => {
    if (!isMenuOpen) return
    const root = document.documentElement
    const previous = root.style.overflow
    root.style.overflow = 'hidden'
    return () => { root.style.overflow = previous }
  }, [isMenuOpen])

  useEffect(() => {
    function handleScroll() {
      setIsScrolled(window.scrollY > 40)
    }
    handleScroll()
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  useEffect(() => {
    if (!isMenuOpen && !openDropdown) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsMenuOpen(false)
        setOpenDropdown(null)
      }
    }
    function handlePointerDown(event: PointerEvent) {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setOpenDropdown(null)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('pointerdown', handlePointerDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('pointerdown', handlePointerDown)
    }
  }, [isMenuOpen, openDropdown])

  function renderServicesPanel() {
    return (
      <>
        <div className="mega-grid">
          {serviceCategories.map((category, index) => (
            <section className="mega-column" key={category.title} aria-labelledby={`mega-${index}`}>
              <span className="nav-dropdown-index">{String(index + 1).padStart(2, '0')}</span>
              <h3 id={`mega-${index}`}>{category.title}</h3>
              <p className="mega-intro">{category.intro}</p>
              <ul>
                {category.items.map((item) => (
                  <li key={item.slug}>
                    <Link href={serviceHref(item.slug)} onClick={closeDropdown}>
                      <strong>
                        {item.title}
                        <ArrowUpRight aria-hidden="true" />
                      </strong>
                      <small>{item.description}</small>
                      <em className="mega-price">{item.price}</em>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <div className="mega-footer">
          <p>Не знаєте, що обрати? Розрахуйте вартість або напишіть нам — підкажемо.</p>
          <div className="mega-footer-actions">
            <a className="mega-link" href="/tsiny#calculator" onClick={closeDropdown}>
              Калькулятор
            </a>
            <a className="nav-dropdown-all" href={SERVICES_HREF} onClick={closeDropdown}>
              Усі послуги
              <ArrowRight aria-hidden="true" />
            </a>
          </div>
        </div>
      </>
    )
  }

  function renderObjectsPanel() {
    return (
      <>
        <div className="objects-menu">
          <div className="objects-menu-categories">
            <p className="nav-dropdown-title">1 · Категорія</p>
            <ul role="list">
              {objectCategories.map((category, index) => (
                <li key={category.slug}>
                  <button
                    type="button"
                    className={`objects-menu-category${category.slug === activeCategory.slug ? ' is-active' : ''}`}
                    aria-pressed={category.slug === activeCategory.slug}
                    onPointerEnter={(event) => {
                      if (event.pointerType === 'mouse') setActiveObjectCategory(category.slug)
                    }}
                    onClick={() => setActiveObjectCategory(category.slug)}
                  >
                    <span className="nav-dropdown-index">{String(index + 1).padStart(2, '0')}</span>
                    <span className="objects-menu-category-text">
                      <strong>{category.title}</strong>
                      <small>{category.types.length} {category.types.length === 1 ? 'напрям' : 'типів'}</small>
                    </span>
                    <ChevronRight aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <div className="objects-menu-types">
            <p className="nav-dropdown-title">2 · Тип об’єкта</p>
            <p className="mega-intro objects-menu-intro">{activeCategory.intro}</p>
            <ul className="objects-menu-grid">
              {activeCategory.types.map((type) => (
                <li key={type.slug}>
                  <Link href={objectHref(type.slug)} onClick={closeDropdown}>
                    <span className="nav-dropdown-text">
                      <strong>{type.title}</strong>
                      <small>{type.description}</small>
                    </span>
                    <ArrowUpRight aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="mega-footer">
          <p>Оберіть тип об’єкта в калькуляторі, щоб побачити орієнтовну вартість.</p>
          <div className="mega-footer-actions">
            <a className="nav-dropdown-all" href="/tsiny#calculator" onClick={closeDropdown}>
              Розрахувати вартість
              <ArrowRight aria-hidden="true" />
            </a>
          </div>
        </div>
      </>
    )
  }

  function renderSectionPanel(section: SiteSection) {
    return (
      <>
        <ul className="simple-menu-list">
          {section.pages.map((page) => (
            <li key={page.slug}>
              <Link href={pageHref(page.slug)} onClick={closeDropdown}>
                <span className="simple-menu-label">{page.title}</span>
                <ArrowRight aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </>
    )
  }

  function renderDropdown(id: string, label: string, variant: string, panel: ReactNode, trigger: 'chevron' | 'plus', isCurrent = false) {
    const isOpen = openDropdown === id
    return (
      <div
        className={`nav-dropdown nav-dropdown--${variant}${isOpen ? ' is-open' : ''}${isCurrent ? ' is-current' : ''}`}
        key={id}
        onPointerEnter={(event) => {
          if (event.pointerType !== 'mouse') return
          cancelClose()
          if (!isOpen) openedByHoverRef.current = true
          setOpenDropdown(id)
        }}
        onPointerLeave={(event) => {
          if (event.pointerType !== 'mouse') return
          scheduleClose()
        }}
      >
        <button
          className="nav-dropdown-trigger"
          type="button"
          aria-expanded={isOpen}
          aria-controls={`${id}-dropdown`}
          onClick={() => {
            if (openedByHoverRef.current) {
              openedByHoverRef.current = false
              setOpenDropdown(id)
              return
            }
            setOpenDropdown(isOpen ? null : id)
          }}
        >
          {label}
          {trigger === 'plus' ? <Plus aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
        </button>
        <div className={`nav-dropdown-panel nav-dropdown-panel--${variant}`} id={`${id}-dropdown`} hidden={!isOpen}>
          {panel}
        </div>
      </div>
    )
  }

  const mobileGroups = (item: NavItem) => {
    if (item.kind === 'mega' && item.id === 'services') {
      return serviceCategories.map((category) => ({
        key: category.title,
        title: category.title,
        items: category.items.map((service) => ({ slug: service.slug, title: service.title, href: serviceHref(service.slug), meta: service.price })),
      }))
    }
    if (item.kind === 'mega') {
      return objectCategories.map((category) => ({
        key: category.slug,
        title: category.title,
        items: category.types.map((type) => ({ slug: type.slug, title: type.title, href: objectHref(type.slug), meta: undefined as string | undefined })),
      }))
    }
    if (item.kind === 'menu') {
      return [{
        key: item.section.slug,
        title: item.section.intro,
        items: item.section.pages.map((page) => ({ slug: page.slug, title: page.title, href: pageHref(page.slug), meta: undefined as string | undefined })),
      }]
    }
    return []
  }

  return (
    <header className={`site-header${isScrolled ? ' is-scrolled' : ''}`}>
      <div className="header-top">
        <Link className="brand-link" href="/" aria-label="huge world of design — на головну">
          <BrandLogo />
        </Link>

        <form className="header-search" action="/poshuk" role="search">
          <label className="sr-only" htmlFor="header-search-input">Пошук по сайту</label>
          <Search aria-hidden="true" />
          <input id="header-search-input" name="q" type="search" placeholder="Пошук…" autoComplete="off" maxLength={80} />
          <button type="submit" aria-label="Шукати">
            <ArrowRight aria-hidden="true" />
          </button>
        </form>

        <div className="header-utility">
          <span className="header-city">
            <MapPin aria-hidden="true" />
            Одеса
          </span>
          <a className="header-phone" href={STUDIO_PHONE_HREF}>{STUDIO_PHONE}</a>
          <LanguageSwitcher />
          <ThemeToggle />
        </div>

        <div className="header-actions">
          <a className="header-cta" href="/booking">
            <span>Записатися</span>
            <ArrowRight aria-hidden="true" />
          </a>
          <button
            className="menu-button"
            type="button"
            aria-expanded={isMenuOpen}
            aria-controls="site-menu"
            aria-label={isMenuOpen ? 'Закрити меню' : 'Відкрити меню'}
            onClick={() => setIsMenuOpen((open) => !open)}
          >
            {isMenuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </button>
        </div>
      </div>

      <nav className="main-nav" aria-label="Головна навігація" ref={navRef}>
        {mainNavItems.map((item) => {
          const isCurrent = isCurrentItem(item, pathname)
          if (item.kind === 'link') {
            const classes = [item.emphasis && 'is-emphasis', isCurrent && 'is-current'].filter(Boolean).join(' ')
            return (
              <Link
                className={classes || undefined}
                href={item.href}
                key={item.label}
                aria-current={isCurrent ? 'page' : undefined}
                onClick={item.home ? handleHomeClick : undefined}
              >
                {item.label}
              </Link>
            )
          }
          if (item.kind === 'mega') {
            return item.id === 'services'
              ? renderDropdown('services', item.label, 'accent', renderServicesPanel(), 'plus', isCurrent)
              : renderDropdown('objects', item.label, 'objects', renderObjectsPanel(), 'chevron', isCurrent)
          }
          return renderDropdown(item.id, item.label, 'simple', renderSectionPanel(item.section), 'chevron', isCurrent)
        })}
      </nav>

      {isMenuOpen && <div className="site-menu-backdrop" onClick={closeMobileMenu} aria-hidden="true" />}
      <div className={`site-menu${isMenuOpen ? ' is-open' : ''}`} id="site-menu" hidden={!isMenuOpen}>
        <p className="site-menu-title">Меню</p>
        <nav aria-label="Меню сайту">
          {navItems.map((item, index) => {
            const number = <span>{String(index + 1).padStart(2, '0')}</span>
            const order = { '--i': index } as CSSProperties
            if (item.kind === 'link') {
              return (
                <Link
                  href={item.href}
                  key={item.label}
                  style={order}
                  className={isCurrentItem(item, pathname) ? 'is-current' : undefined}
                  aria-current={isCurrentItem(item, pathname) ? 'page' : undefined}
                  onClick={item.home ? handleHomeClick : closeMobileMenu}
                >
                  {number}
                  {item.label}
                </Link>
              )
            }
            const id = item.id
            return (
              <div className={`site-menu-group${isCurrentItem(item, pathname) ? ' is-current' : ''}`} key={id} style={order}>
                <button
                  className="site-menu-toggle"
                  type="button"
                  aria-expanded={mobileOpen === id}
                  aria-controls={`site-menu-${id}`}
                  onClick={() => setMobileOpen((open) => (open === id ? null : id))}
                >
                  {number}
                  {item.label}
                  <ChevronDown aria-hidden="true" />
                </button>
                <ul id={`site-menu-${id}`} hidden={mobileOpen !== id}>
                  {mobileGroups(item).map((group) => (
                    <li className="site-menu-category" key={group.key}>
                      <p>{group.title}</p>
                      <ul>
                        {group.items.map((entry) => (
                          <li key={entry.slug}>
                            <Link href={entry.href} onClick={closeMobileMenu}>
                              {entry.title}
                              {entry.meta && <small>{entry.meta}</small>}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </nav>
        <div className="site-menu-footer">
          <Link className="site-menu-cta" href="/booking" onClick={closeMobileMenu}>
            Записатися на консультацію <ArrowRight aria-hidden="true" />
          </Link>
          <div className="site-menu-contacts">
            <a href={STUDIO_PHONE_HREF}>{STUDIO_PHONE}</a>
            <a href="mailto:hello@hugeworld.design">hello@hugeworld.design</a>
            <span>вул. Дерибасівська, 12 · Одеса</span>
          </div>
        </div>
      </div>
      <ProjectFormModal />
      <HeaderHeight />
    </header>
  )
}
