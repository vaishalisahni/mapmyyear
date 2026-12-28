import { useLanguage } from '../i18n/index.jsx'
import { useEffect, useRef, useState } from 'react'
import { WIDTH, HEIGHT, FPS } from '../lib/animation.js'
import { drawFrame } from '../lib/draw.js'
import { warm } from '../lib/tiles.js'
import { loadGlobe } from '../lib/globe.js'
import { mapStyle } from '../lib/mapStyles.js'
import { soundtrack, SAMPLE_RATE } from '../lib/music.js'
import { cutSong } from '../lib/song.js'

const clock = (frames) => `0:${String(Math.round(frames / FPS)).padStart(2, '0')}`

export default function Preview({ anim, year, hook, style, photos, wrapped, song, songStart, paused }) {
  const { t } = useLanguage()
  const canvas = useRef(null)
  const frame = useRef(0)
  const [playing, setPlaying] = useState(true)
  const [shown, setShown] = useState(0)
  const [sound, setSound] = useState(false)
  const [seeks, setSeeks] = useState(0)
  const audio = useRef(null)
  const total = anim?.cameras.length ?? 1

  // Music follows the preview. Browsers only allow sound after a tap, hence the button.
  const running = sound && playing && !paused && shown < total - 1
  useEffect(() => {
    if (!running) return
    let source
    let cancelled = false
    const seconds = total / FPS
    const track = song ? cutSong(song, songStart, seconds, SAMPLE_RATE) : soundtrack(seconds, anim.travel / FPS)
    track.then((buffer) => {
      if (cancelled) return
      source = audio.current.createBufferSource()
      source.buffer = buffer
      source.connect(audio.current.destination)
      source.start(0, frame.current / FPS)
    })
    return () => {
      cancelled = true
      source?.stop()
    }
  }, [running, seeks, anim, song, songStart])
  useEffect(() => () => void audio.current?.close(), [])

  const toggleSound = () => {
    audio.current ??= new AudioContext()
    audio.current.resume()
    setSound((s) => !s)
  }

  useEffect(() => {
    frame.current = 0
    setShown(0)
    setPlaying(true)
  }, [anim])
  useEffect(() => {
    if (!anim) return
    const map = mapStyle(style)
    if (map.globe) loadGlobe(map.layer).catch(() => {})
    else warm(anim.cameras, map.layer)
  }, [anim, style])

  useEffect(() => {
    if (!anim) return
    const ctx = canvas.current.getContext('2d', { alpha: false })
    // Half resolution is plenty on screen and keeps phones smooth.
    ctx.setTransform(0.5, 0, 0, 0.5, 0, 0)
    let raf
    let previous = performance.now()
    const tick = (now) => {
      if (playing && !paused) {
        // The first rAF timestamp can predate performance.now(), so never step backwards.
        const step = (Math.max(0, now - previous) / 1000) * FPS
        frame.current = Math.min(total - 1, frame.current + step)
        setShown(Math.floor(frame.current))
      }
      previous = now
      // Redraw even when paused so late map tiles appear.
      if (!paused) drawFrame(ctx, anim, Math.floor(frame.current), { year, hook, style, photos, wrapped })
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [anim, year, hook, style, photos, wrapped, playing, paused])

  const toggle = () => {
    if (frame.current >= total - 1) {
      frame.current = 0
      setPlaying(true)
      setShown(0)
    } else setPlaying((p) => !p)
  }

  return (
    <section className="preview card">
      <div className="screen">
        {anim ? <canvas ref={canvas} width={WIDTH / 2} height={HEIGHT / 2} onClick={toggle} /> : <span>{t('Preview appears here')}</span>}
      </div>
      {anim && (
        <div className="player">
          <button className="round" onClick={toggle} aria-label={playing && shown < total - 1 ? t('Pause') : t('Play')}>
            {playing && shown < total - 1 ? '❚❚' : '▶'}
          </button>
          <input type="range" aria-label="Seek" min="0" max={total - 1} value={shown}
            onChange={(e) => {
              frame.current = Number(e.target.value)
              setShown(frame.current)
              setPlaying(false)
              setSeeks((n) => n + 1)
            }} />
          <span className="time">{clock(shown)} / {clock(total)}</span>
          <button onClick={toggleSound} aria-pressed={sound}>{sound ? '🔊' : '🔇'} {t('Music')}</button>
        </div>
      )}
    </section>
  )
}
