import { useEffect, useState } from 'react'

export const PRICE = '₹99'

const KEY = 'pro-session'
const session = () => {
  try {
    return localStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}
const remember = (token) => {
  try {
    if (token) localStorage.setItem(KEY, token)
    else localStorage.removeItem(KEY)
  } catch {
    // Storage blocked: sign-in lasts until the page is closed.
  }
}

let token = session()

async function api(body) {
  const res = await fetch('/api/pro', {
    method: body ? 'POST' : 'GET',
    headers: { ...(body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.')
  return data
}

const scripts = new Map()
export function loadScript(src) {
  if (!scripts.has(src)) {
    scripts.set(src, new Promise((resolve, reject) => {
      const tag = Object.assign(document.createElement('script'), { src, onload: resolve })
      tag.onerror = () => {
        scripts.delete(src)
        reject(new Error('Could not load. Check your internet and try again.'))
      }
      document.head.append(tag)
    }))
  }
  return scripts.get(src)
}

/**
 * Who is signed in and whether they have paid. Until payments are set up on the server,
 * Pro stays locked and shows "Coming soon".
 */
export function usePro() {
  const [state, setState] = useState({ ready: false, clientId: '', email: '', pro: false })
  const [error, setError] = useState('')
  const [paying, setPaying] = useState(false)
  const update = (patch) => setState((s) => ({ ...s, ...patch }))

  useEffect(() => {
    api().then((data) => update({ ...data, email: data.email ?? '' })).catch(() => {})
  }, [])

  async function signIn(credential) {
    setError('')
    try {
      const data = await api({ action: 'signin', credential })
      token = data.session
      remember(token)
      update({ email: data.email, pro: data.pro })
    } catch (e) {
      setError(e.message)
    }
  }

  function signOut() {
    token = ''
    remember('')
    window.google?.accounts.id.disableAutoSelect()
    update({ email: '', pro: false })
  }

  async function buy() {
    setError('')
    setPaying(true)
    try {
      await loadScript('https://checkout.razorpay.com/v1/checkout.js')
      const order = await api({ action: 'order' })
      if (order.pro) return update({ pro: true })
      await new Promise((resolve, reject) => {
        new window.Razorpay({
          key: order.key,
          order_id: order.orderId,
          amount: order.amount,
          currency: order.currency,
          name: 'MapMyYear',
          description: 'Pro, one-time',
          prefill: { email: state.email },
          handler: (r) =>
            api({ action: 'verify', orderId: r.razorpay_order_id, paymentId: r.razorpay_payment_id, signature: r.razorpay_signature })
              .then(() => update({ pro: true }))
              .then(resolve, reject),
          modal: { ondismiss: resolve },
        }).open()
      })
    } catch (e) {
      setError(e.message)
    } finally {
      setPaying(false)
    }
  }

  return { ...state, pro: state.ready && state.pro, error, paying, signIn, signOut, buy }
}
