/** Anonymous counter. Sends only the event name, and never gets in the user's way. */
export function track(event) {
  if (!import.meta.env.PROD) return
  fetch('/api/track', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ event }),
    keepalive: true,
  }).catch(() => {})
}

/** Once per browser tab, so refreshing doesn't inflate the number. */
export function trackVisit() {
  try {
    if (sessionStorage.getItem('counted')) return
    sessionStorage.setItem('counted', '1')
  } catch {
    // Storage blocked: count it anyway.
  }
  track('visit')
}
