// A tab left open keeps running old code. Every build gives the script a new file name,
// so comparing names with the server's index.html tells us a new version is live.
const scriptIn = (html) => html.match(/\/assets\/index-[\w-]+\.js/)?.[0]

export function watchForUpdate(onUpdate) {
  if (!import.meta.env.PROD) return () => {}
  const running = scriptIn(document.documentElement.innerHTML)

  const check = async () => {
    if (document.hidden) return
    try {
      const res = await fetch('/', { cache: 'no-store' })
      if (!res.ok) return
      const latest = scriptIn(await res.text())
      if (running && latest && latest !== running) onUpdate(latest)
    } catch {
      // Offline: try again later.
    }
  }

  const timer = setInterval(check, 5 * 60 * 1000)
  document.addEventListener('visibilitychange', check)
  window.addEventListener('pageshow', check)
  check()
  return () => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', check)
    window.removeEventListener('pageshow', check)
  }
}

/** Reloads by itself at most once per version, so a stale server copy can't cause a loop. */
export function reloadOnce(version) {
  try {
    if (sessionStorage.getItem('reloadedFor') === version) return false
    sessionStorage.setItem('reloadedFor', version)
  } catch {
    return false
  }
  window.location.reload()
  return true
}
