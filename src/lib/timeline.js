import { haversine } from './geo.js'
import { modeOf, arc } from './transport.js'

const PRIVATE_TYPES = new Set(['HOME', 'WORK', 'INFERRED_HOME', 'INFERRED_WORK'])
const MIN_STEP_KM = 0.025
const GAP_STEP_KM = 0.3

export function parseLatLng(s) {
  if (typeof s !== 'string') return null
  const [lat, lon] = s.replace('geo:', '').replaceAll('°', '').split(',').map(Number)
  return Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : null
}

/**
 * iPhone exports ("location-history.json") are a bare array with "geo:" strings.
 * Reshape them into the Android layout the rest of this file reads.
 */
export function normalize(data) {
  if (!Array.isArray(data)) return data
  const semanticSegments = data.map((e) => {
    const out = { startTime: e.startTime, endTime: e.endTime }
    if (e.visit) {
      const c = e.visit.topCandidate ?? {}
      const semanticType = String(c.semanticType ?? '').toUpperCase().replaceAll(' ', '_')
      out.visit = { topCandidate: { semanticType, placeLocation: { latLng: c.placeLocation } } }
    }
    if (e.activity) {
      const a = e.activity
      out.activity = {
        topCandidate: a.topCandidate,
        start: { latLng: a.start },
        end: { latLng: a.end },
        distanceMeters: Number(a.distanceMeters) || 0,
      }
    }
    if (e.timelinePath) {
      const t0 = Date.parse(e.startTime)
      out.timelinePath = e.timelinePath.map((p) => ({
        point: p.point,
        time: new Date(t0 + (Number(p.durationMinutesOffsetFromStartTime) || 0) * 60000).toISOString(),
      }))
    }
    return out
  })
  return { semanticSegments }
}

const segmentsOf = (data) => {
  if (!Array.isArray(data?.semanticSegments)) {
    throw new Error('This file has no "semanticSegments". Use the Timeline export from your phone (see step 1).')
  }
  return data.semanticSegments
}

export function listYears(data) {
  return [...new Set(segmentsOf(data).map((s) => s.startTime?.slice(0, 4)).filter(Boolean))].sort().reverse()
}

/** Segments of one year, optionally narrowed to dates (YYYY-MM-DD, both included). */
export function inRange(data, { year, from = '', to = '' }) {
  return segmentsOf(data).filter((s) => {
    const day = s.startTime?.slice(0, 10)
    return day?.startsWith(String(year)) && (!from || day >= from) && (!to || day <= to)
  })
}

/** Every home/work location in the whole file (all years). */
export function privatePlaces(data) {
  const found = []
  const add = (p) => {
    if (p && !found.some((q) => haversine(p, q) < 0.2)) found.push(p)
  }
  for (const f of data.userLocationProfile?.frequentPlaces ?? []) {
    if (PRIVATE_TYPES.has(f.label)) add(parseLatLng(f.placeLocation))
  }
  for (const s of segmentsOf(data)) {
    const c = s.visit?.topCandidate
    if (c && PRIVATE_TYPES.has(c.semanticType)) add(parseLatLng(c.placeLocation?.latLng))
  }
  return found
}

/**
 * Circles that swallow home/work. Each circle is deliberately off-centre, so the
 * place the routes converge on is not the real address. The offset comes from the
 * coordinates, so it is the same on every render (several videos can't be averaged).
 */
export function privacyZones(places, radiusKm) {
  return places.map((p) => {
    const seed = Math.abs(Math.sin(p.lat * 12989.8 + p.lon * 78233.1) * 43758.5453)
    const angle = (seed % 1) * 2 * Math.PI
    const off = radiusKm * 0.5
    return {
      lat: p.lat + (off * Math.sin(angle)) / 111.32,
      lon: p.lon + (off * Math.cos(angle)) / (111.32 * Math.cos((p.lat * Math.PI) / 180)),
      radiusKm,
    }
  })
}

export function hide(point, zones) {
  const z = zones.find((zone) => haversine(point, zone) <= zone.radiusKm)
  return z ? { ...point, lat: z.lat, lon: z.lon } : point
}

/**
 * One continuous chronological route. `km` on each point is the running total,
 * taken from the distances Google recorded for each trip.
 */
export function buildRoute(data, { year, radiusKm = 1, from = '', to = '', alsoPrivate = [] }) {
  const zones = privacyZones([...privatePlaces(data), ...alsoPrivate], radiusKm)
  const segs = inRange(data, { year, from, to })

  const trips = segs
    .filter((s) => s.activity)
    .map((s) => ({
      t0: Date.parse(s.startTime),
      t1: Date.parse(s.endTime),
      a: parseLatLng(s.activity.start?.latLng),
      b: parseLatLng(s.activity.end?.latLng),
      km: (s.activity.distanceMeters ?? 0) / 1000,
      mode: modeOf(s.activity.topCandidate?.type),
    }))
    .filter((t) => t.a && t.b)
    .sort((p, q) => p.t0 - q.t0)

  const path = []
  for (const s of segs) {
    for (const p of s.timelinePath ?? []) {
      const ll = parseLatLng(p.point)
      if (ll) path.push({ ...ll, t: Date.parse(p.time) })
    }
  }
  path.sort((a, b) => a.t - b.t)

  // [points, km] runs: recorded trips, plus the movement seen between them.
  const runs = []
  let i = 0
  const gapUntil = (limit) => {
    for (; i < path.length && path[i].t < limit; i++) runs.push({ points: [path[i]], km: 0, gap: true })
  }
  for (const trip of trips) {
    gapUntil(trip.t0)
    const inside = []
    for (; i < path.length && path[i].t <= trip.t1; i++) inside.push(path[i])
    const from = { ...trip.a, t: trip.t0 }
    const to = { ...trip.b, t: trip.t1 }
    const between = trip.mode === 'flight' ? arc(from, to) : inside
    runs.push({ points: [from, ...between, to], km: trip.km, mode: trip.mode, trip: trips.indexOf(trip) + 1 })
  }
  gapUntil(Infinity)

  // Without any recorded trips, fall back to measuring the path itself.
  const measured = trips.length === 0

  const route = []
  let total = 0
  const push = (p, minStep) => {
    const last = route.at(-1)
    const step = last ? haversine(last, p) : 0
    if (last && step < minStep) {
      last.km = total
      return
    }
    route.push({ lat: p.lat, lon: p.lon, t: p.t, km: total, mode: p.mode, trip: p.trip })
  }

  for (const run of runs) {
    const pts = run.points.map((p) => hide(p, zones))
    if (run.gap) {
      const last = route.at(-1)
      const step = last ? haversine(last, pts[0]) : 0
      if (measured && step >= GAP_STEP_KM) total += step
      push(pts[0], GAP_STEP_KM)
      continue
    }
    // Spread the recorded distance along the trip (using true shape before hiding).
    const lens = run.points.map((p, k) => (k ? haversine(run.points[k - 1], p) : 0))
    const len = lens.reduce((a, b) => a + b, 0)
    const base = total
    let along = 0
    pts.forEach((p, k) => {
      along += lens[k]
      total = base + (len ? (run.km * along) / len : k ? run.km : 0)
      push({ ...p, mode: run.mode, trip: run.trip }, MIN_STEP_KM)
    })
  }

  if (route.length < 2) throw new Error(from || to ? 'Not enough movement recorded between those dates.' : `Not enough movement recorded in ${year}.`)
  return route
}
