import { project } from './geo.js'
import { placeAt } from './places.js'
import { skipRepeats, roundCorners } from './path.js'

export const WIDTH = 1080
export const HEIGHT = 1920
export const FPS = 60
export const SECONDS = 28
export const TOTAL_FRAMES = FPS * SECONDS
const REVEAL_FRAMES = FPS * 4
export const TRAVEL_FRAMES = TOTAL_FRAMES - REVEAL_FRAMES

const MIN_SPAN = 3 / 40075 // never zoom closer than ~3 km across

function fit(minX, maxX, minY, maxY, fracW, fracH) {
  return Math.min(
    (WIDTH * fracW) / Math.max(maxX - minX, MIN_SPAN),
    (HEIGHT * fracH) / Math.max(maxY - minY, MIN_SPAN),
  )
}

function gaussian(values, sigma) {
  const r = Math.ceil(sigma * 3)
  const k = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * sigma ** 2)))
  return values.map((_, i) => {
    let sum = 0
    let weight = 0
    k.forEach((w, j) => {
      const v = values[Math.min(values.length - 1, Math.max(0, i + j - r))]
      sum += v * w
      weight += w
    })
    return sum / weight
  })
}

/** Precomputes everything about all 840 frames, so preview and export are identical. */
export function buildAnimation(route, places) {
  const pts = roundCorners(skipRepeats(route)).map((p) => ({ ...p, ...project(p) }))

  // Screen time per segment grows slower than its length: short hops stay visible,
  // long drives don't eat the whole video.
  const cum = [0]
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y) * 40075
    cum.push(cum[i - 1] + d ** 0.8)
  }
  const length = cum.at(-1) || 1

  const dots = []
  let seg = 0
  for (let f = 0; f < TRAVEL_FRAMES; f++) {
    const at = (f / (TRAVEL_FRAMES - 1)) * length
    while (seg < pts.length - 2 && cum[seg + 1] < at) seg++
    const a = pts[seg]
    const b = pts[seg + 1]
    const u = Math.min(1, Math.max(0, (at - cum[seg]) / (cum[seg + 1] - cum[seg] || 1)))
    const mix = (k) => a[k] + (b[k] - a[k]) * u
    dots.push({ seg, x: mix('x'), y: mix('y'), lat: mix('lat'), lon: mix('lon'), km: mix('km'), t: mix('t') })
  }

  // Camera: frame what the dot does in the surrounding 5 seconds.
  const WINDOW = FPS * 3
  const cx = []
  const cy = []
  const zoom = []
  for (let f = 0; f < TRAVEL_FRAMES; f++) {
    const near = dots.slice(Math.max(0, f - WINDOW), f + WINDOW)
    const xs = near.map((d) => d.x)
    const ys = near.map((d) => d.y)
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
    cx.push((x0 + x1) / 2)
    cy.push((y0 + y1) / 2)
    zoom.push(Math.log(fit(x0, x1, y0, y1, 0.55, 0.38)))
  }
  const sx = gaussian(cx, FPS * 1.2)
  const sy = gaussian(cy, FPS * 1.2)
  const sz = gaussian(zoom, FPS * 1.5)
  // If the smoothed camera would lose the dot, correct it gradually, never in a snap.
  const need = (axis, centre, half) =>
    dots.map((d, f) => {
      const limit = half / Math.exp(sz[f])
      return Math.sign(d[axis] - centre[f]) * Math.max(0, Math.abs(d[axis] - centre[f]) - limit)
    })
  const fixX = gaussian(need('x', sx, WIDTH * 0.32), FPS * 0.5)
  const fixY = gaussian(need('y', sy, HEIGHT * 0.2), FPS * 0.5)
  const cameras = dots.map((_, f) => ({ x: sx[f] + fixX[f], y: sy[f] + fixY[f], s: Math.exp(sz[f]) }))

  const all = pts.reduce(
    (b, p) => [Math.min(b[0], p.x), Math.max(b[1], p.x), Math.min(b[2], p.y), Math.max(b[3], p.y)],
    [1, 0, 1, 0],
  )
  const full = { x: (all[0] + all[1]) / 2, y: (all[2] + all[3]) / 2, s: fit(...all, 0.82, 0.56) }
  const last = cameras.at(-1)
  for (let f = 0; f < REVEAL_FRAMES; f++) {
    const u = Math.min(1, f / (FPS * 3))
    const e = u * u * (3 - 2 * u)
    const s = last.s * (full.s / last.s) ** e
    // Move the centre in step with the zoom so the pull-back doesn't swing sideways.
    const m = Math.abs(full.s - last.s) / last.s < 1e-3 ? e : (1 / s - 1 / last.s) / (1 / full.s - 1 / last.s)
    cameras.push({ x: last.x + (full.x - last.x) * m, y: last.y + (full.y - last.y) * m, s })
    dots.push(dots[TRAVEL_FRAMES - 1])
  }

  // Bottom title: only change once a new place has lasted a second.
  const names = dots.map((d, f) => (f % 10 ? null : placeAt(places, d)))
  names.forEach((n, i) => {
    if (n === null) names[i] = names[i - 1]
  })
  let title = names[0]
  let since = 0
  const titles = names.map((n, i) => {
    if (n !== names[i - 1]) since = i
    if (n && i - since >= FPS) title = n
    return title
  })

  const time = new Map()
  for (const t of titles.slice(0, TRAVEL_FRAMES)) time.set(t, (time.get(t) ?? 0) + 1)
  const mainPlace = [...time].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ''

  return { pts, dots, cameras, titles, places, mainPlace }
}
