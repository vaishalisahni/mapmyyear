import { usePopup } from './usePopup.js'

/** A select box that can be styled. `options` are [value, text] pairs. */
export default function Dropdown({ label, value, options, onChange, disabled }) {
  const { open, setOpen, box } = usePopup()
  const current = options.find(([id]) => id === value)
  return (
    <div className="field full" ref={box}>
      <span>{label}</span>
      <button type="button" className="control" aria-label={`${label}: ${current?.[1] ?? value}`} aria-expanded={open}
        disabled={disabled} onClick={() => setOpen(!open)}>
        {current?.[1] ?? value} <i aria-hidden="true">▾</i>
      </button>
      {open && !disabled && (
        <ul className="popup">
          {options.map(([id, text]) => (
            <li key={id}>
              <button type="button" aria-current={id === value} onClick={() => { onChange(id); setOpen(false) }}>{text}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
