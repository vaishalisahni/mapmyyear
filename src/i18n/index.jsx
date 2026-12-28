import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { LANGUAGES, STRINGS } from './strings.js'

const Context = createContext(null)

const initial = () => {
  try {
    const saved = localStorage.getItem('lang')
    if (LANGUAGES.some(([id]) => id === saved)) return saved
  } catch {
    // Storage blocked.
  }
  const browser = navigator.language?.slice(0, 2)
  return LANGUAGES.some(([id]) => id === browser) ? browser : 'en'
}

/** Looks up the English text; falls back to it when there is no translation. */
export function translate(lang, text, vars = {}) {
  const column = LANGUAGES.findIndex(([id]) => id === lang) - 1
  const found = (column >= 0 && STRINGS[text]?.[column]) || text
  return found.replace(/\{(\w+)\}/g, (all, key) => vars[key] ?? all)
}

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(initial)
  useEffect(() => {
    document.documentElement.lang = lang
    try {
      localStorage.setItem('lang', lang)
    } catch {
      // The choice lasts until the page is closed.
    }
  }, [lang])
  const value = useMemo(() => ({ lang, setLang, t: (text, vars) => translate(lang, text, vars) }), [lang])
  return <Context.Provider value={value}>{children}</Context.Provider>
}

export const useLanguage = () => useContext(Context)

export function LanguageMenu() {
  const { lang, setLang } = useLanguage()
  const [open, setOpen] = useState(false)
  const box = useRef(null)

  useEffect(() => {
    if (!open) return
    const close = (e) => {
      if (e.type === 'keydown' ? e.key === 'Escape' : !box.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  return (
    <div className="lang" ref={box}>
      <button type="button" className="lang-toggle" aria-label="Language" aria-expanded={open} onClick={() => setOpen(!open)}>
        {lang.toUpperCase()} <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <ul className="lang-list">
          {LANGUAGES.map(([id, name]) => (
            <li key={id}>
              <button type="button" lang={id} aria-current={id === lang} onClick={() => { setLang(id); setOpen(false) }}>
                {name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
