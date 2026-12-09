import { projects } from '@/lib/projects'
import { findSitePage } from '@/lib/site-pages'
import { findService } from '@/lib/services'
import { findObjectType } from '@/lib/objects'

// Human names for site addresses, so the visits table reads «Про нас», not «/pro-nas».
const fixed: Record<string, string> = {
  '/': 'Головна',
  '/admin': 'Панель керування (студія)',
  '/cabinet': 'Особистий кабінет',
  '/login': 'Вхід і реєстрація',
  '/booking': 'Запис на консультацію',
  '/pro-nas': 'Про нас',
  '/tsiny': 'Ціни',
  '/nashi-roboty': 'Наші роботи',
  '/pryklady-proektu': 'Приклади проєкту',
  '/do-pislia': 'До / після',
  '/poshuk': 'Пошук по сайту',
  '/polityka-konfidentsiinosti': 'Політика конфіденційності',
}

export function pageLabel(path: string): string {
  let clean = path
  try { clean = decodeURIComponent(path) } catch { /* keep as is */ }
  clean = clean.split(/[?#]/)[0].replace(/\/+$/, '') || '/'
  if (fixed[clean]) return fixed[clean]
  const [, section, slug] = clean.split('/')
  if (slug) {
    if (section === 'proekty') {
      const project = projects.find((p) => p.id === slug)
      return project ? `Проєкт «${project.name}»` : 'Сторінка проєкту'
    }
    if (section === 'storinka') {
      const page = findSitePage(slug)
      return page ? page.page.title : 'Інформаційна сторінка'
    }
    if (section === 'posluhy') {
      const found = findService(slug)
      return found ? `Послуга: ${found.service.title}` : 'Сторінка послуги'
    }
    if (section === 'obiekty') {
      const found = findObjectType(slug)
      return found ? `Об’єкти: ${found.type.title}` : 'Тип об’єкта'
    }
  }
  return 'Інша сторінка'
}
