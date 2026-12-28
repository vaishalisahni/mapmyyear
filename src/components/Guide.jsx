import { useState } from 'react'

const STEPS = {
  android: {
    file: 'Timeline.json',
    en: [
      'Open your phone’s Settings app (not Google Maps).',
      'Tap Location → Location services → Timeline.',
      'Tap “Export Timeline data”, then Continue.',
      'Choose where to save (Downloads is easiest) and tap Save.',
      'Wait for “Export complete”, then upload that file below.',
    ],
    hi: [
      'Phone ki Settings app kholo (Google Maps nahi).',
      'Location → Location services → Timeline par tap karo.',
      '“Export Timeline data” dabao, phir Continue.',
      'Save karne ki jagah chuno (Downloads sabse aasaan) aur Save dabao.',
      '“Export complete” aane ke baad wahi file neeche upload karo.',
    ],
  },
  iphone: {
    file: 'location-history.json',
    en: [
      'Open the Google Maps app.',
      'Tap your profile picture → Settings → Location & Privacy.',
      'Tap “Export Timeline data”.',
      'Choose “Save to Files”, pick a folder and tap Save.',
      'Come back here and upload that file.',
    ],
    hi: [
      'Google Maps app kholo.',
      'Apni profile photo → Settings → Location & Privacy par jao.',
      '“Export Timeline data” par tap karo.',
      '“Save to Files” chuno, folder select karke Save dabao.',
      'Yahan wapas aakar wahi file upload karo.',
    ],
  },
}

export default function Guide() {
  const [phone, setPhone] = useState(() => (/iPhone|iPad|Mac OS/.test(navigator.userAgent) ? 'iphone' : 'android'))
  const [lang, setLang] = useState('en')
  const [ticked, setTicked] = useState([])
  const info = STEPS[phone]
  const count = ticked.filter((i) => i < info.en.length).length
  const tick = (i) => setTicked((t) => (t.includes(i) ? t.filter((x) => x !== i) : [...t, i]))

  return (
    <>
      <div className="row">
        <div className="tabs" role="group" aria-label="Your phone">
          {[['android', 'Android'], ['iphone', 'iPhone']].map(([id, label]) => (
            <button key={id} aria-pressed={phone === id} onClick={() => { setPhone(id); setTicked([]) }}>{label}</button>
          ))}
        </div>
        <div className="tabs small" role="group" aria-label="Language">
          {[['en', 'English'], ['hi', 'Hinglish']].map(([id, label]) => (
            <button key={id} aria-pressed={lang === id} onClick={() => setLang(id)}>{label}</button>
          ))}
        </div>
      </div>
      <ol className="guide">
        {info[lang].map((s, i) => (
          <li key={s}>
            <button aria-pressed={ticked.includes(i)} onClick={() => tick(i)}>
              <span>{ticked.includes(i) ? '✓' : i + 1}</span>
              {s}
            </button>
          </li>
        ))}
      </ol>
      <progress value={count} max={info.en.length} aria-label="Steps completed" />
      <p className="hint">
        {count === info.en.length
          ? lang === 'en' ? 'All done. Now add your file.' : 'Ho gaya! Ab apni file add karo.'
          : lang === 'en' ? 'Tap each step as you finish it.' : 'Har step poora hone par us par tap karo.'}
      </p>
      <p className="hint">
        File name: <code>{info.file}</code>.{' '}
        {lang === 'en'
          ? 'Menu names can differ slightly between phone models. If Timeline is empty, it may be switched off in Google Maps.'
          : 'Phone ke hisaab se menu ke naam thode alag ho sakte hain. Timeline khaali ho to Google Maps mein woh band ho sakti hai.'}{' '}
        <a href="https://support.google.com/maps/answer/6258979" target="_blank" rel="noreferrer">Google’s help page</a>
      </p>
    </>
  )
}
