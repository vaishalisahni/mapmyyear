import { useEffect, useMemo, useRef, useState } from 'react'
import Preview from './components/Preview.jsx'
import Guide from './components/Guide.jsx'
import Result from './components/Result.jsx'
import HeroMap from './components/HeroMap.jsx'
import StepNav from './components/StepNav.jsx'
import ThemeSwitch from './components/ThemeSwitch.jsx'
import MapPicker from './components/MapPicker.jsx'
import { buildRoute, listYears, privatePlaces } from './lib/timeline.js'
import { placesNearRoute } from './lib/places.js'
import { buildAnimation } from './lib/animation.js'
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
  const studio = useRef(null)
  const scrollWhenReady = useRef(false)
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
      const route = buildRoute(data, { year, radiusKm })
      const anim = buildAnimation(route, placesNearRoute(rows, route))
      return { anim, km: route.at(-1).km, hidden: privatePlaces(data).length }
    } catch (e) {
      return { error: e.message }
    }
  }, [data, rows, year, radiusKm])

  // After a new file, move down to the preview. This waits until it is on the page.
  useEffect(() => {
    if (!built.anim || !scrollWhenReady.current) return
    scrollWhenReady.current = false
    studio.current.scrollIntoView({ behavior: 'smooth' })
  }, [built])

  // A finished video no longer matches once any setting changes.
  useEffect(() => setResult(null), [built, hook, fps, style])
  useEffect(() => () => result && [result.mp4Url, result.zipUrl].forEach(URL.revokeObjectURL), [result])

  function use(json, name) {
    const years = listYears(json)
    if (!years.length) throw new Error('No dated entries in this file.')
    setData(json)
    setSource(name)
    setYear(years[0])
    scrollWhenReady.current = true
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
    setError('')
    setBusy({ label: 'Starting', p: 0 })
    try {
      const out = await exportVideo(built.anim, { year, hook, fps, style }, (label, p) => setBusy({ label, p }))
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
          A new version is ready. Download your video first, as refreshing clears your file.
          <button onClick={() => window.location.reload()}>Refresh</button>
        </div>
      )}

      <div className="topbar">
        <ThemeSwitch />
      </div>

      <header className="hero">
        <div>
          <p className="eyebrow">MapMyYear</p>
          <h1>Turn your Google Maps Timeline into a travel video</h1>
          <p>A 28-second vertical animation of everywhere you went, made from your Google Maps Timeline.</p>
          <ul className="chips">
            <li>Free</li>
            <li>No sign-up</li>
            <li>Music included</li>
            <li>File stays on your device</li>
          </ul>
          <button className="primary start" onClick={() => document.getElementById('guide').scrollIntoView()}>
            Make my video
          </button>
        </div>
        <HeroMap />
      </header>

      <StepNav ready={!!built.anim} done={[!!data, !!data, !!result]} />

      <main>
        <div className="setup">
        <section className="card" id="guide">
          <h2><span>1</span> Get your Timeline file</h2>
          <Guide />
        </section>

        <section className="card" id="upload">
          <h2><span>2</span> Add your file</h2>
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
            <strong>{reading ? 'Reading your file…' : source || 'Tap to choose your file'}</strong>
            <small>{source ? 'Tap to choose a different file' : '.json or .zip'}</small>
          </label>
          <button className="link" disabled={!!busy} onClick={() => {
            setError('')
            use(demoData(), 'Demo data (not real travel)')
          }}>
            No file yet? Try it with demo data
          </button>
          <p className="hint">Read inside your browser and never uploaded. Only map images are downloaded.</p>
          {(error || built.error) && <p className="error" role="alert">{error || built.error}</p>}
        </section>
        </div>

        <section className={`studio${built.anim ? '' : ' empty'}`} id="studio" ref={studio}>
          {built.anim && (
            <>
              <h2><span>3</span> Preview and create</h2>
              <div className="studio-grid">
                <Preview anim={built.anim} year={year} hook={hook} style={style} paused={!!busy} />
                <div className="card controls-card">
                  <div className="stats">
                    <div><b>{km}</b><small>km in {year}</small></div>
                    <div><b>{built.hidden}</b><small>home/work places hidden</small></div>
                  </div>
                  {built.hidden === 0 && (
                    <p className="error">No home or work is marked in this file, so nothing is hidden. Check the preview before sharing.</p>
                  )}
                  <MapPicker value={style} onChange={setStyle} disabled={!!busy} />
                  <label>
                    Year
                    <select value={year} onChange={(e) => setYear(e.target.value)} disabled={!!busy}>
                      {listYears(data).map((y) => <option key={y}>{y}</option>)}
                    </select>
                  </label>
                  <label>
                    Hide home and work within {radiusKm} km
                    <input type="range" min="0.5" max="3" step="0.25" value={radiusKm} disabled={!!busy}
                      onChange={(e) => setRadius(Number(e.target.value))} />
                    <small>Routes meet at a point near, not on, each hidden place.</small>
                  </label>
                  <label>
                    Opening line (optional)
                    <input type="text" value={hook} maxLength={90} disabled={!!busy}
                      placeholder="I thought I barely travelled…" onChange={(e) => setHook(e.target.value)} />
                  </label>
                  <label>
                    Smoothness
                    <select value={fps} onChange={(e) => setFps(Number(e.target.value))} disabled={!!busy}>
                      <option value={30}>30 fps — faster, best for phones</option>
                      <option value={60}>60 fps — smoother, slower to make</option>
                    </select>
                  </label>

                  <div className="cta">
                    {busy ? (
                      <div role="status">
                        <progress value={busy.p} max="1" />
                        <p>{busy.label}… {Math.round(busy.p * 100)}% — keep this screen open</p>
                      </div>
                    ) : result ? (
                      <Result result={result} />
                    ) : (
                      <button className="primary" onClick={onExport}>Create my video</button>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </section>

        <section className="card faq">
          <h2>Questions</h2>
          <details>
            <summary>How do I make a travel video from Google Maps Timeline?</summary>
            <p>Export your Timeline from your phone, add the file here, check the preview and tap Create my video. You get a 28-second vertical video for Instagram Reels, Stories or Shorts.</p>
          </details>
          <details>
            <summary>Is my location data safe?</summary>
            <p>Your file is processed only in your browser and is not sent to this site. We count visits, unique visitors, files added and videos made as daily totals. No names, IP addresses or locations are saved: to avoid counting you twice, a one-way code made from your IP address is kept for up to two days, then deleted. The map images are loaded from EOX, whose server can see which map areas your browser asked for.</p>
          </details>
          <details>
            <summary>How long does it take?</summary>
            <p>A few minutes, depending on your device and internet. A laptop is faster than a phone.</p>
          </details>
          <details>
            <summary>Which browsers work?</summary>
            <p>Recent Chrome or Edge, and Safari on iOS 17 or newer. If creating the video fails on a phone, try 30 fps or a laptop.</p>
          </details>
          <details>
            <summary>Can I use the video anywhere?</summary>
            <p>It depends on the map style. Each style shows its licence in the picker. Dark and Bright satellite are for non-commercial use only. Keep the map credit at the bottom of the video whichever you choose.</p>
          </details>
        </section>
      </main>

      <footer>
        Maps: <a href="https://cloudless.eox.at" target="_blank" rel="noreferrer">Sentinel-2 cloudless</a> and <a href="https://maps.eox.at" target="_blank" rel="noreferrer">EOX maps</a> (© OpenStreetMap contributors) ·
        Place names: <a href="https://www.geonames.org" target="_blank" rel="noreferrer">GeoNames</a> (CC BY 4.0) ·
        Not affiliated with Google.
      </footer>
    </>
  )
}
