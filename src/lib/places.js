import { haversine, project } from './geo.js'

/** Places close enough to the route to be worth naming. Rows: [name, lat, lon, population], biggest first. */
export function placesNearRoute(rows, route, maxKm = 12) {
  // Coarse grid of the route so we don't compare every place with every point.
  const cells = new Map()
  for (const p of route) cells.set(`${Math.round(p.lat * 20)},${Math.round(p.lon * 20)}`, p)
  const samples = [...cells.values()]
  const out = []
  for (const [name, lat, lon, population] of rows) {
    const place = { name, lat, lon, population }
    if (samples.some((s) => Math.abs(s.lat - lat) < 0.2 && haversine(s, place) <= maxKm)) {
      out.push({ ...place, ...project(place) })
    }
  }
  return out
}

/** The place the dot is "in": nearest, with bigger towns reaching a bit further. */
export function placeAt(places, point) {
  let best = null
  let score = Infinity
  for (const p of places) {
    const s = haversine(point, p) / (1 + Math.log10(1 + p.population / 20000))
    if (s < score) [best, score] = [p, s]
  }
  return best && haversine(point, best) < 15 ? best.name : ''
}
