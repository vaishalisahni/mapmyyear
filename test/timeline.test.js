import test from 'node:test'
import assert from 'node:assert/strict'
import { buildRoute, privatePlaces, normalize } from '../src/lib/timeline.js'
import { haversine } from '../src/lib/geo.js'
import { buildAnimation, TOTAL_FRAMES } from '../src/lib/animation.js'

// Made-up coordinates.
const home = { lat: 10, lon: 20 }
const ll = (p) => `${p.lat}°, ${p.lon}°`
const away = { lat: 10.1, lon: 20.1 }
const data = {
  semanticSegments: [
    {
      startTime: '2026-01-01T08:00:00+05:30',
      endTime: '2026-01-01T08:01:00+05:30',
      visit: { topCandidate: { semanticType: 'HOME', placeLocation: { latLng: ll(home) } } },
    },
    ...[[home, away], [away, home]].map(([a, b], i) => ({
      startTime: `2026-01-0${i + 2}T09:00:00+05:30`,
      endTime: `2026-01-0${i + 2}T10:00:00+05:30`,
      activity: { start: { latLng: ll(a) }, end: { latLng: ll(b) }, distanceMeters: 16000 },
    })),
  ],
}

test('no route point is near home', () => {
  assert.equal(privatePlaces(data).length, 1)
  const route = buildRoute(data, { year: 2026, radiusKm: 1 })
  for (const p of route) assert.ok(haversine(p, home) > 0.4, `point ${haversine(p, home)} km from home`)
})

test('counter totals the recorded distance and never goes down', () => {
  const route = buildRoute(data, { year: 2026, radiusKm: 1 })
  assert.equal(Math.round(route.at(-1).km), 32)
  route.forEach((p, i) => i && assert.ok(p.km >= route[i - 1].km))
})

test('the dot is on screen in every frame', () => {
  const anim = buildAnimation(buildRoute(data, { year: 2026 }), [])
  assert.equal(anim.dots.length, TOTAL_FRAMES)
  anim.dots.forEach((d, f) => {
    const c = anim.cameras[f]
    assert.ok(Math.abs((d.x - c.x) * c.s) < 540 && Math.abs((d.y - c.y) * c.s) < 960, `frame ${f}`)
  })
})

test('reads the iPhone export layout', () => {
  const geo = (p) => `geo:${p.lat},${p.lon}`
  const iphone = normalize([
    { startTime: '2026-02-01T09:00:00+05:30', endTime: '2026-02-01T09:05:00+05:30',
      visit: { topCandidate: { semanticType: 'Inferred Home', placeLocation: geo(home) } } },
    { startTime: '2026-02-01T10:00:00+05:30', endTime: '2026-02-01T11:00:00+05:30',
      activity: { start: geo(home), end: geo(away), distanceMeters: '16000.0' } },
    { startTime: '2026-02-01T10:00:00+05:30', endTime: '2026-02-01T11:00:00+05:30',
      timelinePath: [{ point: geo({ lat: 10.05, lon: 20.05 }), durationMinutesOffsetFromStartTime: '30' }] },
  ])
  assert.equal(privatePlaces(iphone).length, 1)
  const route = buildRoute(iphone, { year: 2026, radiusKm: 1 })
  assert.equal(Math.round(route.at(-1).km), 16)
  for (const p of route) assert.ok(haversine(p, home) > 0.4)
})
