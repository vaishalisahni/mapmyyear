import test from 'node:test'
import assert from 'node:assert/strict'
import { loadOrParent, MAP_FAILED } from '../src/lib/tiles.js'

test('a missing tile is covered by its parent, and only a dead server stops the video', async () => {
  const get = async (key) => {
    if (key === 'm/9/363/215') throw new TypeError('Failed to fetch')
    return key
  }
  assert.equal(await loadOrParent('m/9/363/215', get), 'm/8/181/107')
  await assert.rejects(loadOrParent('m/9/363/215', async () => { throw new TypeError('Failed to fetch') }), { message: MAP_FAILED })
})
