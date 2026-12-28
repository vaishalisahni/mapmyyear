import { WIDTH, HEIGHT } from './animation.js'
import { load, MAP_FAILED } from './tiles.js'

// The whole world as satellite tiles, wrapped onto a sphere by the graphics chip.
// Coarse levels come first: one tile already shows a globe, and it sharpens as more arrive.
const Z = 3
const SIDE = 2 ** Z
export const globeKeys = (layer) =>
  Array.from({ length: Z + 1 }, (_, z) =>
    Array.from({ length: 4 ** z }, (_, i) => `${layer}/${z}/${i % 2 ** z}/${Math.floor(i / 2 ** z)}`),
  ).flat()
const images = new Map()
const RAD = Math.PI / 180

const latitude = (y) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y)))
/** The flat map's scale at which the globe would have this radius on screen. */
const scaleFor = (radius, y) => radius * 2 * Math.PI * Math.cos(latitude(y))
const radiusOf = ({ y, s }) => s / (2 * Math.PI * Math.cos(latitude(y)))
const INTRO_FRAMES = 150

/** The camera for the globe style: it opens on the whole Earth and flies in to the trip. */
export function globeCamera({ x, y, s }, frame) {
  const near = Math.max(s, scaleFor(470, y))
  const t = Math.min(1, frame / INTRO_FRAMES)
  const ease = t * t * (3 - 2 * t)
  const whole = scaleFor(470, y)
  return { x, y, s: whole * (near / whole) ** ease }
}

/** 0 shows the globe, 1 the sharp flat map. Local trips would be too small to see on a sphere. */
export const flatShare = (camera) => Math.max(0, Math.min(1, (radiusOf(camera) - 800) / 900))

/** Where the globe is turned to and how big it is, taken from the flat map's camera. */
export function globeView(camera) {
  return { lon: (camera.x * 360 - 180) * RAD, lat: latitude(camera.y), radius: radiusOf(camera) }
}

/** Screen position of a map point. Points on the far side are held on the horizon. */
export function globeProject({ x, y }, view) {
  const lon = (x * 360 - 180) * RAD
  const lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * y)))
  const d = lon - view.lon
  let px = Math.cos(lat) * Math.sin(d)
  let py = Math.cos(view.lat) * Math.sin(lat) - Math.sin(view.lat) * Math.cos(lat) * Math.cos(d)
  const front = Math.sin(view.lat) * Math.sin(lat) + Math.cos(view.lat) * Math.cos(lat) * Math.cos(d)
  if (front < 0) {
    const length = Math.hypot(px, py) || 1
    px /= length
    py /= length
  }
  return [WIDTH / 2 + px * view.radius, HEIGHT / 2 - py * view.radius]
}

const SHADER = `precision highp float;
uniform sampler2D world;
uniform vec2 size;
uniform vec3 view; // longitude, latitude, radius in canvas pixels
uniform float scale;
const float PI = 3.141592653589793;
void main() {
  vec2 p = vec2(gl_FragCoord.x, gl_FragCoord.y) / scale - size / 2.0;
  vec2 q = p / view.z;
  float r = length(q);
  vec3 space = vec3(0.016, 0.035, 0.070);
  if (r > 1.0) {
    float glow = exp(-(r - 1.0) * 22.0);
    gl_FragColor = vec4(mix(space, vec3(0.36, 0.66, 1.0), glow * 0.75), 1.0);
    return;
  }
  float c = sqrt(1.0 - r * r);
  float lat = asin(clamp(c * sin(view.y) + q.y * cos(view.y), -1.0, 1.0));
  float lon = view.x + atan(q.x, c * cos(view.y) - q.y * sin(view.y));
  float phi = clamp(lat, -1.4844, 1.4844);
  vec2 uv = vec2(fract(lon / (2.0 * PI) + 0.5), 0.5 - log(tan(PI / 4.0 + phi / 2.0)) / (2.0 * PI));
  vec3 land = texture2D(world, uv).rgb;
  vec3 lit = land * (0.45 + 0.65 * c) + vec3(0.20, 0.42, 0.75) * pow(1.0 - c, 3.0);
  gl_FragColor = vec4(lit, 1.0);
}`

let gpu

function setup() {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH / 2 // half resolution is sharp enough for 64 tiles and keeps phones fast
  canvas.height = HEIGHT / 2
  const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true })
  if (!gl) return null
  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }'],
    [gl.FRAGMENT_SHADER, SHADER],
  ]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) {
    gl.texParameteri(gl.TEXTURE_2D, k, v)
  }
  gl.uniform2f(gl.getUniformLocation(program, 'size'), WIDTH, HEIGHT)
  gl.uniform1f(gl.getUniformLocation(program, 'scale'), canvas.width / WIDTH)

  const world = document.createElement('canvas')
  world.width = world.height = SIDE * 256
  return { canvas, gl, view: gl.getUniformLocation(program, 'view'), world, layer: '', count: -1, at: 0 }
}

/** Fetches the world's tiles; they are painted onto the globe as they arrive. */
export async function loadGlobe(layer, onProgress) {
  let done = 0
  let next = 0
  const keys = globeKeys(layer)
  const worker = async () => {
    while (next < keys.length) {
      const key = keys[next++]
      // A tile that fails is left to the coarser one already underneath it.
      await load(key).then((image) => images.set(key, image), () => {})
      onProgress?.(++done / keys.length)
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker))
  // Without even the four tiles of level 1 there is no usable picture.
  if (keys.slice(1, 5).some((key) => !images.has(key)) && !images.has(keys[0])) throw new Error(MAP_FAILED)
}

export function drawGlobe(ctx, view, layer) {
  if (gpu === undefined) gpu = setup() // null means no WebGL: don't try again every frame
  if (!gpu) return
  const { gl, canvas, world } = gpu
  const ready = globeKeys(layer).filter((key) => images.has(key))
  const changed = gpu.layer !== layer || gpu.count !== ready.length
  // Uploading the picture is costly, so while tiles trickle in it happens a few times a second.
  if (changed && (gpu.layer !== layer || ready.length === globeKeys(layer).length || performance.now() - gpu.at > 300)) {
    const paint = world.getContext('2d')
    paint.fillStyle = '#0c2340'
    paint.fillRect(0, 0, world.width, world.height)
    for (const key of ready) {
      const [, z, x, y] = key.split('/').map(Number)
      const size = world.width / 2 ** z
      paint.drawImage(images.get(key), x * size, y * size, size, size)
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, world)
    Object.assign(gpu, { layer, count: ready.length, at: performance.now() })
  }
  gl.viewport(0, 0, canvas.width, canvas.height)
  gl.uniform3f(gpu.view, view.lon, view.lat, view.radius)
  gl.drawArrays(gl.TRIANGLES, 0, 3)
  ctx.drawImage(canvas, 0, 0, WIDTH, HEIGHT)
}
