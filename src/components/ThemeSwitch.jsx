import { useEffect, useState } from 'react'

const THEMES = [['light', '☀', 'Light'], ['dark', '☾', 'Dark'], ['auto', '◐', 'Auto']]

const saved = () => {
  try {
    return localStorage.getItem('theme') || 'dark'
  } catch {
    return 'dark'
  }
}

export default function ThemeSwitch() {
  const [theme, setTheme] = useState(saved)

  useEffect(() => {
    const system = window.matchMedia('(prefers-color-scheme: light)')
    const apply = () => {
      const light = theme === 'light' || (theme === 'auto' && system.matches)
      document.documentElement.dataset.theme = light ? 'light' : 'dark'
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#f4f7f4' : '#0b120e')
    }
    apply()
    try {
      localStorage.setItem('theme', theme)
    } catch {
      // Storage blocked: the choice lasts until the page is closed.
    }
    system.addEventListener('change', apply)
    return () => system.removeEventListener('change', apply)
  }, [theme])

  return (
    <div className="tabs theme" role="group" aria-label="Colour theme">
      {THEMES.map(([id, icon, label]) => (
        <button key={id} aria-pressed={theme === id} aria-label={label} title={label} onClick={() => setTheme(id)}>
          {icon}
        </button>
      ))}
    </div>
  )
}
