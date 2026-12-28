import test from 'node:test'
import assert from 'node:assert/strict'
import handler, { record } from '../api/track.js'

const call = async (req) => {
  const res = { status(code) { this.code = code; return this }, end() {} }
  await handler(req, res)
  return res.code
}

test('only accepts known events by POST', async () => {
  delete process.env.MONGODB_URI
  assert.equal(await call({ method: 'GET' }), 405)
  assert.equal(await call({ method: 'POST', body: { event: '$where' } }), 400)
  assert.equal(await call({ method: 'POST', body: { event: 'video' } }), 204)
})

test('adds to the total for the Indian calendar day', async () => {
  const writes = []
  const db = { collection: () => ({ updateOne: async (...args) => writes.push(args) }) }
  await record(db, 'video', new Date('2026-12-31T20:00:00Z'))
  assert.deepEqual(writes[0], [{ _id: '2027-01-01' }, { $inc: { video: 1 } }, { upsert: true }])
})
