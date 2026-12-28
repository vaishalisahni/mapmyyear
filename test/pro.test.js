import test from 'node:test'
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { Readable } from 'node:stream'
import handler, { createOrder, googleEmail, hasPro, makeSession, readSession, verifyPayment } from '../api/pro.js'
import webhook, { applyEvent } from '../api/razorpay-webhook.js'

const sign = (text, secret) => createHmac('sha256', secret).update(text).digest('hex')

/** Enough of MongoDB for these queries. */
function fakeDb(rows = []) {
  const match = (row, q) => Object.entries(q).every(([k, v]) => (v?.$ne ? row[k] !== v.$ne : row[k] === v))
  const users = {
    findOne: async (q) => rows.find((r) => match(r, q)) ?? null,
    insertOne: async (r) => rows.push(r),
    updateOne: async (q, { $set }) => {
      const row = rows.find((r) => match(r, q))
      if (row) Object.assign(row, $set)
      return { matchedCount: row ? 1 : 0 }
    },
  }
  return { rows, collection: () => users }
}

const response = () => ({ status(code) { this.code = code; return this }, json(data) { this.data = data }, end() {} })

test('pro stays off until every setting is present', async () => {
  for (const k of ['GOOGLE_CLIENT_ID', 'RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET', 'SESSION_SECRET']) delete process.env[k]
  const res = response()
  await handler({ method: 'GET', headers: {} }, res)
  assert.deepEqual(res.data, { ready: false })
})

test('a session cannot be edited or used after it expires', () => {
  const token = makeSession('a@example.com', 's', 0)
  assert.equal(readSession(token, 's', 1), 'a@example.com')
  assert.equal(readSession(token, 'other', 1), null)
  assert.equal(readSession(`x${token}`, 's', 1), null)
  assert.equal(readSession(token, 's', 31 * 864e5), null)
})

test('only a Google token made for this site is accepted', async () => {
  const google = (info) => async () => ({ ok: true, json: async () => info })
  const good = { iss: 'accounts.google.com', aud: 'site', email: 'A@Example.com', email_verified: 'true' }
  assert.equal(await googleEmail('t', 'site', google(good)), 'a@example.com')
  assert.equal(await googleEmail('t', 'site', google({ ...good, aud: 'another' })), null)
  assert.equal(await googleEmail('t', 'site', google({ ...good, email_verified: 'false' })), null)
})

test('a payment unlocks Pro only with a real signature, for the person who ordered', async () => {
  const db = fakeDb()
  const razorpay = async (url, options) => {
    assert.equal(JSON.parse(options.body).amount, 9900)
    return { ok: true, json: async () => ({ id: 'order_1' }) }
  }
  await createOrder(db, 'a@example.com', { RAZORPAY_KEY_ID: 'k', RAZORPAY_KEY_SECRET: 's' }, razorpay)
  const paid = { orderId: 'order_1', paymentId: 'pay_1' }
  assert.equal(await verifyPayment(db, 'a@example.com', { ...paid, signature: 'fake' }, 's'), false)
  const signature = sign('order_1|pay_1', 's')
  assert.equal(await verifyPayment(db, 'b@example.com', { ...paid, signature }, 's'), false)
  assert.equal(await hasPro(db, 'a@example.com'), false)
  assert.equal(await verifyPayment(db, 'a@example.com', { ...paid, signature }, 's'), true)
  assert.equal(await hasPro(db, 'a@example.com'), true)
})

test('a refund removes Pro and a late payment notice cannot bring it back', async () => {
  const db = fakeDb([{ orderId: 'order_1', email: 'a@example.com', status: 'paid' }])
  const event = (name) => ({ event: name, payload: { payment: { entity: { id: 'pay_1', order_id: 'order_1' } } } })
  await applyEvent(db, event('refund.processed'))
  await applyEvent(db, event('payment.captured'))
  assert.equal(await hasPro(db, 'a@example.com'), false)
})

test('the webhook rejects an unsigned message', async () => {
  process.env.RAZORPAY_WEBHOOK_SECRET = 'w'
  const req = Object.assign(Readable.from([Buffer.from('{}')]), { method: 'POST', headers: { 'x-razorpay-signature': 'no' } })
  const res = response()
  await webhook(req, res)
  assert.equal(res.code, 400)
})
