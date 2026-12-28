import test from 'node:test'
import assert from 'node:assert/strict'
import { stopsToData, findPlaces } from '../src/lib/manual.js'
import { buildRoute } from '../src/lib/timeline.js'

test('typed places become a route with the chosen vehicles and dates in order', () => {
  const data = stopsToData(
    [
      { lat: 28.61, lon: 77.2, mode: 'car', date: '2026-03-01' },
      { lat: 19.07, lon: 72.87, mode: 'flight', date: '' },
      { lat: 18.52, lon: 73.85, mode: 'train', date: '2026-01-01' },
    ],
    2026,
  )
  const route = buildRoute(data, { year: '2026' })
  assert.deepEqual([...new Set(route.map((p) => p.mode).filter(Boolean))], ['flight', 'train'])
  assert.equal(route.at(-1).trip, 2)
  assert.ok(route.every((p, i) => !i || p.t >= route[i - 1].t))
})

test('place search starts at two letters and lists bigger towns first', () => {
  const rows = [['Jaipur', 26.9, 75.8, 3000000], ['Jaisalmer', 26.9, 70.9, 60000], ['Delhi', 28.6, 77.2, 11000000]]
  assert.deepEqual(findPlaces(rows, 'j'), [])
  assert.deepEqual(findPlaces(rows, 'jai').map((r) => r[0]), ['Jaipur', 'Jaisalmer'])
})
