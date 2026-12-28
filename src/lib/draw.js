import { WIDTH, HEIGHT, FPS, TRAVEL_FRAMES, atTime } from './animation.js'
import { haversine } from './geo.js'
import { statRows } from './stats.js'
import { drawMap } from './tiles.js'
import { drawGlobe, globeView, globeProject, globeCamera, flatShare } from './globe.js'
import { mapStyle } from './mapStyles.js'
import { ICONS } from './transport.js'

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

const PINK = '#ff69a0'

/** The second person's route: dotted white with a pink dot. */
function drawFriend(ctx, anim, dot, toScreen) {
  const line = new Path2D()
  for (let i = 0; i <= dot.seg; i++) {
    const [x, y] = toScreen(anim.friendPts[i])
    if (i) line.lineTo(x, y)
    else line.moveTo(x, y)
  }
  line.lineTo(...toScreen(dot))
  ctx.strokeStyle = '#fff'
  ctx.setLineDash([2, 11])
  ctx.lineWidth = 5
  ctx.stroke(line)
  ctx.setLineDash([])
  const [x, y] = toScreen(dot)
  ctx.beginPath()
  ctx.arc(x, y, 13, 0, Math.PI * 2)
  ctx.fillStyle = PINK
  ctx.fill()
  ctx.lineWidth = 4
  ctx.stroke()
}

/** A polaroid that pops in when the dot reaches the moment the photo was taken. */
function drawPhoto(ctx, { bitmap, start, end }, frame) {
  const k = Math.max(0, Math.min(1, (frame - start) / (FPS * 0.25), (end - frame) / (FPS * 0.25)))
  const fit = Math.min(520 / bitmap.width, 520 / bitmap.height)
  const w = bitmap.width * fit
  const h = bitmap.height * fit
  ctx.save()
  ctx.globalAlpha = k
  ctx.translate(WIDTH / 2, HEIGHT - 640)
  ctx.rotate(-0.04)
  ctx.scale(0.85 + 0.15 * k, 0.85 + 0.15 * k)
  ctx.shadowColor = 'rgba(0,0,0,0.6)'
  ctx.shadowBlur = 30
  ctx.fillStyle = '#fff'
  ctx.fillRect(-w / 2 - 16, -h / 2 - 16, w + 32, h + 56)
  ctx.shadowBlur = 0
  ctx.drawImage(bitmap, -w / 2, -h / 2, w, h)
  ctx.restore()
}

function drawWrapped(ctx, stats, since) {
  ctx.globalAlpha = Math.min(1, since / (FPS * 0.6))
  ctx.fillStyle = 'rgba(6,14,10,0.9)'
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
  ctx.textAlign = 'center'
  text(ctx, 'MY TRAVEL WRAPPED', WIDTH / 2, 260, `700 40px ${SANS}`, '#ffd65a', 6)
  statRows(stats).forEach(([value, name], i) => {
    ctx.globalAlpha = Math.max(0, Math.min(1, since / (FPS * 0.3) - i))
    text(ctx, value, WIDTH / 2, 450 + i * 210, `700 100px ${SANS}`)
    text(ctx, name, WIDTH / 2, 530 + i * 210, `500 34px ${SANS}`, '#9db0a3')
  })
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

const paths = {}

/** The vehicle in place of the dot. A plane turns to face the way it is flying. */
function drawVehicle(ctx, [x, y], mode, heading, ring) {
  paths[mode] ??= new Path2D(ICONS[mode])
  ctx.save()
  ctx.translate(x, y)
  ctx.beginPath()
  ctx.arc(0, 0, 33, 0, Math.PI * 2)
  ctx.fillStyle = '#fff'
  ctx.shadowColor = 'rgba(0,0,0,0.5)'
  ctx.shadowBlur = 14
  ctx.fill()
  ctx.shadowBlur = 0
  ctx.lineWidth = 6
  ctx.strokeStyle = ring
  ctx.stroke()
  if (mode === 'flight') ctx.rotate(heading)
  ctx.scale(1.7, 1.7)
  ctx.translate(-12, -12)
  ctx.fillStyle = '#14201a'
  ctx.fill(paths[mode])
  ctx.restore()
}

/** Direction of travel on screen, as an angle from "up". */
function headingAt(anim, frame) {
  const now = anim.dots[frame]
  for (let back = 6; back <= 60; back += 6) {
    const then = anim.dots[Math.max(0, frame - back)]
    if (then.x !== now.x || then.y !== now.y) return Math.atan2(now.x - then.x, then.y - now.y)
  }
  return 0
}

function shade(ctx, y, height, top, bottom) {
  const g = ctx.createLinearGradient(0, y, 0, y + height)
  g.addColorStop(0, `rgba(0,0,0,${top})`)
  g.addColorStop(1, `rgba(0,0,0,${bottom})`)
  ctx.fillStyle = g
  ctx.fillRect(0, y, WIDTH, height)
}

export function drawFrame(ctx, anim, frame, { year, hook = '', style, photos = [], wrapped }) {
  const map = mapStyle(style)
  const camera = map.globe ? globeCamera(anim.cameras[frame], frame) : anim.cameras[frame]
  const dot = anim.dots[frame]
  const reveal = frame >= anim.travel
  // Once the first journey is done, its route stays on screen and the second one plays.
  const beside = anim.friendDots?.[frame] // both playing on the same dates
  const theirs = !!anim.friendPts && !beside && frame >= TRAVEL_FRAMES
  const mine = theirs ? anim.dots[TRAVEL_FRAMES - 1] : dot
  const friend = theirs ? dot : beside?.started ? beside : null
  const total = beside ? dot.km + beside.km : theirs ? mine.km + dot.km : dot.km
  const share = map.globe ? flatShare(camera) : 1
  const view = share < 1 && globeView(camera)
  const onMap = (p) => [(p.x - camera.x) * camera.s + WIDTH / 2, (p.y - camera.y) * camera.s + HEIGHT / 2]
  // Between the two, points glide from their place on the sphere to their place on the map.
  const toScreen = view
    ? (p) => {
        const [gx, gy] = globeProject(p, view)
        const [fx, fy] = onMap(p)
        return [gx + (fx - gx) * share, gy + (fy - gy) * share]
      }
    : onMap

  ctx.fillStyle = '#0b120e'
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
  if (view) drawGlobe(ctx, view, map.layer)
  if (share > 0) drawMap(ctx, camera, map.layer, share)
  ctx.fillStyle = map.shade
  ctx.fillRect(0, 0, WIDTH, HEIGHT)

  drawRoutes(ctx, anim, mine, toScreen)
  ctx.textBaseline = 'middle'
  drawLabels(ctx, anim, toScreen)
  if (friend) drawFriend(ctx, anim, friend, toScreen)
  if (!theirs || reveal) drawDot(ctx, toScreen(mine), frame)
  // Vehicles sit on top of the dots while travelling; the final overview keeps plain dots.
  if (!reveal) {
    const heading = headingAt(anim, frame)
    if (theirs) {
      if (dot.mode) drawVehicle(ctx, toScreen(dot), dot.mode, heading, PINK)
    } else {
      if (mine.mode) drawVehicle(ctx, toScreen(mine), mine.mode, heading, '#ffd65a')
      if (friend?.mode) drawVehicle(ctx, toScreen(friend), friend.mode, 0, PINK)
    }
  }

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
  text(ctx, theirs && !reveal ? 'Their journey' : `${year} Travel Timeline`, WIDTH / 2, 121, `500 30px ${SANS}`)
  text(ctx, `${Math.round(reveal ? total : dot.km).toLocaleString('en-IN')} km`, WIDTH / 2, 222, `700 104px ${SANS}`)
  const date = reveal ? (anim.friendPts ? 'BOTH JOURNEYS' : 'TOTAL DISTANCE') : fmtDate.format(dot.t).toUpperCase()
  text(ctx, date, WIDTH / 2, 308, `500 28px ${SANS}`, '#d5d9d6', 5)
  const legs = anim.legs[theirs ? 1 : 0]
  const leg = !reveal && legs.get(dot.trip)
  if (leg) text(ctx, `Trip ${dot.trip} of ${Math.max(...legs.keys())}`, WIDTH / 2, 352, `700 28px ${SANS}`, '#ffd65a')

  // Were they where the first person was at that very moment?
  const other = beside ?? (theirs && dot.t >= anim.pts[0].t ? atTime(anim.pts, dot.t) : null)
  if (friend && other && !reveal && haversine(dot, other) < 0.2) {
    text(ctx, '♥  together', WIDTH / 2, 398, `700 34px ${SANS}`, '#ff9bd2')
  }
  const photo = photos.find((p) => frame >= p.start && frame < p.end)
  if (photo) drawPhoto(ctx, photo, frame)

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
  let title = reveal ? [anim.mainPlace, year].filter(Boolean).join('  •  ') : anim.titles[frame]
  if (leg && leg.from && leg.to && leg.from !== leg.to) title = `${leg.from} → ${leg.to}`
  const sub = reveal ? `${short.format(first)} – ${fmtDate.format(last)}` : fmtMonth.format(dot.t)
  ctx.font = `600 68px ${SERIF}`
  const size = Math.min(68, Math.floor((68 * (WIDTH - 80)) / ctx.measureText(title).width))
  text(ctx, title, WIDTH / 2, HEIGHT - 240, `600 ${size}px ${SERIF}`)
  text(ctx, sub.toUpperCase(), WIDTH / 2, HEIGHT - 170, `500 26px ${SANS}`, '#d5d9d6', 5)
  // The Wrapped screen takes over once the routes have been revealed.
  const wrapAt = anim.travel + FPS * 4
  if (wrapped && frame >= wrapAt) drawWrapped(ctx, wrapped, frame - wrapAt)
  map.credit.forEach((line, i) => text(ctx, line, WIDTH / 2, HEIGHT - 82 + i * 28, `500 19px ${SANS}`, '#aab2ad'))
}
