import { useState } from 'react'
import { usePopup } from './usePopup.js'
import { useLanguage } from '../i18n/index.jsx'

const pad = (n) => String(n).padStart(2, '0')

/** A calendar limited to `min`…`max`. Dates are "YYYY-MM-DD" text, or '' for none. */
export default function DatePicker({ label, value, min, max, onChange, disabled }) {
  const { t, lang } = useLanguage()
  const { open, setOpen, box } = usePopup()
  const [month, setMonth] = useState('') // "YYYY-MM" being looked at
  const shown = month || (value || min).slice(0, 7)
  const [y, m] = shown.split('-').map(Number)
  const format = (date, options) => new Intl.DateTimeFormat(lang, { timeZone: 'UTC', ...options }).format(date)
  const move = (step) => setMonth(new Date(Date.UTC(y, m - 1 + step, 1)).toISOString().slice(0, 7))
  const blanks = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7 // weeks start on Monday
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const pick = (date) => {
    onChange(date)
    setMonth('')
    setOpen(false)
  }

  return (
    <div className="field" ref={box}>
      <span>{label}</span>
      <button type="button" className="control" aria-expanded={open} disabled={disabled}
        aria-label={`${label}: ${value || t('Any date')}`} onClick={() => setOpen(!open)}>
        {value ? format(new Date(value), { day: 'numeric', month: 'short', year: 'numeric' }) : t('Any date')}
        <i aria-hidden="true">📅</i>
      </button>
      {open && !disabled && (
        <div className="popup calendar" role="dialog" aria-label={label}>
          <div className="cal-head">
            <button type="button" aria-label="Previous month" disabled={shown <= min.slice(0, 7)} onClick={() => move(-1)}>‹</button>
            <b>{format(new Date(Date.UTC(y, m - 1, 1)), { month: 'long', year: 'numeric' })}</b>
            <button type="button" aria-label="Next month" disabled={shown >= max.slice(0, 7)} onClick={() => move(1)}>›</button>
          </div>
          <div className="cal-grid">
            {/* 5 January 2026 was a Monday. */}
            {[5, 6, 7, 8, 9, 10, 11].map((d) => <small key={d}>{format(new Date(Date.UTC(2026, 0, d)), { weekday: 'narrow' })}</small>)}
            {Array.from({ length: blanks }, (_, i) => <span key={`b${i}`} />)}
            {Array.from({ length: days }, (_, i) => {
              const date = `${shown}-${pad(i + 1)}`
              return (
                <button type="button" key={date} disabled={date < min || date > max} aria-pressed={date === value}
                  onClick={() => pick(date)}>{i + 1}</button>
              )
            })}
          </div>
          {value && <button type="button" className="link" onClick={() => pick('')}>{t('Clear date')}</button>}
        </div>
      )}
    </div>
  )
}
