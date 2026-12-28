import { useEffect, useRef } from 'react'
import { useLanguage } from '../i18n/index.jsx'
import { loadScript, PRICE } from '../lib/pro.js'

/** Google's own button. Its script is only fetched once the button is actually on screen. */
function GoogleButton({ clientId, onCredential }) {
  const box = useRef(null)
  const callback = useRef(onCredential)
  callback.current = onCredential
  const { lang } = useLanguage()

  useEffect(() => {
    const watch = new IntersectionObserver(async ([entry]) => {
      if (!entry.isIntersecting) return
      watch.disconnect()
      await loadScript('https://accounts.google.com/gsi/client')
      if (!box.current) return
      window.google.accounts.id.initialize({ client_id: clientId, callback: (r) => callback.current(r.credential) })
      window.google.accounts.id.renderButton(box.current, { theme: 'filled_black', size: 'large', shape: 'pill', text: 'signin_with', width: 260, locale: lang })
    })
    watch.observe(box.current)
    return () => watch.disconnect()
  }, [clientId, lang])

  return <div className="google" ref={box} />
}

/** Sign in, then pay once. Renders nothing until payments are set up on the server. */
export default function ProBuy({ account }) {
  const { t } = useLanguage()
  if (!account.ready) return null
  const { email, pro, paying, error, clientId, signIn, signOut, buy } = account
  return (
    <div className="buy">
      {!email && (
        <>
          <p>{t('Sign in to buy Pro, or to use a Pro you already bought.')}</p>
          <GoogleButton clientId={clientId} onCredential={signIn} />
        </>
      )}
      {email && !pro && (
        <button type="button" className="primary" disabled={paying} onClick={buy}>
          {paying ? t('Opening payment…') : t('Buy Pro for {price}', { price: PRICE })}
        </button>
      )}
      {email && (
        <p className="who">
          {pro ? t('Pro is active for {email}', { email }) : email}
          <button type="button" className="link" onClick={signOut}>{t('Sign out')}</button>
        </p>
      )}
      {error && <p className="error" role="alert">{t(error)}</p>}
    </div>
  )
}
