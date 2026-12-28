import { useEffect, useState } from 'react'
import { LanguageMenu, useLanguage } from '../i18n/index.jsx'
import ThemeSwitch from './ThemeSwitch.jsx'

const TABS = [['create', 'Create', '🎬'], ['pro', 'Pro', '✨'], ['faq', 'Questions', '❓']]
const current = () => TABS.find(([id]) => window.location.hash === `#${id}`)?.[0] ?? 'create'

/** The open tab, kept in the address bar so each one can be linked to. */
export function useTab() {
  const [tab, setTab] = useState(current)
  useEffect(() => {
    const change = () => {
      setTab(current())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  // The stylesheet hides the other tabs, so an uploaded file and preview are never lost.
  useEffect(() => {
    document.documentElement.dataset.tab = tab
  }, [tab])
  return tab
}

export default function Header({ tab, onHome }) {
  const { t } = useLanguage()
  return (
    <div className="topbar">
      <a className="brand" href="#create" onClick={onHome}>📍 MapMyYear</a>
      <nav className="tabbar" aria-label="Sections">
        {TABS.map(([id, label, icon]) => (
          <a key={id} href={`#${id}`} aria-current={tab === id ? 'page' : undefined}>
            <span aria-hidden="true">{icon}</span>
            {t(label)}
          </a>
        ))}
      </nav>
      <div className="tools">
        <LanguageMenu />
        <ThemeSwitch />
      </div>
    </div>
  )
}
