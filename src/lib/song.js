/** Second at which the music jumps in energy the most (the "drop"). */
export function findDrop(samples, rate) {
  const step = Math.floor(rate / 2)
  const loud = []
  for (let i = 0; i + step <= samples.length; i += step) {
    let sum = 0
    for (let j = i; j < i + step; j += 16) sum += samples[j] * samples[j]
    loud.push(Math.sqrt(sum / (step / 16)))
  }
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length
  let best = 0
  let at = 0
  for (let i = 8; i + 8 <= loud.length; i++) {
    const jump = mean(loud.slice(i, i + 8)) - mean(loud.slice(i - 8, i))
    if (jump > best) [best, at] = [jump, i]
  }
  return at / 2
}

/** Decodes the user's own audio file in the browser. */
export async function readSong(file, rate) {
  const ctx = new OfflineAudioContext(2, 1, rate)
  const buffer = await ctx.decodeAudioData(await file.arrayBuffer())
  return { name: file.name, buffer, drop: findDrop(buffer.getChannelData(0), buffer.sampleRate) }
}

/** The part of the song used in the video, faded in and out. */
export async function cutSong(song, start, seconds, rate) {
  const ctx = new OfflineAudioContext(2, rate * seconds, rate)
  const source = ctx.createBufferSource()
  const gain = ctx.createGain()
  source.buffer = song.buffer
  source.loop = song.buffer.duration - start < seconds
  gain.gain.setValueAtTime(0, 0)
  gain.gain.linearRampToValueAtTime(1, 0.3)
  gain.gain.setValueAtTime(1, seconds - 2)
  gain.gain.linearRampToValueAtTime(0, seconds)
  source.connect(gain).connect(ctx.destination)
  source.start(0, start)
  return ctx.startRendering()
}
