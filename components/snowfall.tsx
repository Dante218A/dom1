'use client'

import { useEffect, useRef, useState } from 'react'

interface Flake { x: number; y: number; r: number; speed: number; drift: number; phase: number }

// Gentle falling snow, shown only while the New Year theme is on.
// Visitors who ask for reduced motion get a still sprinkle instead.
export function Snowfall() {
  const [active, setActive] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const root = document.documentElement
    const update = () => setActive(root.dataset.theme === 'newyear')
    update()
    const observer = new MutationObserver(update)
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] })
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!active) return
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let width = 0
    let height = 0
    let flakes: Flake[] = []
    let frame = 0

    const makeFlake = (y?: number): Flake => ({
      x: Math.random() * width,
      y: y ?? Math.random() * height,
      r: 1 + Math.random() * 2.6,
      speed: 0.35 + Math.random() * 0.9,
      drift: 0.3 + Math.random() * 0.7,
      phase: Math.random() * Math.PI * 2,
    })

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = width * ratio
      canvas.height = height * ratio
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      const count = Math.round(Math.min(110, Math.max(40, (width * height) / 14000)))
      flakes = Array.from({ length: count }, () => makeFlake())
    }

    const draw = () => {
      ctx.clearRect(0, 0, width, height)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)'
      for (const f of flakes) {
        ctx.beginPath()
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    const step = () => {
      for (const f of flakes) {
        f.phase += 0.01
        f.y += f.speed
        f.x += Math.sin(f.phase) * f.drift
        if (f.y > height + 5) Object.assign(f, makeFlake(-5))
        if (f.x > width + 5) f.x = -5
        if (f.x < -5) f.x = width + 5
      }
      draw()
      frame = requestAnimationFrame(step)
    }

    resize()
    window.addEventListener('resize', resize)
    if (reduceMotion) draw()
    else frame = requestAnimationFrame(step)

    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
    }
  }, [active])

  if (!active) return null
  return <canvas ref={canvasRef} className="snowfall" aria-hidden="true" />
}
