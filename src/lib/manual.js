import { haversine } from './geo.js'

export const MODES = ['car', 'flight', 'train', 'bus', 'bike', 'walk']
const TYPES = { car: 'IN_PASSENGER_VEHICLE', flight: 'FLYING', train: 'IN_TRAIN', bus: 'IN_BUS', bike: 'CYCLING', walk: 'WALKING' }
const DAY = 864e5

/** Towns whose name starts with the typed text, biggest first. `rows` are [name, lat, lon, population]. */
export function findPlaces(rows, text, limit = 6) {
  const q = text.trim().toLowerCase()
  if (q.length < 2) return []
  return rows.filter((r) => r[0].toLowerCase().startsWith(q)).sort((a, b) => b[3] - a[3]).slice(0, limit)
}

/**
 * Turns a typed list of stops into the same shape as a Timeline export. Stops are
 * visited in list order; a missing or earlier date becomes the day after the last one.
 */
export function stopsToData(stops, year) {
  const semanticSegments = []
  const text = (p) => `${p.lat.toFixed(5)}°, ${p.lon.toFixed(5)}°`
  let previous = Date.parse(`${stops[0].date || `${year}-01-01`}T04:00:00Z`)
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1]
    const b = stops[i]
    const given = b.date ? Date.parse(`${b.date}T04:00:00Z`) : 0
    const start = Math.max(given, previous + DAY)
    const end = start + 3 * 36e5
    previous = start
    const at = (u) => new Date(start + u * (end - start)).toISOString()
    const metres = haversine(a, b) * 1000 * (b.mode === 'flight' ? 1 : 1.25) // roads wind
    semanticSegments.push({
      startTime: at(0),
      endTime: at(1),
      activity: { start: { latLng: text(a) }, end: { latLng: text(b) }, distanceMeters: Math.round(metres), topCandidate: { type: TYPES[b.mode] } },
    })
    semanticSegments.push({
      startTime: at(0),
      endTime: at(1),
      timelinePath: Array.from({ length: 11 }, (_, k) => ({
        point: text({ lat: a.lat + ((b.lat - a.lat) * k) / 10, lon: a.lon + ((b.lon - a.lon) * k) / 10 }),
        time: at(k / 10),
      })),
    })
  }
  return { semanticSegments }
}
