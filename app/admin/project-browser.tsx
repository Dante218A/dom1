'use client'

import { useMemo, useState, type ReactNode } from 'react'
import { Building2, Home, Layers, MapPin, Search, Store, X } from 'lucide-react'
import type { Project } from '@/lib/client-projects'
import { objectTypeLabel, type ObjectType } from '@/lib/project-template'
import { projectSummary } from '@/lib/project-format'

type Kind = 'all' | 'apartment' | 'house' | 'commercial' | 'other'
type Group = 'none' | 'complex' | 'city' | 'district' | 'street' | 'type'
type Sort = 'new' | 'title' | 'address'

const kinds: { id: Kind; label: string; icon: typeof Home; match: (t: ObjectType | null | undefined) => boolean }[] = [
  { id: 'all', label: 'Усі', icon: Layers, match: () => true },
  { id: 'apartment', label: 'Квартири', icon: Building2, match: (t) => t === 'apartment' },
  { id: 'house', label: 'Будинки', icon: Home, match: (t) => t === 'house' || t === 'land' },
  { id: 'commercial', label: 'Комерція', icon: Store, match: (t) => t === 'commercial' || t === 'office' },
  { id: 'other', label: 'Інше', icon: MapPin, match: (t) => !t || t === 'other' },
]

const groups: { id: Group; label: string }[] = [
  { id: 'none', label: 'Без групування' },
  { id: 'complex', label: 'ЖК / містечко / кооператив' },
  { id: 'city', label: 'Місто' },
  { id: 'district', label: 'Район' },
  { id: 'street', label: 'Вулиця' },
  { id: 'type', label: 'Тип об’єкта' },
]

const emptyGroup: Record<Group, string> = {
  none: '', complex: 'Окремі об’єкти (без ЖК)', city: 'Місто не вказано', district: 'Район не вказано', street: 'Вулицю не вказано', type: 'Тип не вказано',
}

// Street without the house number: "вул. Генуезька, 3" → "вул. Генуезька".
const streetName = (street: string) => street.split(',')[0].replace(/\s+\d+[\w/-]*$/u, '').trim()
const key = (value: string | null | undefined) => value?.trim().toLowerCase() ?? ''
const uniq = (values: (string | null | undefined)[]) => {
  const seen = new Map<string, string>()
  for (const v of values) if (v?.trim() && !seen.has(key(v))) seen.set(key(v), v.trim())
  return [...seen.values()].sort((a, b) => a.localeCompare(b, 'uk'))
}

function groupLabel(project: Project, group: Group) {
  switch (group) {
    case 'complex': return project.complex_name?.trim() || ''
    case 'city': return project.city?.trim() || ''
    case 'district': return project.district?.trim() ? [project.district.trim(), project.city?.trim()].filter(Boolean).join(' · ') : ''
    case 'street': return project.street ? streetName(project.street) : ''
    case 'type': return project.object_type ? objectTypeLabel[project.object_type] : ''
    default: return ''
  }
}

// Search, filters and grouping for the studio's project list.
export function ProjectBrowser({ projects, renderList }: { projects: Project[]; renderList: (list: Project[]) => ReactNode }) {
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState<Kind>('all')
  const [city, setCity] = useState('')
  const [district, setDistrict] = useState('')
  const [group, setGroup] = useState<Group>('complex')
  const [sort, setSort] = useState<Sort>('new')

  const cities = useMemo(() => uniq(projects.map((p) => p.city)), [projects])
  const districts = useMemo(() => uniq(projects.filter((p) => !city || key(p.city) === key(city)).map((p) => p.district)), [projects, city])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const kindMatch = kinds.find((k) => k.id === kind)!.match
    const list = projects.filter((p) => {
      if (!kindMatch(p.object_type)) return false
      if (city && key(p.city) !== key(city)) return false
      if (district && key(p.district) !== key(district)) return false
      if (!q) return true
      const summary = projectSummary(p)
      return [p.title, p.location, p.city, p.district, p.complex_name, p.street, p.unit, p.project_type, ...summary.clients]
        .some((v) => v?.toLowerCase().includes(q))
    })
    const byAddress = (p: Project) => [p.city, p.district, p.complex_name, p.street, p.unit].map((v) => v ?? '').join('|')
    return list.sort((a, b) => sort === 'title'
      ? a.title.localeCompare(b.title, 'uk')
      : sort === 'address'
        ? byAddress(a).localeCompare(byAddress(b), 'uk', { numeric: true })
        : (b.created_at ?? '').localeCompare(a.created_at ?? ''))
  }, [projects, query, kind, city, district, sort])

  const grouped = useMemo(() => {
    if (group === 'none') return null
    const map = new Map<string, { label: string; items: Project[] }>()
    for (const p of filtered) {
      const label = groupLabel(p, group)
      const k = key(label)
      if (!map.has(k)) map.set(k, { label: label || emptyGroup[group], items: [] })
      map.get(k)!.items.push(p)
    }
    return [...map.entries()]
      .sort(([a, x], [b, y]) => (a === '' ? 1 : 0) - (b === '' ? 1 : 0) || y.items.length - x.items.length || x.label.localeCompare(y.label, 'uk'))
      .map(([, value]) => value)
  }, [filtered, group])

  const filtersOn = Boolean(query || kind !== 'all' || city || district)
  const reset = () => { setQuery(''); setKind('all'); setCity(''); setDistrict('') }

  return (
    <div className="pb">
      <div className="pb-kinds" role="tablist" aria-label="Тип об’єкта">
        {kinds.map(({ id, label, icon: Icon, match }) => {
          const count = projects.filter((p) => match(p.object_type)).length
          if (id !== 'all' && count === 0) return null
          return (
            <button key={id} type="button" role="tab" aria-selected={kind === id} className={kind === id ? 'is-active' : ''} onClick={() => setKind(id)}>
              <Icon /> {label} <i>{count}</i>
            </button>
          )
        })}
      </div>

      <div className="pb-bar">
        <label className="cl-search pb-search">
          <Search />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Пошук: назва, ЖК, вулиця, клієнт…" aria-label="Пошук проєктів" />
          {query && <button type="button" className="pb-clear" onClick={() => setQuery('')} aria-label="Очистити пошук"><X /></button>}
        </label>
        {cities.length > 0 && (
          <label className="pb-select"><span>Місто</span>
            <select value={city} onChange={(event) => { setCity(event.target.value); setDistrict('') }}>
              <option value="">усі</option>
              {cities.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
        )}
        {districts.length > 0 && (
          <label className="pb-select"><span>Район</span>
            <select value={district} onChange={(event) => setDistrict(event.target.value)}>
              <option value="">усі</option>
              {districts.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </label>
        )}
        <label className="pb-select"><span>Групувати</span>
          <select value={group} onChange={(event) => setGroup(event.target.value as Group)}>
            {groups.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
          </select>
        </label>
        <label className="pb-select"><span>Сортувати</span>
          <select value={sort} onChange={(event) => setSort(event.target.value as Sort)}>
            <option value="new">спершу нові</option>
            <option value="title">за назвою</option>
            <option value="address">за адресою</option>
          </select>
        </label>
      </div>

      {filtersOn && (
        <p className="pb-found">Знайдено: <strong>{filtered.length}</strong> з {projects.length} <button type="button" className="auth-inline-link" onClick={reset}>скинути фільтри</button></p>
      )}

      {filtered.length === 0
        ? <p className="admin-muted">Нічого не знайдено. Спробуйте інший пошук або скиньте фільтри.</p>
        : grouped
          ? grouped.map((g) => (
            <section key={g.label} className="pb-group">
              <h3 className="pb-group-title"><MapPin /> {g.label} <span>{g.items.length}</span></h3>
              {renderList(g.items)}
            </section>
          ))
          : renderList(filtered)}
    </div>
  )
}
