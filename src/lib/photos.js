/** Capture time from a JPEG's EXIF block, or null. */
export function exifDate(buffer) {
  const head = new Uint8Array(buffer, 0, Math.min(buffer.byteLength, 131072))
  if (head[0] !== 0xff || head[1] !== 0xd8) return null
  const text = new TextDecoder('latin1').decode(head)
  // The capture time is written after the edit time, so the last match is the best one.
  const found = [...text.matchAll(/(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/g)].at(-1)
  if (!found) return null
  const [, y, mo, d, h, mi, s] = found.map(Number)
  const date = new Date(y, mo - 1, d, h, mi, s)
  return Number.isNaN(date.getTime()) ? null : date.getTime()
}

/** Reads photos in the browser and shrinks them. Nothing is uploaded. */
export async function readPhotos(files) {
  const photos = []
  let skipped = 0
  for (const file of [...files].slice(0, 12)) {
    try {
      const t = exifDate(await file.slice(0, 131072).arrayBuffer()) ?? file.lastModified
      const bitmap = await createImageBitmap(file, { resizeWidth: 700, resizeQuality: 'medium' })
      photos.push({ t, bitmap })
    } catch {
      skipped++ // e.g. HEIC, which most browsers cannot open
    }
  }
  return { photos: photos.sort((a, b) => a.t - b.t), skipped }
}

/** Which frames each photo is on screen, spaced out so they never overlap. */
export function schedulePhotos(photos, dots, travelFrames, hold) {
  let free = 0
  const slots = []
  for (const photo of photos) {
    let at = 0
    while (at < travelFrames - 1 && dots[at].t < photo.t) at++
    const start = Math.max(at, free)
    if (start + hold > travelFrames + hold / 2) break
    slots.push({ start, end: start + hold, bitmap: photo.bitmap })
    free = start + hold
  }
  return slots
}
