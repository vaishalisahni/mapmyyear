// Decorative looping route: shows what the video will feel like before any upload.
const ROUTE = 'M40 300 C90 280 70 210 130 200 S210 250 235 180 S200 90 270 80 S330 150 350 110 S390 40 420 50'
const STOPS = [[40, 300, 'Jan'], [130, 200, 'Mar'], [235, 180, 'Jun'], [270, 80, 'Sep'], [420, 50, 'Dec']]

export default function HeroMap() {
  return (
    <svg className="hero-map" viewBox="0 0 460 340" role="img" aria-label="An animated travel route">
      {[...Array(8)].map((_, i) => <path key={`h${i}`} d={`M0 ${i * 48 + 10}H460`} className="grid-line" />)}
      {[...Array(10)].map((_, i) => <path key={`v${i}`} d={`M${i * 50 + 5} 0V340`} className="grid-line" />)}
      <path d={ROUTE} className="route-ghost" />
      <path d={ROUTE} className="route-draw" pathLength="1" />
      {STOPS.map(([x, y, label]) => (
        <g key={label} className="stop">
          <circle cx={x} cy={y} r="5" />
          <text x={x + 10} y={y + 18}>{label}</text>
        </g>
      ))}
      <circle r="9" className="traveller">
        <animateMotion dur="6s" repeatCount="indefinite" path={ROUTE} />
      </circle>
    </svg>
  )
}
