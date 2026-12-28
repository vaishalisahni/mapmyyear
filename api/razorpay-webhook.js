// Razorpay tells us about payments and refunds here, even if the buyer closed the tab.
import { createHmac } from 'node:crypto'
import { database, matches } from './pro.js'

export async function applyEvent(db, event) {
  const orderId = event?.payload?.payment?.entity?.order_id
  if (!orderId) return
  const users = db.collection('pro_users')
  if (event.event === 'payment.captured') {
    const paymentId = event.payload.payment.entity.id
    await users.updateOne({ orderId, status: { $ne: 'refunded' } }, { $set: { status: 'paid', paymentId, paidAt: new Date() } })
  }
  if (event.event === 'refund.processed') await users.updateOne({ orderId }, { $set: { status: 'refunded' } })
}

export default async function handler(req, res) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET
  if (req.method !== 'POST' || !secret) return res.status(404).end()
  // The signature covers the exact bytes sent, so read them before anything parses them.
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  const raw = Buffer.concat(chunks)
  if (!matches(createHmac('sha256', secret).update(raw).digest('hex'), req.headers['x-razorpay-signature'])) {
    return res.status(400).end()
  }
  try {
    await applyEvent(await database(), JSON.parse(raw.toString()))
  } catch (err) {
    console.error('Webhook failed:', err.name)
    return res.status(500).end() // Razorpay sends it again
  }
  res.status(200).end()
}
