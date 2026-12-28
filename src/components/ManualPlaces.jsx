import { useState } from 'react'
import { useLanguage } from '../i18n/index.jsx'
import { findPlaces, MODES } from '../lib/manual.js'
import { ICONS } from '../lib/transport.js'
import DatePicker from './DatePicker.jsx'

const NAMES = { car: 'Car', flight: 'Flight', train: 'Train', bus: 'Bus', bike: 'Bike', walk: 'Walk' }

const Icon = ({ mode }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[mode]} /></svg>
)

/** For people without a Timeline file: type the places, pick how each was reached. */
export default function ManualPlaces({ rows, year, disabled, onDone }) {
  const { t } = useLanguage()
  const [stops, setStops] = useState([])
  const [query, setQuery] = useState('')
  const found = rows ? findPlaces(rows, query) : []

  const add = ([name, lat, lon]) => {
    setStops((s) => [...s, { id: Date.now(), name, lat, lon, mode: 'car', date: '' }])
    setQuery('')
  }
  const change = (id, patch) => setStops((s) => s.map((x) => (x.id === id ? { ...x, ...patch } : x)))
  const move = (i, step) =>
    setStops((s) => {
      const next = [...s]
      ;[next[i], next[i + step]] = [next[i + step], next[i]]
      return next
    })

  return (
    <div className="manual">
      <label className="search">
        {t('City or town')}
        <input type="text" value={query} autoComplete="off" disabled={disabled} placeholder={t('Start typing, for example Jaipur')}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && found[0] && add(found[0])} />
      </label>
      {found.length > 0 && (
        <ul className="found">
          {found.map((row) => (
            <li key={row.join()}>
              <button type="button" onClick={() => add(row)}>
                {row[0]} <small>{Math.abs(row[1]).toFixed(1)}°{row[1] < 0 ? 'S' : 'N'}, {Math.abs(row[2]).toFixed(1)}°{row[2] < 0 ? 'W' : 'E'}</small>
              </button>
            </li>
          ))}
        </ul>
      )}

      <ol className="stops">
        {stops.map((s, i) => (
          <li key={s.id}>
            <div className="stop-head">
              <b>{i + 1}. {s.name}</b>
              <button type="button" aria-label={`${t('Move up')}: ${s.name}`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
              <button type="button" aria-label={`${t('Move down')}: ${s.name}`} disabled={i === stops.length - 1} onClick={() => move(i, 1)}>↓</button>
              <button type="button" aria-label={`${t('Remove')}: ${s.name}`} onClick={() => setStops((x) => x.filter((y) => y.id !== s.id))}>✕</button>
            </div>
            {i > 0 && (
              <div className="modes" role="group" aria-label={t('How did you get there?')}>
                {MODES.map((m) => (
                  <button type="button" key={m} aria-pressed={s.mode === m} onClick={() => change(s.id, { mode: m })}>
                    <Icon mode={m} />
                    <small>{t(NAMES[m])}</small>
                  </button>
                ))}
              </div>
            )}
            <DatePicker label={t('Date (optional)')} value={s.date} min={`${year}-01-01`} max={`${year}-12-31`}
              onChange={(date) => change(s.id, { date })} />
          </li>
        ))}
      </ol>

      <button type="button" className="primary" disabled={disabled || stops.length < 2} onClick={() => onDone(stops)}>
        {t('Show my preview')}
      </button>
      {stops.length < 2 && <p className="hint">{t('Add at least two places, in the order you visited them.')}</p>}
    </div>
  )
}
