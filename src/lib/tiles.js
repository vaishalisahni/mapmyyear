import { WIDTH, HEIGHT } from './animation.js'
import { tileUrl } from './mapStyles.js'

export const MAP_FAILED = 'Could not download the map. Check your internet, then press Create my video again.'

const done = new Map()
const pending = new Map()

export function load(key) {
  if (done.has(key)) return Promise.resolve(done.get(key))
  if (!pending.has(key)) {
    const [layer, z, x, y] = key.split('/')
    const attempt = async (left) => {
      try {
        const res = await fetch(tileUrl(layer, z, x, y), { signal: AbortSignal.timeout(20000) })
        if (!res.ok) throw new Error(`Map tile ${key}: HTTP ${res.status}`)
        return await createImageBitmap(await res.blob())
      } catch (err) {
        if (!left) throw err
        await new Promise((r) => setTimeout(r, 800 * (5 - left)))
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

/** A tile the server won't give is covered by a blurrier one from a level or two up. */
export async function loadOrParent(key, get = load) {
  const [layer, z, x, y] = key.split('/')
  try {
    return await get(key)
  } catch {
    for (let up = 1; up <= 3 && z - up >= 0; up++) {
      try {
        return await get(`${layer}/${z - up}/${x >> up}/${y >> up}`)
      } catch {
        // Try a coarser one.
      }
    }
    throw new Error(MAP_FAILED)
  }
}

export async function preload(cameras, layer, onProgress) {
  const keys = [...new Set(cameras.flatMap((c) => tilesFor(c).map((t) => `${layer}/${t.z}/${t.x}/${t.y}`)))]
  let next = 0
  let loaded = 0
  const worker = async () => {
    while (next < keys.length) {
      await loadOrParent(keys[next++])
      onProgress?.(++loaded / keys.length)
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker))
}

/** Draws the basemap; a missing tile is requested and a blurrier parent shown meanwhile. */
export function drawMap(ctx, camera, layer, opacity = 1) {
  const { low, high, mix } = levels(camera)
  ctx.globalAlpha = opacity
  drawLevel(ctx, tilesAt(camera, low), layer)
  // Fade the sharper level in, so zooming never "pops".
  if (high !== low) {
    ctx.globalAlpha = opacity * mix
    drawLevel(ctx, tilesAt(camera, high), layer)
  }
  ctx.globalAlpha = 1
}

function drawLevel(ctx, tiles, layer) {
  for (const t of tiles) {
    const key = `${layer}/${t.z}/${t.x}/${t.y}`
    if (!done.has(key)) load(key).catch(() => {})
    for (let up = 0; t.z - up >= 0; up++) {
      const img = done.get(`${layer}/${t.z - up}/${t.x >> up}/${t.y >> up}`)
      if (!img) continue
      const part = 256 / 2 ** up
      const mask = 2 ** up - 1
      ctx.drawImage(img, (t.x & mask) * part, (t.y & mask) * part, part, part, t.dx, t.dy, t.size + 0.7, t.size + 0.7)
      break
    }
  }
}

/** Fetches a few coarse tiles first, so the preview never shows black squares. */
export async function warm(cameras, layer) {
  const sample = cameras.filter((_, i) => i % 30 === 0)
  // A handful of very coarse tiles arrives quickly; sharper ones follow.
  for (const shrink of [64, 8]) {
    await preload(sample.map((c) => ({ ...c, s: c.s / shrink })), layer).catch(() => {})
  }
}
