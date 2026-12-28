import { inRange } from './timeline.js'
import { placeAt } from './places.js'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** Headline numbers for the Wrapped ending and the stats card. */
export function computeStats(data, range, route, places) {
  const trips = inRange(data, range)
    .filter((s) => s.activity)
    .map((s) => ({ day: s.startTime.slice(0, 10), km: (s.activity.distanceMeters ?? 0) / 1000 }))
  const months = new Map()
  for (const t of trips) months.set(t.day.slice(5, 7), (months.get(t.day.slice(5, 7)) ?? 0) + t.km)
  const top = [...months].sort((a, b) => b[1] - a[1])[0]
  const names = new Set()
  route.forEach((p, i) => i % 5 === 0 && names.add(placeAt(places, p)))
  names.delete('')
  return {
    km: Math.round(route.at(-1).km),
    trips: trips.length,
    days: new Set(trips.map((t) => t.day)).size,
    places: names.size,
    longestKm: Math.round(Math.max(0, ...trips.map((t) => t.km))),
    topMonth: top ? MONTHS[Number(top[0]) - 1] : '—',
  }
}

export const statRows = (s) => [
  [s.km.toLocaleString('en-IN'), 'kilometres'],
  [s.trips.toLocaleString('en-IN'), 'trips'],
  [String(s.days), 'days on the move'],
  [String(s.places), s.places === 1 ? 'town or city' : 'towns and cities'],
  [`${s.longestKm} km`, 'longest trip'],
  [s.topMonth, 'busiest month'],
]
