import { unzipSync, strFromU8 } from 'fflate'
import { normalize } from './timeline.js'

/** Accepts Timeline.json, or a zip containing it. Everything stays in the browser. */
export async function readTimeline(file) {
  try {
    return normalize(await parse(file))
  } catch (e) {
    if (e instanceof SyntaxError) throw new Error('That file is not valid JSON. Pick the Timeline export itself.')
    throw e
  }
}

async function parse(file) {
  if (!file.name.toLowerCase().endsWith('.zip')) return JSON.parse(await file.text())
  const files = unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter: (f) => f.name.toLowerCase().endsWith('.json'),
  })
  const [first] = Object.values(files)
  if (!first) throw new Error('No .json file inside that zip.')
  return JSON.parse(strFromU8(first))
}
