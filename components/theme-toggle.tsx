'use client'

import { useEffect, useState } from 'react'
import { Moon, Sun } from 'lucide-react'

type Theme = 'light' | 'dark'

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>('light')

  useEffect(() => {
    const currentTheme = document.documentElement.dataset.theme
    if (currentTheme === 'dark' || currentTheme === 'light') {
      setTheme(currentTheme)
    }
  }, [])

  function toggleTheme() {
    const nextTheme: Theme = theme === 'light' ? 'dark' : 'light'
    document.documentElement.dataset.theme = nextTheme
    document.documentElement.style.colorScheme = nextTheme
    setTheme(nextTheme)

    try {
      window.localStorage.setItem('site-theme', nextTheme)
    } catch {
      // The theme still changes for this visit if storage is unavailable.
    }
  }

  return (
    <button
      className="header-theme-toggle"
      type="button"
      onClick={toggleTheme}
      aria-label={theme === 'light' ? 'Увімкнути темну тему' : 'Увімкнути світлу тему'}
      title={theme === 'light' ? 'Темна тема' : 'Світла тема'}
    >
      {theme === 'light' ? <Moon aria-hidden="true" /> : <Sun aria-hidden="true" />}
      <span>{theme === 'light' ? 'Темна' : 'Світла'}</span>
    </button>
  )
}
