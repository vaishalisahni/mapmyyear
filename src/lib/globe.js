import { WIDTH, HEIGHT } from './animation.js'
import { load, MAP_FAILED } from './tiles.js'

// The whole world as 64 satellite tiles, wrapped onto a sphere by the graphics chip.
const Z = 3
const SIDE = 2 ** Z
const KEYS = (layer) => Array.from({ length: SIDE * SIDE }, (_, i) => `${layer}/${Z}/${i % SIDE}/${Math.floor(i / SIDE)}`)
const RAD = Math.PI / 180

/** Where the globe is turned to and how big it is, taken from the flat map's camera. */
export function globeView({ x, y, s }) {
  const lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * y)))
  // Matches the flat map's scale, but always stays recognisably a globe.
  const radius = Math.max(470, Math.min(1500, s / (2 * Math.PI * Math.cos(lat))))
  return { lon: (x * 360 - 180) * RAD, lat, radius }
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
  return { canvas, gl, view: gl.getUniformLocation(program, 'view'), world, drawn: new Set(), layer: '', images: new Map() }
}

/** Fetches the world's tiles; they are painted onto the globe as they arrive. */
export async function loadGlobe(layer, onProgress) {
  let done = 0
  const keys = KEYS(layer)
  let next = 0
  const images = (gpu ??= setup())?.images
  const worker = async () => {
    while (next < keys.length) {
      const key = keys[next++]
      // A second round of tries: a gap would show as a flat patch on the globe.
      const image = await load(key).catch(() => load(key)).catch(() => {
        throw new Error(MAP_FAILED)
      })
      images?.set(key, image)
      onProgress?.(++done / keys.length)
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker))
}

export function drawGlobe(ctx, view, layer) {
  gpu ??= setup()
  if (!gpu) return // no WebGL: routes are still drawn on the plain background
  const { gl, canvas, world, images, drawn } = gpu
  const paint = world.getContext('2d')
  if (gpu.layer !== layer) {
    gpu.layer = layer
    drawn.clear()
    paint.fillStyle = '#0c2340'
    paint.fillRect(0, 0, world.width, world.height)
    gpu.stale = true
  }
  KEYS(layer).forEach((key, i) => {
    const image = images.get(key)
    if (!image || drawn.has(key)) return
    paint.drawImage(image, (i % SIDE) * 256, Math.floor(i / SIDE) * 256)
    drawn.add(key)
    gpu.stale = true
  })
  if (gpu.stale) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, world)
    gpu.stale = false
  }
  gl.viewport(0, 0, canvas.width, canvas.height)
  gl.uniform3f(gpu.view, view.lon, view.lat, view.radius)
  gl.drawArrays(gl.TRIANGLES, 0, 3)
  ctx.drawImage(canvas, 0, 0, WIDTH, HEIGHT)
}
