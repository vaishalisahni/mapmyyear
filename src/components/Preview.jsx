import { useEffect, useRef, useState } from 'react'
import { WIDTH, HEIGHT, FPS, TOTAL_FRAMES } from '../lib/animation.js'
import { drawFrame } from '../lib/draw.js'
import { warm } from '../lib/tiles.js'
import { mapStyle } from '../lib/mapStyles.js'
import { soundtrack } from '../lib/music.js'

export default function Preview({ anim, year, hook, style, paused }) {
  const canvas = useRef(null)
  const frame = useRef(0)
  const [playing, setPlaying] = useState(true)
  const [shown, setShown] = useState(0)
  const [sound, setSound] = useState(false)
  const [seeks, setSeeks] = useState(0)
  const audio = useRef(null)

  // Music follows the preview. Browsers only allow sound after a tap, hence the button.
  const running = sound && playing && !paused && shown < TOTAL_FRAMES - 1
  useEffect(() => {
    if (!running) return
    let source
    let cancelled = false
    soundtrack().then((buffer) => {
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
  }, [running, seeks, anim])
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
    if (anim) warm(anim.cameras, mapStyle(style).layer)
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
        frame.current = Math.min(TOTAL_FRAMES - 1, frame.current + step)
        setShown(Math.floor(frame.current))
      }
      previous = now
      // Redraw even when paused so late map tiles appear.
      if (!paused) drawFrame(ctx, anim, Math.floor(frame.current), { year, hook, style })
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [anim, year, hook, style, playing, paused])

  const toggle = () => {
    if (frame.current >= TOTAL_FRAMES - 1) {
      frame.current = 0
      setPlaying(true)
      setShown(0)
    } else setPlaying((p) => !p)
  }

  return (
    <section className="preview">
      <div className="screen">
        {anim ? <canvas ref={canvas} width={WIDTH / 2} height={HEIGHT / 2} onClick={toggle} /> : <span>Preview appears here</span>}
      </div>
      {anim && (
        <div className="player">
          <button onClick={toggle}>{playing && shown < TOTAL_FRAMES - 1 ? 'Pause' : 'Play'}</button>
          <input type="range" aria-label="Seek" min="0" max={TOTAL_FRAMES - 1} value={shown}
            onChange={(e) => {
              frame.current = Number(e.target.value)
              setShown(frame.current)
              setPlaying(false)
              setSeeks((n) => n + 1)
            }} />
          <button onClick={toggleSound} aria-pressed={sound}>{sound ? '🔊 On' : '🔈 Music'}</button>
        </div>
      )}
    </section>
  )
}
