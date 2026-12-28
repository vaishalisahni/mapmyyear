/** Small drawings of each app's logo, so the share buttons are recognised at a glance. */
export default function AppIcon({ app }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {app === 'WhatsApp' && (
        <>
          <path fill="none" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round" d="M12 3a9 9 0 0 0-7.7 13.6L3 21l4.5-1.2A9 9 0 1 0 12 3z" />
          <path fill="#fff" d="M9 7.700c.2-.4.400-.4.600-.4h.5c.2 0 .4 0 .5.4l.8 1.900c.1.2 0 .400-.1.500l-.6.700c-.1.200-.1.300 0 .5.700 1.200 1.700 2.100 3 2.700.2.100.400.1.500-.1l.8-.9c.2-.2.300-.2.5-.1l1.800.9c.2.1.4.200.4.400 0 .8-.5 1.600-1.200 1.900-.7.300-1.600.400-3-.1-2.700-1-4.600-3.800-5-4.400-.3-.5-.8-1.300-.8-2.300 0-.8.400-1.400.800-1.600z" />
        </>
      )}
      {app === 'Instagram' && (
        <g fill="none" stroke="#fff" strokeWidth="1.9">
          <rect x="3.500" y="3.500" width="17" height="17" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17" cy="7" r="0.600" fill="#fff" />
        </g>
      )}
      {app === 'YouTube' && (
        <>
          <rect x="2.500" y="5.500" width="19" height="13" rx="4" fill="#fff" />
          <path fill="#ff0000" d="M10 9v6l5.5-3z" />
        </>
      )}
      {app === 'Facebook' && (
        <path fill="#fff" d="M13.5 22v-8h2.700l.5-3.300h-3.200V8.600c0-.9.400-1.700 1.800-1.700h1.500V4.100s-1.300-.2-2.500-.2c-2.600 0-4.200 1.500-4.200 4.300v2.500H7.300V14h2.800v8z" />
      )}
    </svg>
  )
}
