import { WIDTH, HEIGHT } from './animation.js'

export const ATTRIBUTION = [
  'Sentinel-2 cloudless 2020 by EOX IT Services GmbH (CC BY-NC-SA 4.0)',
  'Contains modified Copernicus Sentinel data 2020  •  cloudless.eox.at',
]
const url = (z, x, y) =>
  `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/${z}/${y}/${x}.jpg`

const done = new Map()
const pending = new Map()

export function load(key) {
  if (done.has(key)) return Promise.resolve(done.get(key))
  if (!pending.has(key)) {
    const [z, x, y] = key.split('/').map(Number)
    const attempt = async (left) => {
      try {
        const res = await fetch(url(z, x, y))
        if (!res.ok) throw new Error(`Map tile ${key}: HTTP ${res.status}`)
        return await createImageBitmap(await res.blob())
      } catch (err) {
        if (!left) throw err
        await new Promise((r) => setTimeout(r, 800))
        return attempt(left - 1)
      }
    }
    pending.set(
      key,
      attempt(3)
        .then((img) => (done.set(key, img), img))
        .finally(() => pending.delete(key)),
    )
  }
  return pending.get(key)
}

/** Tiles covering a camera view, with where each one lands on the canvas. */
function tilesAt({ x, y, s }, z) {
  const n = 2 ** z
  const size = s / n
  const left = x * s - WIDTH / 2
  const top = y * s - HEIGHT / 2
  const out = []
  for (let ty = Math.floor(top / size); ty * size < top + HEIGHT; ty++) {
    for (let tx = Math.floor(left / size); tx * size < left + WIDTH; tx++) {
      if (ty < 0 || ty >= n) continue
      out.push({ z, x: ((tx % n) + n) % n, y: ty, dx: tx * size - left, dy: ty * size - top, size })
    }
  }
  return out
}

/** The two zoom levels around the camera, with how far we are towards the sharper one. */
function levels({ s }) {
  const z = Math.max(3, Math.min(14, Math.log2(s / 256)))
  return { low: Math.floor(z), high: Math.ceil(z), mix: z - Math.floor(z) }
}

export function tilesFor(camera) {
  const { low, high } = levels(camera)
  return low === high ? tilesAt(camera, low) : [...tilesAt(camera, low), ...tilesAt(camera, high)]
}

export async function preload(cameras, onProgress) {
  const keys = [...new Set(cameras.flatMap((c) => tilesFor(c).map((t) => `${t.z}/${t.x}/${t.y}`)))]
  let next = 0
  let loaded = 0
  const worker = async () => {
    while (next < keys.length) {
      await load(keys[next++])
      onProgress?.(++loaded / keys.length)
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker))
}

/** Draws the basemap; a missing tile is requested and a blurrier parent shown meanwhile. */
export function drawMap(ctx, camera) {
  const { low, high, mix } = levels(camera)
  drawLevel(ctx, tilesAt(camera, low))
  // Fade the sharper level in, so zooming never "pops".
  if (high !== low) {
    ctx.globalAlpha = mix
    drawLevel(ctx, tilesAt(camera, high))
    ctx.globalAlpha = 1
  }
}

function drawLevel(ctx, tiles) {
  for (const t of tiles) {
    const key = `${t.z}/${t.x}/${t.y}`
    if (!done.has(key)) load(key).catch(() => {})
    for (let up = 0; up <= 6 && t.z - up >= 0; up++) {
      const img = done.get(`${t.z - up}/${t.x >> up}/${t.y >> up}`)
      if (!img) continue
      const part = 256 / 2 ** up
      const mask = 2 ** up - 1
      ctx.drawImage(img, (t.x & mask) * part, (t.y & mask) * part, part, part, t.dx, t.dy, t.size + 0.7, t.size + 0.7)
      break
    }
  }
}

/** Fetches a few coarse tiles first, so the preview never shows black squares. */
export function warm(cameras) {
  const coarse = cameras.filter((_, i) => i % 30 === 0).map((c) => ({ ...c, s: c.s / 8 }))
  return preload(coarse).catch(() => {})
}
