import { useState } from 'react'
import AppIcon from './AppIcon.jsx'
import { useLanguage } from '../i18n/index.jsx'

const APPS = [
  ['WhatsApp', '#25d366', 'https://web.whatsapp.com/'],
  ['Instagram', '#d6249f', 'https://www.instagram.com/'],
  ['YouTube', '#ff0000', 'https://www.youtube.com/upload'],
  ['Facebook', '#1877f2', 'https://www.facebook.com/'],
]
const SITE = 'https://mapmyyear-black.vercel.app/'

export default function Result({ result }) {
  const { t } = useLanguage()
  const [hint, setHint] = useState('')
  const [saved, setSaved] = useState('') // the video already downloaded, so it isn't saved twice
  // On a phone the system share list reaches every app. A web page can't pre-select one, so
  // per-app buttons are only offered on computers, where each really opens that app's page.
  const phone = matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [result.file] })

  function send(app, url) {
    window.open(url, '_blank', 'noopener')
    if (saved === result.mp4Url) {
      setHint(t('Your video is already in Downloads. Attach it in the {app} page that opened.', { app }))
      return
    }
    setHint(t('Your video is downloading. Attach it in the {app} page that opened.', { app }))
    setSaved(result.mp4Url)
    const link = document.createElement('a')
    link.href = result.mp4Url
    link.download = `${result.name}.mp4`
    link.click()
  }

  return (
    <div className="result">
      <p>🎉 {t('Your video is ready')}</p>
      <video src={result.mp4Url} controls playsInline loop />
      {phone ? (
        <button type="button" className="primary" onClick={() => navigator.share({ files: [result.file] }).catch(() => {})}>
          {t('Share / Save to phone')}
        </button>
      ) : (
        <div className="share" role="group" aria-label={t('Share to')}>
          {APPS.map(([app, color, url]) => (
            <button type="button" key={app} style={{ '--brand': color }} onClick={() => send(app, url)}>
              <i className={app.toLowerCase()}><AppIcon app={app} /></i>
              {app}
            </button>
          ))}
        </div>
      )}
      {hint && <small role="status">{hint}</small>}
      <div className="downloads">
        <a className="secondary" href={result.mp4Url} download={`${result.name}.mp4`} onClick={() => setSaved(result.mp4Url)}>{t('Download MP4')}</a>
        <a className="secondary" href={result.zipUrl} download={`${result.name}_video.zip`}>{t('Download ZIP')}</a>
      </div>
      <a className="link" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(SITE)}`}>
        {t('Tell a friend about MapMyYear')}
      </a>
    </div>
  )
}
