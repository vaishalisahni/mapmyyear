import { haversine } from './geo.js'

const CELL = 0.0022 // about 220 m
const cellsBetween = (a, b) => {
  const n = Math.ceil(Math.max(Math.abs(b.lat - a.lat), Math.abs(b.lon - a.lon)) / (CELL / 2)) || 1
  return Array.from({ length: n + 1 }, (_, i) => [
    Math.round((a.lat + ((b.lat - a.lat) * i) / n) / CELL),
    Math.round((a.lon + ((b.lon - a.lon) * i) / n) / CELL),
  ])
}

/**
 * Drops loops that only retrace roads already drawn (the daily out-and-back), which
 * otherwise make the dot flick to and fro. Distances still count: each point keeps
 * its running km total.
 */
export function skipRepeats(route) {
  const seen = new Set()
  const has = ([y, x]) =>
    [-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => seen.has(`${y + dy},${x + dx}`)))
  const out = [route[0]]
  let i = 0
  while (i < route.length - 1) {
    // Furthest point we can jump to: back where we are now, having seen only old ground.
    let jump = 0
    for (let j = i + 1; j < route.length; j++) {
      if (!cellsBetween(route[j - 1], route[j]).every(has)) break
      if (haversine(route[i], route[j]) < 0.25) jump = j
    }
    const next = jump > i + 1 ? jump : i + 1
    for (const c of cellsBetween(route[i], route[next])) seen.add(`${c[0]},${c[1]}`)
    out.push(route[next])
    i = next
  }
  return out
}

/** Rounds sharp corners (Chaikin), so the dot turns instead of snapping. */
export function roundCorners(points, passes = 2) {
  let pts = points
  for (let n = 0; n < passes; n++) {
    const out = [pts[0]]
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i]
      const b = pts[i + 1]
      for (const u of [0.25, 0.75]) {
        const p = { mode: b.mode, trip: b.trip } // how this stretch was travelled
        for (const k of ['lat', 'lon', 't', 'km']) p[k] = a[k] + (b[k] - a[k]) * u
        out.push(p)
      }
    }
    out.push(pts.at(-1))
    pts = out
  }
  return pts
}
