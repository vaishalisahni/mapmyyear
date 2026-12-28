import { PRICE } from '../lib/pro.js'
import ProBuy from './ProBuy.jsx'
import { useLanguage } from '../i18n/index.jsx'

const FEATURES = [
  ['🏆', 'Year Wrapped ending', 'The video ends with your distance, trips, towns, longest trip and busiest month.'],
  ['📸', 'Photos on the map', 'Each photo appears when the dot reaches the time it was taken. Photos stay on your device.'],
  ['🎵', 'Your own song', 'Set automatically so the song’s drop lands on the zoom-out.'],
  ['💞', 'Couple or friends map', 'Their route is dotted white with a pink dot. Ask them first.'],
]

export default function ProPage({ account }) {
  const { t } = useLanguage()
  const badge = account.ready ? '' : t('Coming soon')
  return (
    <section className="pro-page">
      <h2>MapMyYear Pro</h2>
      <p className="price">
        <b>{PRICE}</b> {t('One-time payment')} {badge && <span>{badge}</span>}
      </p>
      <ProBuy account={account} />
      <ul>
        {FEATURES.map(([icon, title, text]) => (
          <li key={title} className="card">
            <span aria-hidden="true">{icon}</span>
            <h3>{t(title)}</h3>
            <p>{t(text)}</p>
          </li>
        ))}
      </ul>
      <a className="primary" href="#create">{t('Make my video')}</a>
    </section>
  )
}
