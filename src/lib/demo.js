/** A made-up year around Jaipur, so visitors can try the site without their own file. */
export function demoData() {
  const home = [26.9124, 75.7873]
  const places = [
    [26.9855, 75.8513], [26.8505, 75.8], [27.6094, 75.1398], [26.4499, 74.6399],
    [27.553, 76.6346], [26.9239, 75.8267], [25.3407, 74.6313], [27.0238, 76.3377],
  ]
  const ll = ([a, b]) => `${a.toFixed(5)}°, ${b.toFixed(5)}°`
  const semanticSegments = []
  const year = new Date().getFullYear()
  const trip = (from, to, when) => {
    const path = Array.from({ length: 13 }, (_, i) => {
      const u = i / 12
      const bend = Math.sin(u * Math.PI * 3) * 0.04 * Math.hypot(to[0] - from[0], to[1] - from[1])
      return [from[0] + (to[0] - from[0]) * u + bend, from[1] + (to[1] - from[1]) * u - bend]
    })
    const t = (m) => new Date(when + m * 60000).toISOString()
    const km = Math.hypot(to[0] - from[0], (to[1] - from[1]) * 0.89) * 111 * 1.15
    semanticSegments.push({
      startTime: t(0),
      endTime: t(130),
      activity: { start: { latLng: ll(from) }, end: { latLng: ll(to) }, distanceMeters: km * 1000 },
    })
    semanticSegments.push({
      startTime: t(0),
      endTime: t(130),
      timelinePath: path.map((p, i) => ({ point: ll(p), time: t(i * 10 + 5) })),
    })
  }
  places.forEach((place, i) => {
    const when = Date.UTC(year, i, 10 + i, 3)
    trip(home, place, when)
    trip(place, home, when + 36e5 * 8)
  })
  return { semanticSegments, userLocationProfile: { frequentPlaces: [{ label: 'HOME', placeLocation: ll(home) }] } }
}
