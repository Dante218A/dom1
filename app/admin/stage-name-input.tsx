'use client'

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, HardHat, Palette, Shapes } from 'lucide-react'
import { stageGroup, STAGE_NAME_GROUPS, type StageGroupId } from '@/lib/project-template'

const groupMeta: Record<StageGroupId, { label: string; icon: typeof Palette }> = {
  design: { label: STAGE_NAME_GROUPS[0].label, icon: Palette },
  build: { label: STAGE_NAME_GROUPS[1].label, icon: HardHat },
  other: { label: 'Інші назви з шаблонів', icon: Shapes },
}
const groupOrder: StageGroupId[] = ['design', 'build', 'other']

// Stage name field: pick a typical name from the list or type any other.
// The list floats above everything (fixed position), so scrolling containers
// and dialogs never cut it off.
export function StageNameInput({ value, onChange, names, used, label, autoFocus }: {
  value: string
  onChange: (value: string) => void
  names: string[]
  /** Names already taken by other stages (lower case) — shown last, marked. */
  used: Set<string>
  label: string
  autoFocus?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState('')
  const [active, setActive] = useState(0)
  const [box, setBox] = useState<{ top: number; left: number; width: number; up: boolean } | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const listId = useId()

  const query = filter.trim().toLowerCase()
  const current = value.trim().toLowerCase()
  // Names split into design / construction / other, numbered within each group
  // in working order (the number stays the same while filtering).
  const groups = groupOrder.map((id) => ({
    id,
    items: names.filter((name) => stageGroup(name) === id).map((name, i) => ({ name, number: i + 1 }))
      .filter(({ name }) => !query || name.toLowerCase().includes(query)),
  })).filter((group) => group.items.length > 0)
  const options = groups.flatMap((group) => group.items.map((item) => item.name))

  function show(withFilter: string) {
    setFilter(withFilter)
    setActive(0)
    setOpen(true)
  }
  function choose(name: string) {
    onChange(name)
    setOpen(false)
    input.current?.focus()
  }

  useEffect(() => {
    if (autoFocus) { input.current?.scrollIntoView({ block: 'nearest' }); input.current?.focus({ preventScroll: true }); show('') }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Place the list under the field (or above it when there is no room below).
  useLayoutEffect(() => {
    if (!open) return
    const place = () => {
      const rect = input.current?.getBoundingClientRect()
      if (!rect) return
      const below = window.innerHeight - rect.bottom
      setBox({ top: below < 240 && rect.top > below ? rect.top - 4 : rect.bottom + 4, left: rect.left, width: Math.max(rect.width, 260), up: below < 240 && rect.top > below })
    }
    place()
    window.addEventListener('resize', place)
    document.addEventListener('scroll', place, true)
    return () => { window.removeEventListener('resize', place); document.removeEventListener('scroll', place, true) }
  }, [open])

  useEffect(() => {
    if (!open) return
    const close = (event: MouseEvent) => {
      const target = event.target as Node
      if (!input.current?.parentElement?.contains(target) && !list.current?.contains(target)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  useEffect(() => {
    list.current?.querySelector('[data-active=true]')?.scrollIntoView({ block: 'nearest' })
  }, [active, open])

  return (
    <span className="tpl-title-combo">
      <input
        ref={input}
        className="tpl-stage-title"
        value={value}
        onChange={(event) => { onChange(event.target.value); show(event.target.value) }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') { event.preventDefault(); if (!open) show(''); else setActive((i) => Math.min(i + 1, options.length - 1)) }
          else if (event.key === 'ArrowUp') { event.preventDefault(); setActive((i) => Math.max(i - 1, 0)) }
          else if (event.key === 'Enter' && open && options[active]) { event.preventDefault(); choose(options[active]) }
          else if (event.key === 'Escape' && open) { event.preventDefault(); event.stopPropagation(); event.nativeEvent.stopImmediatePropagation(); setOpen(false) }
          else if (event.key === 'Tab') setOpen(false)
        }}
        placeholder="Оберіть зі списку або впишіть свою назву"
        maxLength={160}
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-label={label}
      />
      <button
        type="button"
        className={`tpl-title-pick${open ? ' is-open' : ''}`}
        tabIndex={-1}
        aria-label="Показати варіанти назв"
        title="Обрати назву зі списку"
        onClick={() => { if (open) setOpen(false); else { input.current?.focus(); show('') } }}
      ><ChevronDown /></button>

      {open && box && createPortal(
        <ul
          ref={list}
          id={listId}
          role="listbox"
          className={`tpl-name-list${box.up ? ' is-up' : ''}`}
          style={{ top: box.top, left: box.left, width: box.width }}
        >
          {options.length === 0 && <li className="tpl-name-empty">Такої назви в списку немає — вона збережеться так, як ви її вписали.</li>}
          {groups.map((group) => {
            const { label, icon: Icon } = groupMeta[group.id]
            return (
              <li key={group.id} role="presentation" className={`tpl-name-group is-${group.id}`}>
                <span className="tpl-name-group-title"><Icon /> {label}</span>
                <ul role="group" aria-label={label}>
                  {group.items.map(({ name, number }) => {
                    const index = options.indexOf(name)
                    const isCurrent = name.toLowerCase() === current
                    const taken = used.has(name.toLowerCase()) && !isCurrent
                    return (
                      <li
                        key={name}
                        role="option"
                        aria-selected={isCurrent}
                        data-active={index === active}
                        className={taken ? 'is-taken' : ''}
                        onMouseEnter={() => setActive(index)}
                        onMouseDown={(event) => { event.preventDefault(); choose(name) }}
                      >
                        <i className="tpl-name-num">{number}</i>
                        <span>{name}</span>
                        {isCurrent ? <Check /> : taken ? <small>вже є</small> : null}
                      </li>
                    )
                  })}
                </ul>
              </li>
            )
          })}
        </ul>,
        document.body,
      )}
    </span>
  )
}
