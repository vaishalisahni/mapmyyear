import { SECONDS } from './animation.js'

export const SAMPLE_RATE = 48000

// An original travel-reel beat made in the browser, so there is no copyright claim.
// 100 BPM puts exactly 10 bars in the 24 s journey; the last 4 s land on the zoom-out.
const BEAT = 0.6
const BAR = BEAT * 4
const BARS = 10
const DROP = 2 // bar where the drums come in

// Fmaj7 – G – Em7 – Am7 (MIDI note numbers): hopeful, "road trip" feel.
const CHORDS = [
  [53, 57, 60, 64],
  [55, 59, 62, 67],
  [52, 55, 59, 62],
  [57, 60, 64, 67],
]
// Hook melody, one entry per half-beat; 0 is a rest.
const HOOK = [
  [81, 0, 79, 76, 0, 72, 76, 0],
  [79, 0, 74, 0, 79, 81, 0, 83],
  [83, 0, 79, 76, 0, 79, 0, 74],
  [76, 0, 72, 0, 76, 79, 81, 0],
]
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12)

function envelope(ctx, out, start, peak, decay, attack = 0.005) {
  const amp = ctx.createGain()
  amp.gain.setValueAtTime(0.0001, start)
  amp.gain.linearRampToValueAtTime(peak, start + attack)
  amp.gain.exponentialRampToValueAtTime(0.0001, start + attack + decay)
  amp.connect(out)
  return amp
}

function tone(ctx, out, { midi, start, length, gain, type = 'sine', attack, detune = 0 }) {
  const osc = ctx.createOscillator()
  osc.type = type
  osc.frequency.value = hz(midi)
  osc.detune.value = detune
  osc.connect(envelope(ctx, out, start, gain, length, attack))
  osc.start(start)
  osc.stop(start + length + (attack ?? 0) + 0.05)
}

function kick(ctx, out, start) {
  const osc = ctx.createOscillator()
  osc.frequency.setValueAtTime(140, start)
  osc.frequency.exponentialRampToValueAtTime(45, start + 0.12)
  osc.connect(envelope(ctx, out, start, 0.9, 0.3))
  osc.start(start)
  osc.stop(start + 0.35)
}

/** Filtered noise: claps, hi-hats, risers and the crash. */
function noise(ctx, out, buffer, { start, gain, decay, type = 'highpass', freq, attack }) {
  const src = ctx.createBufferSource()
  src.buffer = buffer
  const filter = ctx.createBiquadFilter()
  filter.type = type
  filter.frequency.value = freq
  src.connect(filter).connect(envelope(ctx, out, start, gain, decay, attack))
  src.start(start)
  src.stop(start + decay + (attack ?? 0) + 0.05)
}

async function render() {
  const ctx = new OfflineAudioContext(2, SAMPLE_RATE * SECONDS, SAMPLE_RATE)

  const hiss = ctx.createBuffer(1, SAMPLE_RATE * 3, SAMPLE_RATE)
  const samples = hiss.getChannelData(0)
  let seed = 1
  for (let i = 0; i < samples.length; i++) {
    seed = (seed * 16807) % 2147483647
    samples[i] = (seed / 2147483647) * 2 - 1
  }

  const master = ctx.createDynamicsCompressor()
  const fade = ctx.createGain()
  fade.gain.setValueAtTime(1, SECONDS - 2)
  fade.gain.linearRampToValueAtTime(0, SECONDS)
  master.connect(fade).connect(ctx.destination)

  // Chords and bass "pump" around each kick, the usual reel groove.
  const pump = ctx.createGain()
  pump.connect(master)
  // Echo on the melody.
  const lead = ctx.createGain()
  const echo = ctx.createDelay(1)
  const feedback = ctx.createGain()
  echo.delayTime.value = BEAT * 0.75
  feedback.gain.value = 0.3
  lead.connect(master)
  lead.connect(echo).connect(feedback).connect(echo)
  feedback.connect(master)

  for (let bar = 0; bar < BARS; bar++) {
    const start = bar * BAR
    const chord = CHORDS[bar % 4]
    const drums = bar >= DROP

    for (const midi of chord) {
      for (const detune of [-7, 7]) {
        tone(ctx, pump, { midi, start, length: BAR, gain: 0.035, type: 'triangle', attack: 0.08, detune })
      }
    }
    // Plucked melody: quiet teaser first, full once the beat drops.
    HOOK[bar % 4].forEach((midi, i) => {
      if (!midi) return
      const at = start + (i * BEAT) / 2
      tone(ctx, lead, { midi, start: at, length: 0.32, gain: drums ? 0.13 : 0.07, type: 'triangle' })
      tone(ctx, lead, { midi: midi + 12, start: at, length: 0.18, gain: 0.025 })
    })
    if (!drums) continue

    for (let beat = 0; beat < 4; beat++) {
      const at = start + beat * BEAT
      kick(ctx, master, at)
      pump.gain.setValueAtTime(0.35, at)
      pump.gain.linearRampToValueAtTime(1, at + BEAT * 0.6)
      if (beat % 2) noise(ctx, master, hiss, { start: at, gain: 0.3, decay: 0.16, type: 'bandpass', freq: 1800 })
      for (const half of [0, 0.5]) {
        noise(ctx, master, hiss, { start: at + half * BEAT, gain: half ? 0.14 : 0.06, decay: 0.05, freq: 8000 })
      }
      tone(ctx, pump, { midi: chord[0] - 12, start: at + BEAT / 2, length: 0.28, gain: 0.3 })
    }
  }

  // Risers into the drop and into the zoom-out.
  for (const hit of [DROP * BAR, BARS * BAR]) {
    noise(ctx, master, hiss, { start: hit - BEAT * 3, gain: 0.14, attack: BEAT * 3, decay: 0.08, freq: 3000 })
  }
  // Finale: one big hit and a ringing chord while every route is revealed.
  const end = BARS * BAR
  kick(ctx, master, end)
  noise(ctx, master, hiss, { start: end, gain: 0.25, decay: 2.5, freq: 5000 })
  for (const midi of [41, 53, 57, 60, 64, 69, 76]) {
    tone(ctx, master, { midi, start: end, length: 3.8, gain: 0.07, type: 'triangle', attack: 0.02 })
  }

  const buffer = await ctx.startRendering()
  // Level the track so it is clear on a phone speaker without clipping.
  let peak = 0
  for (let ch = 0; ch < 2; ch++) for (const v of buffer.getChannelData(ch)) peak = Math.max(peak, Math.abs(v))
  for (let ch = 0; ch < 2; ch++) {
    const d = buffer.getChannelData(ch)
    for (let i = 0; i < d.length; i++) d[i] *= 0.85 / (peak || 1)
  }
  return buffer
}

let cached
export const soundtrack = () => (cached ??= render())

/** AAC plays everywhere; Opus is the fallback where the browser can't make AAC. */
export async function audioConfig() {
  if (!('AudioEncoder' in window)) return null
  for (const [codec, muxed] of [['mp4a.40.2', 'aac'], ['opus', 'opus']]) {
    const config = { codec, sampleRate: SAMPLE_RATE, numberOfChannels: 2, bitrate: 128_000 }
    if ((await AudioEncoder.isConfigSupported(config)).supported) return { config, muxed }
  }
  return null
}

export async function encodeMusic(muxer, config) {
  const buffer = await soundtrack()
  let failure = null
  const encoder = new AudioEncoder({
    output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
    error: (e) => (failure = e),
  })
  encoder.configure(config)
  const size = SAMPLE_RATE / 10
  for (let at = 0; at < buffer.length; at += size) {
    const n = Math.min(size, buffer.length - at)
    const planes = new Float32Array(n * 2)
    planes.set(buffer.getChannelData(0).subarray(at, at + n), 0)
    planes.set(buffer.getChannelData(1).subarray(at, at + n), n)
    const data = new AudioData({
      format: 'f32-planar', sampleRate: SAMPLE_RATE, numberOfFrames: n, numberOfChannels: 2,
      timestamp: (at / SAMPLE_RATE) * 1e6, data: planes,
    })
    encoder.encode(data)
    data.close()
  }
  await encoder.flush()
  encoder.close()
  if (failure) throw failure
}
