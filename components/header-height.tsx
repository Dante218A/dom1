'use client'

import { useEffect } from 'react'

/** Publishes the site header's height as --site-header-h so sticky bars can sit right under it. */
export function HeaderHeight() {
  useEffect(() => {
    const header = document.querySelector<HTMLElement>('.site-header')
    if (!header) return
    const sync = () => document.documentElement.style.setProperty('--site-header-h', `${header.offsetHeight}px`)
    sync()
    const observer = new ResizeObserver(sync)
    observer.observe(header)
    return () => observer.disconnect()
  }, [])
  return null
}
