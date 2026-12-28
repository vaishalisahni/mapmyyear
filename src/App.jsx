import { useEffect, useMemo, useRef, useState } from 'react'
import Preview from './components/Preview.jsx'
import Guide from './components/Guide.jsx'
import Result from './components/Result.jsx'
import HeroMap from './components/HeroMap.jsx'
import StepNav from './components/StepNav.jsx'
import StylePage, { Licence, Thumb } from './components/MapPicker.jsx'
import { mapStyle } from './lib/mapStyles.js'
import { buildRoute, listYears, privatePlaces } from './lib/timeline.js'
import { useLanguage } from './i18n/index.jsx'
import Header, { useTab } from './components/Header.jsx'
import ManualPlaces from './components/ManualPlaces.jsx'
import { stopsToData } from './lib/manual.js'
import ProPage from './components/ProPage.jsx'
import Dropdown from './components/Dropdown.jsx'
import DatePicker from './components/DatePicker.jsx'
import ProPanel from './components/ProPanel.jsx'
import { usePro } from './lib/pro.js'
import { computeStats } from './lib/stats.js'
import { statsCard } from './lib/statsCard.js'
import { readPhotos, schedulePhotos } from './lib/photos.js'
import { readSong } from './lib/song.js'
import { SAMPLE_RATE } from './lib/music.js'
import { placesNearRoute } from './lib/places.js'
import { buildAnimation, FPS, TRAVEL_FRAMES } from './lib/animation.js'
import { loadFonts } from './lib/draw.js'
import { readTimeline } from './lib/readFile.js'
import { exportVideo } from './lib/export.js'
import { demoData } from './lib/demo.js'
import { track, trackVisit } from './lib/track.js'
import { reloadOnce, watchForUpdate } from './lib/update.js'

const isPhone = () => window.matchMedia('(pointer: coarse)').matches

export default function App() {
  const [data, setData] = useState(null)
  const [source, setSource] = useState('')
  const [rows, setRows] = useState(null)
  const [year, setYear] = useState('')
  const [radiusKm, setRadius] = useState(1)
  const [hook, setHook] = useState('')
  const [style, setStyle] = useState('night')
  const [fps, setFps] = useState(() => (isPhone() ? 30 : 60))
  const [reading, setReading] = useState(false)
  const [busy, setBusy] = useState(null)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const { t } = useLanguage()
  const account = usePro()
  const pro = account.pro
  const [how, setHow] = useState('file')
  const tab = useTab()
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [wrapped, setWrapped] = useState(false)
  const [photos, setPhotos] = useState([])
  const [photoNote, setPhotoNote] = useState('')
  const [song, setSong] = useState(null)
  const [songStart, setSongStart] = useState(0)
  const [friend, setFriend] = useState(null)
  const [together, setTogether] = useState(false)
  const studio = useRef(null)
  const [screen, setScreen] = useState('setup')
  const cta = useRef(null)
  const [ctaSeen, setCtaSeen] = useState(true)
  const [over, setOver] = useState(false)
  const [update, setUpdate] = useState('')

  useEffect(() => watchForUpdate(setUpdate), [])
  // Reload straight away if nothing would be lost; otherwise the banner lets the user choose.
  useEffect(() => {
    if (update && !data && !reading && !hook) reloadOnce(update)
  }, [update, data, reading, hook])

  useEffect(trackVisit, [])

  useEffect(() => {
    const places = fetch(`${import.meta.env.BASE_URL}places.json`).then((r) => {
      if (!r.ok) throw new Error('Could not load place names. Refresh the page.')
      return r.json()
    })
    Promise.all([places, loadFonts()])
      .then(([r]) => setRows(r))
      .catch((e) => setError(e.message))
  }, [])

  const built = useMemo(() => {
    if (!data || !rows || !year) return {}
    try {
      // Hide both people's home and work from both routes.
      const mine = privatePlaces(data)
      const theirs = friend ? privatePlaces(friend.data) : []
      const range = { year, radiusKm, from, to }
      const route = buildRoute(data, { ...range, alsoPrivate: theirs })
      const second = friend && buildRoute(friend.data, { ...range, alsoPrivate: mine })
      const places = placesNearRoute(rows, second ? [...route, ...second] : route)
      const anim = buildAnimation(route, places, { friend: second, together, extraSeconds: wrapped ? 4 : 0 })
      const stats = computeStats(data, range, route, places)
      return { anim, stats, km: route.at(-1).km, hidden: mine.length }
    } catch (e) {
      return { error: e.message }
    }
  }, [data, rows, year, radiusKm, from, to, friend, together, wrapped])

  const slots = useMemo(
    () => (built.anim ? schedulePhotos(photos, built.anim.dots, TRAVEL_FRAMES, FPS * 1.6) : []),
    [built, photos],
  )

  // Setting up, previewing and choosing a style each get the whole page.
  const view = built.anim ? screen : 'setup'
  useEffect(() => {
    document.documentElement.dataset.screen = view
    window.scrollTo(0, 0)
  }, [view])

  // The bar at the bottom appears only while the main button is out of sight.
  useEffect(() => {
    if (!cta.current) return
    const watch = new IntersectionObserver(([entry]) => setCtaSeen(entry.isIntersecting))
    watch.observe(cta.current)
    return () => watch.disconnect()
  }, [view])

  // A finished video no longer matches once any setting changes.
  useEffect(() => setResult(null), [built, hook, fps, style, slots, song, songStart])

  // Start the song so that its drop lands on the zoom-out, which comes later with two journeys.
  const travelSeconds = friend && !together ? 48 : 24
  useEffect(() => {
    if (song) setSongStart(Math.max(0, Math.min(song.drop - travelSeconds, song.buffer.duration - 28)))
  }, [song, travelSeconds])
  useEffect(() => () => result && [result.mp4Url, result.zipUrl].forEach(URL.revokeObjectURL), [result])

  async function onPhotos(files) {
    const { photos: read, skipped } = await readPhotos(files)
    setPhotos(read)
    setPhotoNote(`${read.length} photos added${skipped ? `, ${skipped} could not be opened (try JPEG)` : ''}. Photos outside the trip dates show at the start or end.`)
  }

  async function onSong(file) {
    if (!file) return
    setError('')
    try {
      const read = await readSong(file, SAMPLE_RATE)
      setSong(read)
    } catch {
      setError('Could not open that song. Try an MP3 or M4A file.')
    }
  }

  async function onFriend(file) {
    if (!file) return
    setError('')
    try {
      setFriend({ data: await readTimeline(file), name: file.name })
    } catch (e) {
      setError(e.message)
    }
  }

  const clear = (what) => {
    if (what === 'song') setSong(null)
    if (what === 'friend') setFriend(null)
    if (what === 'photos') {
      setPhotos([])
      setPhotoNote('')
    }
  }

  async function onStatsCard() {
    const blob = await statsCard(built.stats, from || to ? 'My trip' : String(year))
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `travel_stats_${year}.png`
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 10000)
  }

  function use(json, name) {
    const years = listYears(json)
    if (!years.length) throw new Error('No dated entries in this file.')
    setData(json)
    setFrom('')
    setTo('')
    setSource(name)
    setYear(years[0])
    setScreen('studio')
  }

  async function onFile(file) {
    if (!file) return
    setError('')
    setData(null)
    setReading(true)
    try {
      use(await readTimeline(file), file.name)
      track('upload')
    } catch (e) {
      setError(e.message)
    }
    setReading(false)
  }

  async function onExport() {
    cta.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setError('')
    setBusy({ label: 'Starting', p: 0 })
    try {
      const out = await exportVideo(built.anim, { year, hook, fps, style, photos: slots, wrapped: wrapped && built.stats, song, songStart }, (label, p) => setBusy({ label, p }))
      track(source.startsWith('Demo data') ? 'demo_video' : 'video')
      const file = new File([out.mp4], `${out.name}.mp4`, { type: 'video/mp4' })
      setResult({ name: out.name, file, mp4Url: URL.createObjectURL(out.mp4), zipUrl: URL.createObjectURL(out.zip) })
    } catch (e) {
      setError(e.message)
    }
    setBusy(null)
  }

  const km = built.anim && Math.round(built.km).toLocaleString('en-IN')

  return (
    <>
      {update && data && !busy && (
        <div className="update" role="status">
          {t('A new version is ready. Download your video first, as refreshing clears your file.')}
          <button onClick={() => window.location.reload()}>{t('Refresh')}</button>
        </div>
      )}

      <Header tab={tab} onHome={() => {
        setScreen('setup')
        window.scrollTo(0, 0)
      }} />

      <header className="hero">
        <div>
          <h1>{t('Turn your Google Maps Timeline into a travel video')}</h1>
          <p>{t('A 28-second vertical animation of everywhere you went, made from your Google Maps Timeline.')}</p>
          <ul className="chips">
            <li>{t('Free')}</li>
            <li>{t('No sign-up')}</li>
            <li>{t('Music included')}</li>
            <li>{t('File stays on your device')}</li>
          </ul>
          <button className="primary start" onClick={() => document.getElementById('upload').scrollIntoView()}>
            {t('Make my video')}
          </button>
        </div>
        <HeroMap />
      </header>

      <StepNav ready={!!built.anim} done={[!!data, !!data, !!result]} onStudio={() => setScreen('studio')} />

      <main>
        <div className={`setup${how === 'manual' ? ' typing' : ''}`}>
        <details className="card" id="guide" open={!window.matchMedia('(max-width: 759px)').matches || undefined}>
          <summary><h2><span>1</span> {t('Get your Timeline file')}</h2></summary>
          <Guide />
        </details>

        <section className="card" id="upload">
          <h2><span>2</span> {how === 'file' ? t('Add your file') : t('Add your places')}</h2>
          <div className="how" role="group" aria-label={t('How do you want to start?')}>
            {[['file', '⬆', 'Upload Timeline file', 'Google Maps export (.json or .zip)'],
              ['manual', '✍️', 'Add places yourself', 'No Timeline needed']].map(([id, icon, title, note]) => (
              <button type="button" key={id} aria-pressed={how === id} disabled={!!busy} onClick={() => setHow(id)}>
                <span aria-hidden="true">{icon}</span>
                <b>{t(title)}</b>
                <small>{t(note)}</small>
              </button>
            ))}
          </div>
          <div hidden={how !== 'file'}>
          <label className={`drop${over ? ' over' : ''}`}
            onDragOver={(e) => {
              e.preventDefault()
              setOver(true)
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault()
              setOver(false)
              if (!busy) onFile(e.dataTransfer.files[0])
            }}>
            <input type="file" accept=".json,.zip,application/json,application/zip" disabled={!!busy || reading}
              onChange={(e) => {
                onFile(e.target.files[0])
                e.target.value = ''
              }} />
            <span className="drop-icon" aria-hidden="true">{source ? '✓' : '⬆'}</span>
            <strong>{reading ? t('Reading your file…') : source ? t(source) : isPhone() ? t('Tap to choose your file') : t('Drop your file here')}</strong>
            <small>{source ? t('Choose a different file') : isPhone() ? '.json / .zip' : `${t('or click to choose')} · .json / .zip`}</small>
          </label>
          <button className="secondary demo" disabled={!!busy} onClick={() => {
            setError('')
            use(demoData(), 'Demo data (not real travel)')
          }}>
            {t('No file yet? Try it with demo data')}
          </button>
          <p className="hint">{t('Read inside your browser and never uploaded. Only map images are downloaded.')}</p>
          </div>
          <div hidden={how !== 'manual'}>
          <ManualPlaces rows={rows} year={new Date().getFullYear()} disabled={!!busy}
            onDone={(stops) => {
              setError('')
              use(stopsToData(stops, new Date().getFullYear()), t('Places you added'))
            }} />
          </div>
          {(error || built.error) && <p className="error" role="alert">{error || built.error}</p>}
        </section>
        </div>

        <section className={`studio${built.anim ? '' : ' empty'}`} id="studio" ref={studio}>
          {built.anim && (
            <>
              <div className="studio-head">
                <div>
                  <h2 className="title">{t('Preview and create')}</h2>
                  <p className="hint">{t('Check your map, adjust the trip, then create your video.')}</p>
                </div>
                <StepNav ready done={[true, true, !!result]} current={2} onStudio={() => {}} onSetup={() => setScreen('setup')} />
              </div>
              <div className="filebar">
                <p>{how === 'file' && <b>{t('Timeline file')}: </b>}{t(source)}</p>
                <button type="button" className="secondary" disabled={!!busy} onClick={() => setScreen('setup')}>
                  {how === 'file' ? t('Change file') : t('Change places')}
                </button>
              </div>
              <div className="studio-grid">
                <Preview anim={built.anim} year={year} hook={hook} style={style} photos={slots} wrapped={wrapped && built.stats} song={song} songStart={songStart} paused={(!!busy) || tab !== 'create' || view !== 'studio'} />
                <div className="controls">
                  <div className="stats">
                    <div><b>{km}</b><small>{t('km in {year}', { year })}</small></div>
                    <div><b>{built.hidden}</b><small>{t('home/work places hidden')}</small></div>
                  </div>
                  {built.hidden === 0 && how === 'file' && (
                    <p className="error">{t('No home or work is marked in this file, so nothing is hidden. Check the preview before sharing.')}</p>
                  )}

                  <div className="card style-now">
                    <h3 className="group">{t('Style')}</h3>
                    <Thumb style={mapStyle(style)} />
                    <p><b>{mapStyle(style).name}</b><Licence style={mapStyle(style)} /></p>
                    <button type="button" className="secondary" disabled={!!busy} onClick={() => setScreen('styles')}>
                      {t('Change style')} ›
                    </button>
                  </div>

                  <div className="card trip">
                    <h3 className="group">{t('Your trip')}</h3>
                    <Dropdown label={t('Year')} value={String(year)} disabled={!!busy}
                      options={listYears(data).map((y) => [String(y), String(y)])}
                      onChange={(y) => {
                        setYear(y)
                        setFrom('')
                        setTo('')
                      }} />
                    <div className="dates">
                      <DatePicker label={t('Trip from (optional)')} value={from} min={`${year}-01-01`} max={to || `${year}-12-31`}
                        onChange={setFrom} disabled={!!busy} />
                      <DatePicker label={t('Trip to (optional)')} value={to} min={from || `${year}-01-01`} max={`${year}-12-31`}
                        onChange={setTo} disabled={!!busy} />
                    </div>
                    <label>
                      <span className="between">{t('Hide home and work within {km} km', { km: radiusKm })}<b>{radiusKm} km</b></span>
                      <input type="range" min="0.5" max="3" step="0.25" value={radiusKm} disabled={!!busy}
                        onChange={(e) => setRadius(Number(e.target.value))} />
                      <small>{t('Routes meet at a point near, not on, each hidden place.')}</small>
                    </label>
                    <label>
                      {t('Opening line (optional)')}
                      <input type="text" value={hook} maxLength={90} disabled={!!busy}
                        placeholder={t('I thought I barely travelled…')} onChange={(e) => setHook(e.target.value)} />
                    </label>
                    <Dropdown label={t('Smoothness')} value={fps} disabled={!!busy} onChange={setFps}
                      options={[[30, t('30 fps — faster, best for phones')], [60, t('60 fps — smoother, slower to make')]]} />
                  </div>

                  <div className="card">
                    <h3 className="group">{t('Extras')}</h3>
                    <label className="check">
                      <span aria-hidden="true">🏆</span>
                      {t('Year Wrapped ending (adds 4 seconds)')}
                      <input type="checkbox" role="switch" checked={wrapped} disabled={!!busy} onChange={(e) => setWrapped(e.target.checked)} />
                    </label>
                    <button type="button" className="secondary wide" onClick={onStatsCard} disabled={!!busy}>
                      📊 {t('Download stats card (image)')}
                    </button>
                  </div>

                  <div className="cta" ref={cta}>
                    {busy ? (
                      <div role="status">
                        <progress value={busy.p} max="1" />
                        <p>{t('{step}… {percent}% — keep this screen open', { step: t(busy.label), percent: Math.round(busy.p * 100) })}</p>
                      </div>
                    ) : result ? (
                      <Result result={result} />
                    ) : (
                      <>
                        <button className="primary" onClick={onExport}>{t('Create my video')}</button>
                        <small>MP4 · 9:16 · {Math.round(built.anim.cameras.length / FPS)} s · {t('Made inside your browser')}</small>
                      </>
                    )}
                    {error && <p className="error" role="alert">{t(error)}</p>}
                  </div>

                  <ProPanel account={account} pro={pro} disabled={!!busy} onPhotos={onPhotos}
                    photoNote={photoNote} onSong={onSong} song={song} songStart={songStart} setSongStart={setSongStart}
                    onFriend={onFriend} friendName={friend?.name} together={together} setTogether={setTogether} clear={clear} />
                </div>
              </div>
              {view === 'studio' && !ctaSeen && !busy && !result && (
                <div className="bar">
                  <span><b>{year}</b> · {km} km · MP4 9:16</span>
                  <button className="primary" onClick={onExport}>{t('Create my video')}</button>
                </div>
              )}
            </>
          )}
        </section>

        {view === 'styles' && (
          <StylePage value={style} onBack={() => setScreen('studio')}
            onUse={(id) => {
              setStyle(id)
              setScreen('studio')
            }} />
        )}

        <section className="card faq">
          <h2>{t('Questions')}</h2>
          <details>
            <summary>{t('How do I make a travel video from Google Maps Timeline?')}</summary>
            <p>{t('Export your Timeline from your phone, add the file here, check the preview and tap Create my video. You get a 28-second vertical video for Instagram Reels, Stories or Shorts.')}</p>
          </details>
          <details>
            <summary>{t('Is my location data safe?')}</summary>
            <p>{t('Your file is processed only in your browser and is not sent to this site. We count visits, unique visitors, files added and videos made as daily totals. No names, IP addresses or locations are saved: to avoid counting you twice, a one-way code made from your IP address is kept for up to two days, then deleted. The map images are loaded from EOX, whose server can see which map areas your browser asked for.')}</p>
            {account.ready && <p>{t('If you buy Pro, your Google email and payment ID are saved so that Pro works on your other devices. Google handles sign-in and Razorpay handles the payment.')}</p>}
          </details>
          <details>
            <summary>{t('How long does it take?')}</summary>
            <p>{t('A few minutes, depending on your device and internet. A laptop is faster than a phone.')}</p>
          </details>
          <details>
            <summary>{t('Which browsers work?')}</summary>
            <p>{t('Recent Chrome or Edge, and Safari on iOS 17 or newer. If creating the video fails on a phone, try 30 fps or a laptop.')}</p>
          </details>
          <details>
            <summary>{t('Can I use the video anywhere?')}</summary>
            <p>{t('It depends on the map style. Each style shows its licence in the picker. Dark and Bright satellite are for non-commercial use only. Keep the map credit at the bottom of the video whichever you choose.')}</p>
          </details>
        </section>
        <ProPage account={account} />
      </main>

      <footer>
        Maps: <a href="https://cloudless.eox.at" target="_blank" rel="noreferrer">Sentinel-2 cloudless</a> and <a href="https://maps.eox.at" target="_blank" rel="noreferrer">EOX maps</a> (© OpenStreetMap contributors) ·
        Place names: <a href="https://www.geonames.org" target="_blank" rel="noreferrer">GeoNames</a> (CC BY 4.0) ·
        Not affiliated with Google.
      </footer>
    </>
  )
}
