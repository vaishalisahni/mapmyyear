import test from 'node:test'
import assert from 'node:assert/strict'
import handler, { record, visitorCode } from '../api/track.js'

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
  await record(db, 'video', { now: new Date('2026-12-31T20:00:00Z') })
  assert.deepEqual(writes[0], [{ _id: '2027-01-01' }, { $inc: { video: 1 } }, { upsert: true }])
})

test('counts each visitor once a day and never stores the IP', async () => {
  const seen = new Set()
  const saved = []
  const totals = {}
  const db = {
    collection: (name) =>
      name === 'visitors'
        ? {
            createIndex: async () => {},
            insertOne: async (doc) => {
              if (seen.has(doc._id)) throw Object.assign(new Error('dup'), { code: 11000 })
              seen.add(doc._id)
              saved.push(doc)
            },
          }
        : {
            updateOne: async (_, { $inc }) => {
              for (const k in $inc) totals[k] = (totals[k] ?? 0) + $inc[k]
            },
          },
  }
  const now = new Date('2026-12-28T06:00:00Z')
  for (const ip of ['203.0.113.7', '203.0.113.7', '203.0.113.8']) {
    await record(db, 'visit', { ip, secret: 'test-secret', now })
  }
  assert.deepEqual(totals, { visit: 3, unique: 2 })
  assert.ok(!JSON.stringify(saved).includes('203.0.113'))
  assert.notEqual(visitorCode('203.0.113.7', '2026-12-28', 's'), visitorCode('203.0.113.7', '2026-12-29', 's'))
})
