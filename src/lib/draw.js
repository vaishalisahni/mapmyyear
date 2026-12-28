import { WIDTH, HEIGHT, FPS, TRAVEL_FRAMES } from './animation.js'
import { drawMap } from './tiles.js'
import { mapStyle } from './mapStyles.js'

export const MONTH_COLORS = [
  '#ffd65a', '#5ac8ff', '#ff69a0', '#78eb96', '#ffa546', '#a582ff',
  '#46e1eb', '#ff7864', '#d2eb5f', '#ff9bd2', '#73afff', '#ffe182',
]
const SANS = '"DM Sans", sans-serif'
const SERIF = '"Cormorant Garamond", serif'

export const loadFonts = () =>
  Promise.all(['500 30px "DM Sans"', '700 90px "DM Sans"', '600 60px "Cormorant Garamond"'].map((f) => document.fonts.load(f)))

const fmtDate = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
const fmtMonth = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' })

function text(ctx, str, x, y, font, color = '#fff', spacing = 0) {
  ctx.font = font
  ctx.letterSpacing = `${spacing}px`
  ctx.fillStyle = color
  ctx.fillText(str, x, y)
  ctx.letterSpacing = '0px'
}

function drawRoutes(ctx, anim, dot, toScreen) {
  const { pts } = anim
  const runs = []
  for (let i = 0; i <= dot.seg; i++) {
    const color = MONTH_COLORS[new Date(pts[i].t).getMonth()]
    if (runs.at(-1)?.color !== color) runs.push({ color, path: [toScreen(pts[i])] })
    runs.at(-1).path.push(toScreen(i === dot.seg ? dot : pts[i + 1]))
  }
  ctx.lineCap = ctx.lineJoin = 'round'
  for (const { color, path } of runs) {
    const line = new Path2D()
    path.forEach(([x, y], i) => (i ? line.lineTo(x, y) : line.moveTo(x, y)))
    ctx.strokeStyle = color
    for (const [width, alpha] of [[14, 0.14], [8, 0.24], [3.5, 0.95]]) {
      ctx.lineWidth = width
      ctx.globalAlpha = alpha
      ctx.stroke(line)
    }
  }
  ctx.globalAlpha = 1
}

function drawLabels(ctx, anim, toScreen) {
  const taken = []
  ctx.textAlign = 'left'
  for (const place of anim.places) {
    const [x, y] = toScreen(place)
    if (x < 30 || x > WIDTH - 60 || y < 380 || y > HEIGHT - 330) continue
    ctx.font = `500 28px ${SANS}`
    const w = ctx.measureText(place.name).width
    const flip = x + w + 20 > WIDTH
    const box = [flip ? x - w - 30 : x - 20, y - 34, flip ? x + 20 : x + w + 30, y + 34]
    if (taken.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) continue
    taken.push(box)
    ctx.shadowColor = '#000'
    ctx.shadowBlur = 8
    ctx.beginPath()
    ctx.arc(x, y, 5, 0, Math.PI * 2)
    ctx.fillStyle = '#fff'
    ctx.fill()
    ctx.fillText(place.name, flip ? x - w - 14 : x + 14, y + 1)
    ctx.shadowBlur = 0
    if (taken.length === 9) break
  }
}

function drawDot(ctx, [x, y], frame) {
  const r = 46 + 5 * Math.sin((frame / FPS) * Math.PI * 2)
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r)
  glow.addColorStop(0, 'rgba(255,250,200,0.95)')
  glow.addColorStop(0.3, 'rgba(255,220,100,0.55)')
  glow.addColorStop(1, 'rgba(255,200,60,0)')
  ctx.fillStyle = glow
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
  ctx.beginPath()
  ctx.arc(x, y, 10, 0, Math.PI * 2)
  ctx.fillStyle = '#fff'
  ctx.fill()
}

function shade(ctx, y, height, top, bottom) {
  const g = ctx.createLinearGradient(0, y, 0, y + height)
  g.addColorStop(0, `rgba(0,0,0,${top})`)
  g.addColorStop(1, `rgba(0,0,0,${bottom})`)
  ctx.fillStyle = g
  ctx.fillRect(0, y, WIDTH, height)
}

export function drawFrame(ctx, anim, frame, { year, hook = '', style }) {
  const map = mapStyle(style)
  const camera = anim.cameras[frame]
  const dot = anim.dots[frame]
  const reveal = frame >= TRAVEL_FRAMES
  const toScreen = (p) => [(p.x - camera.x) * camera.s + WIDTH / 2, (p.y - camera.y) * camera.s + HEIGHT / 2]

  ctx.fillStyle = '#0b120e'
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
  drawMap(ctx, camera, map.layer)
  ctx.fillStyle = map.shade
  ctx.fillRect(0, 0, WIDTH, HEIGHT)

  drawRoutes(ctx, anim, dot, toScreen)
  ctx.textBaseline = 'middle'
  drawLabels(ctx, anim, toScreen)
  drawDot(ctx, toScreen(dot), frame)

  shade(ctx, 0, 440, 0.75, 0)
  shade(ctx, HEIGHT - 460, 460, 0, 0.85)

  ctx.textAlign = 'center'
  ctx.beginPath()
  ctx.roundRect(WIDTH / 2 - 190, 90, 380, 60, 30)
  ctx.fillStyle = 'rgba(0,0,0,0.45)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'
  ctx.lineWidth = 2
  ctx.stroke()
  text(ctx, `${year} Travel Timeline`, WIDTH / 2, 121, `500 30px ${SANS}`)
  text(ctx, `${Math.round(dot.km).toLocaleString('en-IN')} km`, WIDTH / 2, 222, `700 104px ${SANS}`)
  const date = reveal ? 'TOTAL DISTANCE' : fmtDate.format(dot.t).toUpperCase()
  text(ctx, date, WIDTH / 2, 308, `500 28px ${SANS}`, '#d5d9d6', 5)

  // Optional opening line, fading out after three seconds.
  if (hook && frame < FPS * 3) {
    ctx.globalAlpha = Math.min(1, (FPS * 3 - frame) / FPS)
    ctx.shadowColor = '#000'
    ctx.shadowBlur = 16
    ctx.font = `600 64px ${SERIF}`
    const lines = ['']
    for (const word of hook.split(/\s+/)) {
      const next = `${lines.at(-1)} ${word}`.trim()
      if (ctx.measureText(next).width > 920 && lines.at(-1)) lines.push(word)
      else lines[lines.length - 1] = next
    }
    lines.forEach((l, i) => text(ctx, l, WIDTH / 2, 440 + i * 76, `600 64px ${SERIF}`))
    ctx.shadowBlur = 0
    ctx.globalAlpha = 1
  }

  const first = anim.pts[0].t
  const last = anim.pts.at(-1).t
  const short = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short' })
  const title = reveal ? [anim.mainPlace, year].filter(Boolean).join('  •  ') : anim.titles[frame]
  const sub = reveal ? `${short.format(first)} – ${fmtDate.format(last)}` : fmtMonth.format(dot.t)
  text(ctx, title, WIDTH / 2, HEIGHT - 240, `600 68px ${SERIF}`)
  text(ctx, sub.toUpperCase(), WIDTH / 2, HEIGHT - 170, `500 26px ${SANS}`, '#d5d9d6', 5)
  map.credit.forEach((line, i) => text(ctx, line, WIDTH / 2, HEIGHT - 82 + i * 28, `500 19px ${SANS}`, '#aab2ad'))
}
