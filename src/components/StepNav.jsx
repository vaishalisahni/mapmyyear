const STEPS = [['guide', 'Get file'], ['upload', 'Upload'], ['studio', 'Create']]

export default function StepNav({ done, ready }) {
  return (
    <nav className="stepnav" aria-label="Steps">
      {STEPS.map(([id, label], i) => (
        <button key={id} className={done[i] ? 'done' : ''} disabled={id === 'studio' && !ready}
          onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })}>
          <span>{done[i] ? '✓' : i + 1}</span>
          {label}
        </button>
      ))}
    </nav>
  )
}
