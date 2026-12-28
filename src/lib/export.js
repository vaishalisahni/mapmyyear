import { Muxer, ArrayBufferTarget } from 'mp4-muxer'
import { zipSync } from 'fflate'
import { WIDTH, HEIGHT, FPS, TOTAL_FRAMES } from './animation.js'
import { drawFrame } from './draw.js'
import { preload } from './tiles.js'
import { mapStyle } from './mapStyles.js'
import { audioConfig, encodeMusic } from './music.js'

/** Tries the wanted frame rate first, then 30 fps (many phones can't encode 1080p60). */
async function encoderConfig(wanted) {
  if (!('VideoEncoder' in window)) {
    throw new Error('This browser cannot create video. Use a recent Chrome, Edge or Safari (iOS 17 or newer).')
  }
  for (const fps of wanted === 60 ? [60, 30] : [30]) {
    const level = fps === 60 ? '2a' : '28'
    for (const profile of ['6400', '4d00', '4200']) {
      const config = {
        codec: `avc1.${profile}${level}`,
        width: WIDTH,
        height: HEIGHT,
        bitrate: 8_000_000,
        framerate: fps,
      }
      if ((await VideoEncoder.isConfigSupported(config)).supported) return config
    }
  }
  throw new Error('This browser has no H.264 encoder. Try Chrome on a laptop or a newer phone.')
}

/** Renders every frame (not a screen recording), so nothing is dropped on a slow machine. */
export async function exportVideo(anim, options, onProgress) {
  const config = await encoderConfig(options.fps)
  const fps = config.framerate
  const step = FPS / fps
  const frames = TOTAL_FRAMES / step
  const audio = await audioConfig()
  if (!audio) throw new Error('This browser cannot add the music. Use a recent Chrome, Edge or Safari.')
  await preload(anim.cameras, mapStyle(options.style).layer, (p) => onProgress('Downloading map', p))

  const muxer = new Muxer({
    target: new ArrayBufferTarget(),
    video: { codec: 'avc', width: WIDTH, height: HEIGHT, frameRate: fps },
    audio: { codec: audio.muxed, numberOfChannels: 2, sampleRate: audio.config.sampleRate },
    fastStart: 'in-memory',
  })
  let failure = null
  const encoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (e) => (failure = e),
  })
  encoder.configure(config)

  const canvas = new OffscreenCanvas(WIDTH, HEIGHT)
  const ctx = canvas.getContext('2d', { alpha: false })
  // Keep the phone screen on: a locked phone pauses the render.
  const lock = await navigator.wakeLock?.request('screen').catch(() => null)
  try {
    for (let f = 0; f < frames; f++) {
      if (failure) throw failure
      drawFrame(ctx, anim, f * step, options)
      const frame = new VideoFrame(canvas, { timestamp: (f * 1e6) / fps, duration: 1e6 / fps })
      encoder.encode(frame, { keyFrame: f % (fps * 2) === 0 })
      frame.close()
      while (encoder.encodeQueueSize > 8) {
        await new Promise((r) => encoder.addEventListener('dequeue', r, { once: true }))
      }
      if (f % 15 === 0) {
        onProgress('Making your video', f / frames)
        await new Promise((r) => setTimeout(r))
      }
    }
  } finally {
    lock?.release()
  }
  await encoder.flush()
  if (failure) throw failure
  encoder.close()
  await encodeMusic(muxer, audio.config)
  muxer.finalize()

  const mp4 = new Uint8Array(muxer.target.buffer)
  const name = `travel_${options.year}`
  const zip = zipSync({ [`${name}.mp4`]: mp4 }, { level: 0 })
  return {
    name,
    mp4: new Blob([mp4], { type: 'video/mp4' }),
    zip: new Blob([zip], { type: 'application/zip' }),
  }
}
