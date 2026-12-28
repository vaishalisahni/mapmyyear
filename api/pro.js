// Vercel serverless function for MapMyYear Pro: Google sign-in, one Razorpay payment, and
// the record of who has paid. A buyer's email and payment IDs are saved; Timeline files never
// reach this server.
import { createHmac, timingSafeEqual } from 'node:crypto'
import { MongoClient } from 'mongodb'

export const AMOUNT_PAISE = 9900
const SESSION_DAYS = 30

let connecting
export function database() {
  connecting ??= new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 })
    .connect()
    .catch((err) => {
      connecting = undefined // try again on the next request
      throw err
    })
  return connecting.then((client) => client.db('mapmyyear'))
}

/** Payments stay switched off until every setting is in place. */
export const ready = (env = process.env) =>
  ['GOOGLE_CLIENT_ID', 'RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET', 'SESSION_SECRET', 'MONGODB_URI'].every((k) => env[k])

const hmac = (secret, text, encoding = 'hex') => createHmac('sha256', secret).update(text).digest(encoding)

export function matches(expected, given) {
  const a = Buffer.from(expected)
  const b = Buffer.from(String(given ?? ''))
  return a.length === b.length && timingSafeEqual(a, b)
}

export function makeSession(email, secret, now = Date.now()) {
  const body = Buffer.from(JSON.stringify({ email, exp: now + SESSION_DAYS * 864e5 })).toString('base64url')
  return `${body}.${hmac(secret, body, 'base64url')}`
}

export function readSession(token, secret, now = Date.now()) {
  const [body, signature] = String(token ?? '').split('.')
  if (!body || !matches(hmac(secret, body, 'base64url'), signature)) return null
  const { email, exp } = JSON.parse(Buffer.from(body, 'base64url').toString())
  return exp > now ? email : null
}

/** Google checks the token's signature and expiry; we check it was issued for this site. */
export async function googleEmail(credential, clientId, get = fetch) {
  const res = await get(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`)
  if (!res.ok) return null
  const info = await res.json()
  const issuer = ['accounts.google.com', 'https://accounts.google.com'].includes(info.iss)
  return issuer && info.aud === clientId && String(info.email_verified) === 'true' ? info.email.toLowerCase() : null
}

export const hasPro = async (db, email) => !!(await db.collection('pro_users').findOne({ email, status: 'paid' }))

/** The price is fixed here, never taken from the browser. */
export async function createOrder(db, email, env = process.env, post = fetch) {
  const res = await post('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Basic ${Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString('base64')}`,
    },
    body: JSON.stringify({ amount: AMOUNT_PAISE, currency: 'INR', payment_capture: 1, notes: { email } }),
  })
  if (!res.ok) throw new Error(`Razorpay order failed: ${res.status}`)
  const order = await res.json()
  await db.collection('pro_users').insertOne({ orderId: order.id, email, amount: AMOUNT_PAISE / 100, status: 'created', date: new Date() })
  return { orderId: order.id, amount: AMOUNT_PAISE, currency: 'INR', key: env.RAZORPAY_KEY_ID }
}

/** True only when Razorpay's signature proves this order, made by this person, was paid. */
export async function verifyPayment(db, email, { orderId, paymentId, signature }, secret) {
  if (typeof orderId !== 'string' || typeof paymentId !== 'string') return false
  if (!matches(hmac(secret, `${orderId}|${paymentId}`), signature)) return false
  const done = await db
    .collection('pro_users')
    .updateOne({ orderId, email, status: { $ne: 'refunded' } }, { $set: { status: 'paid', paymentId, paidAt: new Date() } })
  return done.matchedCount > 0
}

export default async function handler(req, res) {
  const env = process.env
  if (!ready(env)) return res.status(200).json({ ready: false })
  try {
    const email = readSession(req.headers?.authorization?.replace('Bearer ', ''), env.SESSION_SECRET)
    if (req.method === 'GET') {
      const pro = email ? await hasPro(await database(), email) : false
      return res.status(200).json({ ready: true, clientId: env.GOOGLE_CLIENT_ID, email, pro })
    }
    if (req.method !== 'POST') return res.status(405).end()
    const { action } = req.body ?? {}

    if (action === 'signin') {
      const who = await googleEmail(req.body.credential, env.GOOGLE_CLIENT_ID)
      if (!who) return res.status(401).json({ error: 'Google sign-in failed.' })
      return res.status(200).json({ email: who, session: makeSession(who, env.SESSION_SECRET), pro: await hasPro(await database(), who) })
    }
    if (!email) return res.status(401).json({ error: 'Please sign in again.' })

    if (action === 'order') {
      const db = await database()
      if (await hasPro(db, email)) return res.status(200).json({ pro: true })
      return res.status(200).json(await createOrder(db, email))
    }
    if (action === 'verify') {
      const paid = await verifyPayment(await database(), email, req.body, env.RAZORPAY_KEY_SECRET)
      return res.status(paid ? 200 : 400).json(paid ? { pro: true } : { error: 'Payment could not be verified.' })
    }
    return res.status(400).end()
  } catch (err) {
    console.error('Pro failed:', err.name, err.message)
    return res.status(500).json({ error: 'Something went wrong. Please try again.' })
  }
}
