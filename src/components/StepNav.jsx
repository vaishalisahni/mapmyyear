import { useLanguage } from '../i18n/index.jsx'
const STEPS = [['guide', 'Get file'], ['upload', 'Upload'], ['studio', 'Create']]

export default function StepNav({ done, ready, current, onStudio, onSetup }) {
  const { t } = useLanguage()
  return (
    <nav className="stepnav" aria-label="Steps">
      {STEPS.map(([id, label], i) => (
        <button key={id} className={current === i ? 'now' : done[i] ? 'done' : ''} disabled={id === 'studio' && !ready}
          onClick={() => {
            if (id === 'studio') return onStudio()
            onSetup?.()
            // Wait for the setup cards to be back on the page.
            requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }))
          }}>
          <span>{done[i] && current !== i ? '✓' : i + 1}</span>
          {t(label)}
        </button>
      ))}
    </nav>
  )
}
