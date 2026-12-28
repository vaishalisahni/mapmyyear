import { useState } from 'react'
import { useLanguage } from '../i18n/index.jsx'
import { MAP_STYLES, mapStyle, tileUrl } from '../lib/mapStyles.js'

const KINDS = { 'Non-commercial use': ['warn', '⚠', 'Non-commercial use only'], 'Commercial use OK': ['ok', '✓', 'Commercial use OK'], 'Credit required': ['info', 'ⓘ', 'Credit required'] }

export function Licence({ style }) {
  const { t } = useLanguage()
  const [kind, icon, label] = KINDS[style.licence]
  return (
    <span className={`badge ${kind}`}>
      <span aria-hidden="true">{icon}</span> {t(label)}
    </span>
  )
}

/** A fixed sample area, so choosing a style reveals nothing about the user. */
export function Thumb({ style }) {
  return (
    <span className={`thumb${style.globe ? ' globe' : ''}`}>
      <img src={style.globe ? tileUrl(style.layer, 2, 2, 1) : tileUrl(style.layer, 9, 363, 215)} alt="" loading="lazy" />
      <i style={{ background: style.shade }} />
    </span>
  )
}

/** The full-width page for choosing a map style and reading its licence. */
export default function StylePage({ value, onUse, onBack }) {
  const { t } = useLanguage()
  const [picked, setPicked] = useState(value)
  const style = mapStyle(picked)
  const [kind] = KINDS[style.licence]

  const can = ['Use it for personal videos', 'Share it with family and friends']
  if (kind === 'ok') can.push('Use it in ads, paid work and client projects')
  const cannot = kind === 'warn' ? ['Use it in ads or sponsored posts', 'Use it in paid products or client work'] : []

  return (
    <section className="styles-page">
      <button type="button" className="back" onClick={onBack}>← {t('Back to preview')}</button>
      <h2 className="title">{t('Choose a map style')}</h2>
      <p className="hint">{t('Check the licence before you use the video commercially.')}</p>
      {kind === 'warn' && (
        <p className="warning" role="status">
          <b>⚠ {t('{name} is for non-commercial use only', { name: style.name })}</b>
          {t('Pick a style marked “Commercial use OK” if the video is for business.')}
        </p>
      )}
      <div className="styles-grid">
        <div className="style-cards">
          {MAP_STYLES.map((s) => (
            <button type="button" key={s.id} aria-pressed={picked === s.id} onClick={() => setPicked(s.id)}>
              <Thumb style={s} />
              <span className="style-name">
                <b>{s.name}</b>
                <Licence style={s} />
              </span>
            </button>
          ))}
        </div>
        <aside className="card selected">
          <h3 className="group">{t('Selected style')}</h3>
          <p className="selected-name">{style.name}</p>
          <Licence style={style} />
          <h4>{t('You can')}</h4>
          <ul className="yes">{can.map((c) => <li key={c}>{t(c)}</li>)}</ul>
          {cannot.length > 0 && (
            <>
              <h4>{t('You can’t')}</h4>
              <ul className="no">{cannot.map((c) => <li key={c}>{t(c)}</li>)}</ul>
            </>
          )}
          <p className="hint">{t('Keep the map credit at the bottom of the video.')}</p>
          <div className="use">
            <button type="button" className="primary" onClick={() => onUse(picked)}>{t('Use this style')}</button>
          </div>
        </aside>
      </div>
    </section>
  )
}
