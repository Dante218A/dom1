'use client'

import { useEffect, useState } from 'react'
import { Moon, Snowflake, Sun } from 'lucide-react'

type Theme = 'light' | 'dark' | 'newyear'

const themes: Theme[] = ['light', 'dark', 'newyear']

// What the button offers next, for each current theme.
const nextLabel: Record<Theme, { short: string; full: string; Icon: typeof Sun }> = {
  light: { short: 'Темна', full: 'Увімкнути темну тему', Icon: Moon },
  dark: { short: 'Новорічна', full: 'Увімкнути новорічну тему', Icon: Snowflake },
  newyear: { short: 'Світла', full: 'Увімкнути світлу тему', Icon: Sun },
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>('light')

  useEffect(() => {
    const currentTheme = document.documentElement.dataset.theme as Theme | undefined
    if (currentTheme && themes.includes(currentTheme)) setTheme(currentTheme)
  }, [])

  function toggleTheme() {
    const nextTheme = themes[(themes.indexOf(theme) + 1) % themes.length]
    document.documentElement.dataset.theme = nextTheme
    document.documentElement.style.colorScheme = nextTheme === 'light' ? 'light' : 'dark'
    setTheme(nextTheme)

    try {
      window.localStorage.setItem('site-theme', nextTheme)
    } catch {
      // The theme still changes for this visit if storage is unavailable.
    }
  }

  const { short, full, Icon } = nextLabel[theme]

  return (
    <button className="header-theme-toggle" type="button" onClick={toggleTheme} aria-label={full} title={full}>
      <Icon aria-hidden="true" />
      <span>{short}</span>
    </button>
  )
}
