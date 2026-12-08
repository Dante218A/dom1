'use client'

import { useEffect, useRef, useState } from 'react'

// Counts a figure like "120+" up from zero when it scrolls into view.
// The final value is rendered on the server, so it is always correct
// without JavaScript and for visitors who prefer reduced motion.
export function CountUp({ value, duration = 1600 }: { value: string; duration?: number }) {
  const match = /^(\D*)(\d+)(.*)$/.exec(value)
  const target = match ? Number(match[2]) : 0
  const [shown, setShown] = useState(value)
  const ref = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const element = ref.current
    if (!match || !element) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const [, prefix, , suffix] = match
    let frame = 0
    let started = false

    const run = () => {
      const start = performance.now()
      const tick = (now: number) => {
        const progress = Math.min((now - start) / duration, 1)
        const eased = 1 - Math.pow(1 - progress, 3)
        setShown(`${prefix}${Math.round(target * eased)}${suffix}`)
        if (progress < 1) frame = requestAnimationFrame(tick)
      }
      frame = requestAnimationFrame(tick)
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !started) {
        started = true
        observer.disconnect()
        run()
      }
    }, { threshold: 0.6 })
    setShown(`${prefix}0${suffix}`)
    observer.observe(element)

    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, duration])

  return <span ref={ref} style={{ fontVariantNumeric: 'tabular-nums' }}>{shown}</span>
}
