import { useState } from 'react'
import { useLanguage } from '../i18n/index.jsx'

const STEPS = {
  android: {
    file: 'Timeline.json',
    steps: [
      'Open your phone’s Settings app (not Google Maps).',
      'Tap Location → Location services → Timeline.',
      'Tap “Export Timeline data”, then Continue.',
      'Choose where to save (Downloads is easiest) and tap Save.',
      'Wait for “Export complete”, then upload that file below.',
    ],
  },
  iphone: {
    file: 'location-history.json',
    steps: [
      'Open the Google Maps app.',
      'Tap your profile picture → Settings → Location & Privacy.',
      'Tap “Export Timeline data”.',
      'Choose “Save to Files”, pick a folder and tap Save.',
      'Come back here and upload that file.',
    ],
  },
}

export default function Guide() {
  const { t } = useLanguage()
  const [phone, setPhone] = useState(() => (/iPhone|iPad|Mac OS/.test(navigator.userAgent) ? 'iphone' : 'android'))
  const [ticked, setTicked] = useState([])
  const info = STEPS[phone]
  const count = ticked.filter((i) => i < info.steps.length).length
  const tick = (i) => setTicked((list) => (list.includes(i) ? list.filter((x) => x !== i) : [...list, i]))

  return (
    <>
      <div className="tabs" role="group" aria-label="Phone">
        {[['android', 'Android'], ['iphone', 'iPhone']].map(([id, label]) => (
          <button key={id} aria-pressed={phone === id} onClick={() => { setPhone(id); setTicked([]) }}>{label}</button>
        ))}
      </div>
      <ol className="guide">
        {info.steps.map((s, i) => (
          <li key={s}>
            <button aria-pressed={ticked.includes(i)} onClick={() => tick(i)}>
              <span>{ticked.includes(i) ? '✓' : i + 1}</span>
              {t(s)}
            </button>
          </li>
        ))}
      </ol>
      <progress value={count} max={info.steps.length} aria-label="Steps completed" />
      <p className="hint">{t(count === info.steps.length ? 'All done. Now add your file.' : 'Tap each step as you finish it.')}</p>
      <p className="hint">
        {t('File name')}: <code>{info.file}</code>. {t('Menu names can differ slightly between phone models. If Timeline is empty, it may be switched off in Google Maps.')}{' '}
        <a href="https://support.google.com/maps/answer/6258979" target="_blank" rel="noreferrer">{t('Google’s help page')}</a>
      </p>
    </>
  )
}
