// Vercel serverless function: adds 1 to today's total for an event.
// Stores counts only. No IP address, user agent, file or location is saved.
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

export async function record(db, event, now = new Date()) {
  // Days follow Indian time.
  const day = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
  await db.collection('daily').updateOne({ _id: day }, { $inc: { [event]: 1 } }, { upsert: true })
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()
  const event = req.body?.event
  if (!EVENTS.includes(event)) return res.status(400).end()
  if (process.env.MONGODB_URI) {
    try {
      await record(await database(), event)
    } catch (err) {
      console.error('Counter failed:', err.name)
    }
  }
  res.status(204).end()
}
