import { project, haversine } from './geo.js'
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

/** Where a route is at time t. */
export function atTime(pts, t) {
  let lo = 0
  let hi = pts.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (pts[mid].t <= t) lo = mid
    else hi = mid - 1
  }
  const a = pts[lo]
  const b = pts[Math.min(lo + 1, pts.length - 1)]
  const u = b.t > a.t ? Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))) : 0
  const mix = (k) => a[k] + (b[k] - a[k]) * u
  return { seg: lo, x: mix('x'), y: mix('y'), lat: mix('lat'), lon: mix('lon'), km: mix('km'), t, mode: b.mode, trip: b.trip, started: t >= pts[0].t }
}

/** The dot's position on every frame of one person's journey. */
function journey(pts) {
  // Screen time per segment grows slower than its length: short hops stay visible,
  // long drives don't eat the whole video.
  const cum = [0]
  // A whole flight gets the time of a 100 km drive, or it would crowd out everything else.
  const km = pts.map((p, i) => (i ? Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y) * 40075 : 0))
  for (let i = 1; i < pts.length; ) {
    let end = i + 1
    if (pts[i].mode === 'flight') while (end < pts.length && pts[end].mode === 'flight') end++
    const whole = km.slice(i, end).reduce((x, y) => x + y, 0)
    for (; i < end; i++) {
      cum.push(cum[i - 1] + (pts[i].mode === 'flight' ? (100 ** 0.8 * km[i]) / (whole || 1) : km[i] ** 0.8))
    }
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
    dots.push({ seg, x: mix('x'), y: mix('y'), lat: mix('lat'), lon: mix('lon'), km: mix('km'), t: mix('t'), mode: b.mode, trip: b.trip })
  }
  return steady(dots)
}

/** A vehicle shown for under half a second would only flicker, so the previous one stays. */
function steady(dots) {
  let start = 0
  for (let i = 1; i <= dots.length; i++) {
    if (i < dots.length && dots[i].mode === dots[start].mode) continue
    if (start && i - start < FPS / 2) for (let j = start; j < i; j++) dots[j].mode = dots[start - 1].mode
    start = i
  }
  return dots
}

/** A second person's journey plays in full after the first, or `together` on the same dates. */
export function buildAnimation(route, places, { friend, together = false, extraSeconds = 0 } = {}) {
  const prepare = (r) => roundCorners(skipRepeats(r)).map((p) => ({ ...p, ...project(p) }))
  const pts = prepare(route)
  const friendPts = friend ? prepare(friend) : undefined
  const dots = journey(pts)
  if (friendPts && !together) dots.push(...journey(friendPts))
  const friendDots = friendPts && together ? dots.map((d) => atTime(friendPts, d.t)) : undefined
  const travel = dots.length

  // Camera: frame what the dot does in the surrounding 5 seconds.
  const WINDOW = FPS * 3
  const cx = []
  const cy = []
  const zoom = []
  for (let f = 0; f < travel; f++) {
    // Each person's framing looks only at their own journey.
    const from = f < TRAVEL_FRAMES ? 0 : TRAVEL_FRAMES
    const near = dots.slice(Math.max(from, f - WINDOW), Math.min(from + TRAVEL_FRAMES, f + WINDOW))
    // Keep a nearby friend in shot; one in another city would force the map right out.
    if (friendDots && haversine(dots[f], friendDots[f]) < 30) near.push(friendDots[f])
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

  const all = [...pts, ...(friendPts ?? [])].reduce(
    (b, p) => [Math.min(b[0], p.x), Math.max(b[1], p.x), Math.min(b[2], p.y), Math.max(b[3], p.y)],
    [1, 0, 1, 0],
  )
  const full = { x: (all[0] + all[1]) / 2, y: (all[2] + all[3]) / 2, s: fit(...all, 0.82, 0.56) }
  const last = cameras.at(-1)
  for (let f = 0; f < REVEAL_FRAMES + extraSeconds * FPS; f++) {
    const u = Math.min(1, f / (FPS * 3))
    const e = u * u * (3 - 2 * u)
    const s = last.s * (full.s / last.s) ** e
    // Move the centre in step with the zoom so the pull-back doesn't swing sideways.
    const m = Math.abs(full.s - last.s) / last.s < 1e-3 ? e : (1 / s - 1 / last.s) / (1 / full.s - 1 / last.s)
    cameras.push({ x: last.x + (full.x - last.x) * m, y: last.y + (full.y - last.y) * m, s })
    dots.push(dots[travel - 1])
    friendDots?.push(friendDots[travel - 1])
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
    if (friendPts && !together && i === TRAVEL_FRAMES) title = n
    else if (n && i - since >= FPS) title = n
    return title
  })

  const time = new Map()
  for (const t of titles.slice(0, travel)) time.set(t, (time.get(t) ?? 0) + 1)
  const mainPlace = [...time].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ''

  // Where each trip began and ended, for the "A → B" caption.
  const legs = [pts, friendPts ?? []].map((list) => {
    const out = new Map()
    for (const p of list) {
      if (!p.trip) continue
      const leg = out.get(p.trip) ?? { a: p }
      leg.b = p
      out.set(p.trip, leg)
    }
    for (const leg of out.values()) {
      leg.from = placeAt(places, leg.a)
      leg.to = placeAt(places, leg.b)
    }
    return out
  })

  return { legs, pts, dots, cameras, titles, places, mainPlace, friendPts, friendDots, travel }
}
