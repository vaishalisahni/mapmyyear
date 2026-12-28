import { PRICE } from '../lib/pro.js'
import ProBuy from './ProBuy.jsx'
import { useLanguage } from '../i18n/index.jsx'

/** A large tappable tile; the real file input covers it, so keyboard and screen readers still work. */
function Pick({ icon, title, note, added, accept, multiple, onFiles, children }) {
  return (
    <div className={`pick${added ? ' added' : ''}`}>
      <label>
        <span aria-hidden="true">{added ? '✓' : icon}</span>
        <b>{title}</b>
        <small>{note}</small>
        <input type="file" accept={accept} multiple={multiple}
          onChange={(e) => {
            onFiles(e.target.files)
            e.target.value = ''
          }} />
      </label>
      {children}
    </div>
  )
}

export default function ProPanel({ account, pro, disabled, wrapped, setWrapped, onPhotos, photoNote, onSong, song, songStart, setSongStart, onFriend, friendName, together, setTogether, clear }) {
  const { t } = useLanguage()
  return (
    <details className="pro">
      <summary>
        <b>✨ MapMyYear Pro</b>
        <small>{PRICE} {t('one-time')} · {t('4 extras')}{!pro && !account.ready && ` · ${t('Coming soon')}`}</small>
      </summary>
      <ProBuy account={account} />
      <fieldset disabled={disabled || !pro}>
        <label className="check">
          <span aria-hidden="true">🏆</span>
          {t('Year Wrapped ending (adds 4 seconds)')}
          <input type="checkbox" role="switch" checked={wrapped} onChange={(e) => setWrapped(e.target.checked)} />
        </label>

        <div className="picks">
          <Pick icon="📸" title={t('Photos on the map (up to 12)')} added={!!photoNote} multiple
            accept="image/jpeg,image/png,image/webp" onFiles={onPhotos}
            note={photoNote || t('Each photo appears when the dot reaches the time it was taken. Photos stay on your device.')}>
            {photoNote && <button type="button" className="link" onClick={() => clear('photos')}>{t('Remove photos')}</button>}
          </Pick>

          <Pick icon="🎵" title={t('Your own song')} added={!!song} accept="audio/*" onFiles={(f) => onSong(f[0])}
            note={song ? song.name : t('Use music you have the right to share.')}>
            {song && <button type="button" className="link" onClick={() => clear('song')}>{t('Use the built-in music')}</button>}
          </Pick>

          <Pick icon="💞" title={t('Couple or friends map: their Timeline file')} added={!!friendName} accept=".json,.zip"
            onFiles={(f) => onFriend(f[0])} note={friendName || t('Their route is dotted white with a pink dot. Ask them first.')}>
            {friendName && <button type="button" className="link" onClick={() => clear('friend')}>{t('Remove second person')}</button>}
          </Pick>
        </div>

        {friendName && (
          <div className="tabs choice" role="group" aria-label={t('Couple or friends map: their Timeline file')}>
            <button type="button" aria-pressed={!together} onClick={() => setTogether(false)}>{t('One after the other')}</button>
            <button type="button" aria-pressed={together} onClick={() => setTogether(true)}>{t('At the same time')}</button>
          </div>
        )}

        {song && (
          <label>
            {t('{name}: start at {seconds}s', { name: song.name, seconds: songStart.toFixed(1) })}
            <input type="range" min="0" max={Math.max(0, song.buffer.duration - 28)} step="0.5" value={songStart}
              onChange={(e) => setSongStart(Number(e.target.value))} />
            <small>{t('Set automatically so the song’s drop lands on the zoom-out.')}</small>
          </label>
        )}
      </fieldset>
    </details>
  )
}
