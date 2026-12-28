// Vercel serverless function: adds 1 to today's total for an event.
// Stores daily counts. To count unique visitors it keeps a one-way code made from the IP
// address; the address itself, user agent, file and location are never saved.
import { createHmac } from 'node:crypto'
import { MongoClient } from 'mongodb'

export const EVENTS = ['visit', 'upload', 'video', 'demo_video']

let connecting
function database() {
  connecting ??= new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 })
    .connect()
    .catch((err) => {
      connecting = undefined // try again on the next request
      throw err
    })
  return connecting.then((client) => client.db('mapmyyear'))
}

/**
 * Keyed with a server secret, so nobody holding the database can work back to an IP.
 * The date is part of it, so the same person gets a different code every day.
 */
export const visitorCode = (ip, day, secret) => createHmac('sha256', secret).update(`${day}|${ip}`).digest('hex')

let expiry
/** True the first time this code is seen. Codes are deleted after two days. */
async function isNew(db, code, now) {
  const visitors = db.collection('visitors')
  expiry ??= visitors.createIndex({ at: 1 }, { expireAfterSeconds: 2 * 24 * 60 * 60 }).catch(() => {
    expiry = undefined
  })
  await expiry
  try {
    await visitors.insertOne({ _id: code, at: now })
    return true
  } catch (err) {
    if (err.code === 11000) return false // already counted today
    throw err
  }
}

export async function record(db, event, { ip, secret, now = new Date() } = {}) {
  // Days follow Indian time.
  const day = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
  const add = { [event]: 1 }
  if (event === 'visit' && ip && (await isNew(db, visitorCode(ip, day, secret), now))) add.unique = 1
  await db.collection('daily').updateOne({ _id: day }, { $inc: add }, { upsert: true })
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()
  const event = req.body?.event
  if (!EVENTS.includes(event)) return res.status(400).end()
  if (process.env.MONGODB_URI) {
    try {
      // Vercel sets this header itself; a visitor cannot fake it.
      const ip = req.headers?.['x-real-ip']
      await record(await database(), event, { ip, secret: process.env.MONGODB_URI })
    } catch (err) {
      console.error('Counter failed:', err.name)
    }
  }
  res.status(204).end()
}
