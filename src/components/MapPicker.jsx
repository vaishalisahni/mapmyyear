import { MAP_STYLES, tileUrl } from '../lib/mapStyles.js'

export default function MapPicker({ value, onChange, disabled }) {
  return (
    <fieldset className="maps" disabled={disabled}>
      <legend>Map style</legend>
      {MAP_STYLES.map((s) => (
        <button type="button" key={s.id} aria-pressed={value === s.id} onClick={() => onChange(s.id)}>
          {/* A fixed sample area, so choosing a style reveals nothing about the user. */}
          <span className="thumb">
            <img src={tileUrl(s.layer, 9, 363, 215)} alt="" loading="lazy" />
            <i style={{ background: s.shade }} />
          </span>
          {s.name}
          <small>{s.licence}</small>
        </button>
      ))}
    </fieldset>
  )
}
