const RAD = Math.PI / 180

export function haversine(a, b) {
  const dLat = (b.lat - a.lat) * RAD
  const dLon = (b.lon - a.lon) * RAD
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLon / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}

/** Web Mercator, normalised to 0..1 on both axes. */
export function project({ lat, lon }) {
  const phi = Math.max(-85.05, Math.min(85.05, lat)) * RAD
  return { x: (lon + 180) / 360, y: (1 - Math.asinh(Math.tan(phi)) / Math.PI) / 2 }
}
