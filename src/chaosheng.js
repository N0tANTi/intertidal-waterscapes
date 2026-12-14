import * as T from 'three'
import { n, ease, rng } from './land.js'
import { populate } from './life.js'
import { hermit } from './hermit.js'
import { materials, patch } from './marine.js'
import { wrack } from './wrack.js'
import { swimmers } from './silversides.js'

const { sin, cos, abs, PI, hypot, exp, max } = Math
const mix = (a, b, w) => a + (b - a) * w
export function title(ctx, main = '潮生', sub = '岩岸潮池 · 寄居蟹') {
  ctx.fillStyle = '#fcf5e6'
  ctx.font = 'bold 26px "STKaiti", "KaiTi", "SimSun", serif'
  ctx.letterSpacing = '5px'
  ctx.fillText(main, 26, 39)
  ctx.font = '14px "Microsoft YaHei", sans-serif'
  ctx.letterSpacing = '2.55px'
  ctx.fillText(sub, 27, 63)
  ctx.fillStyle = '#b44f37'
  ctx.fillRect(88, 21, 16, 17)
  ctx.shadowBlur = 0
  ctx.strokeStyle = '#ffeac7'
  ctx.lineWidth = 0.99
  for (let i = 0; i < 3; i++) {
    ctx.beginPath()
    ctx.moveTo(90, 26 + i * 3)
    ctx.bezierCurveTo(95, 22 + i * 3, 97, 30 + i * 3, 102, 25 + i * 3)
    ctx.stroke()
  }
}
// Distinct clumps along the two banks leave the centre of the channel open.
const colonies = [
  [-1.886, 0.938, 0.346, 0, 2.37, 4.3],
  [-1.81, 0.49, 0.201, 0, 2.43, 4.55],
  [-1.55, 0.31, 0.156, 2],
  [-1.94, 1.41, 0.144, 4],
  [-2.26, 0.75, 0.216, 3],
  [-0.88, -0.38, 0.321, 1, 7.34, 8.89],
  [-0.525, -0.48, 0.215, 1, 7.31, 9.16],
  [-0.39, -0.81, 0.173, 3],
  [-2.46, -0.59, 0.235, 0],
  [-2.73, -0.83, 0.165, 0],
  [-2.82, -0.44, 0.126, 2],
  [1.4, 1.33, 0.384, 0, 3.56, 4.93, 8.12, 9.94],
  [1.84, 1.14, 0.237, 0, 3.49, 5.2, 8.16, 9.79],
  [1.43, 1.73, 0.223, 4],
  [2.31, 0.59, 0.32, 1, 3.57, 5.13],
  [2.68, 0.36, 0.192, 2, 3.72, 5.34],
  [2.74, 0.65, 0.238, 3],
  [2.53, -1.46, 0.26, 0],
  [2.088, -1.56, 0.181, 0],
  [0.43, -1.08, 0.177, 3],
  [0.22, 1.949, 0.21, 2, 8.13, 9.65],
  [0.56, 1.825, 0.285, 1, 8.19, 9.54],
  [-0.65, 2.13, 0.261, 0],
  [-0.354, 2.26, 0.218, 3]
]
const stars = [
  [0.58, 0.48, 0.443, -0.39, 10],
  [1.83, -0.38, 0.305, 0.28, 11],
  [-0.899, 0.258, 0.221, 1.39, 11],
  [-2.61, 1.34, 0.199, -0.42, 10]
]
const fans = [
  [-1.606, 1.649, 0.16, 0.44, 13],
  [-0.359, 0.059, 0.176, 1.8, 12],
  [1.315, -0.832, 0.224, -0.3, 13],
  [0.997, -0.818, 0.134, 0.37, 12],
  [1.11, 1.002, 0.182, 2.16, 12],
  [2.57, -0.55, 0.15, 0.16, 13],
  [-2.29, -0.151, 0.132, 1.6, 12]
]
export const channel = (x) => 0.497 - 0.464 * x + 0.151 * sin(x * 1.87 + 0.65)
const features = [...colonies, ...stars, ...fans, [-1.1, 1.134, 0.331]]
export function shore(x, z) {
  const m = n(x * 1.63, z * 1.63),
    l = n(x * 4.3, z * 4.3),
    q = n(x * 13, z * 13)
  const a = x + 0.12 * m + 0.044 * l + 0.02 * q,
    b = z + 0.069 * n(x * 2, 99 + z * 2) + 0.035 * l + 0.018 * q
  const e = (x, z, rx, rz) => 1 - hypot((a - x) / rx, (b - z) / rz)
  const bank = max(
    -e(0.18, -0.17, 4.85, 3.19),
    0.43 * e(-1.68, -2.76, 1.82, 1.55),
    0.44 * e(2.84, -3.16, 1.23, 1.17),
    0.48 * e(-1.91, 3.4, 1.69, 1.13)
  )
  const rock =
    0.106 * m + 0.074 * l + 0.037 * q + 0.015 * n(x * 31, z * 31) - 0.069 * ease(0.13, 0.0, abs(l + 0.2 * q))
  const near = ease(0.56, 2.3, b) * ease(0.81, -1.31, a)
  const cliff = mix(0.69, mix(1.84, 1.084, near), ease(-0.052, 0.245, bank)) + rock
  const u = b - channel(a)
  const width = 0.793 + 0.212 * cos(a * 2.17)
  const path = max(width - abs(u), 0.63 * e(-1.03, 0.8, 0.608, 0.95), 0.85 * e(2.64, -0.7, 1.51, 1.036))
  let sand = ease(-0.014, 0.025, path)
  const humps = max(
    e(-1.76, 0.69, 0.477, 0.6),
    e(-0.756, -0.377, 0.591, 0.391),
    e(1.56, 1.38, 0.711, 0.493),
    e(2.48, 0.55, 0.66, 0.49),
    e(0.51, 2.04, 0.77, 0.363)
  )
  const reef = ease(0.0, 0.24, humps)
  sand *= 1 - reef
  const ripple = sin((a - 0.29 * b) * 15 + 1.6 * sin(b * 6) + 0.37 * l)
  const floor =
    -0.104 + 0.158 * ease(0.72, 3.39, a) + 0.105 * abs(u) + 0.032 * m + 0.017 * l + 0.006 * q + 0.022 * ripple
  let y = mix(-0.367 + rock, floor, ease(-0.31, 0.018, path))
  y = mix(y, 0.166 + 0.103 * humps + rock * 0.75, reef)
  y = max(y, mix(-0.66, 0.61, ease(-0.42, 0.0, bank)) + rock)
  y = mix(y, cliff, ease(-0.058, 0.017, bank))
  const stage = ease(1.32, 0.898, hypot((x + 0.962) / 0.646, (z - 1.207) / 0.608))
  y = mix(y, 0.043 + 0.003 * l, stage)
  sand = mix(sand, 1, stage) * ease(-0.016, -0.092, bank)
  let shade = 1
  for (const [cx, cz, r] of features) {
    const d2 = (cx - x) ** 2 + (cz - z) ** 2
    if (d2 < r * r * 3) shade *= 1 - 0.64 * exp(-d2 / (r * r * 0.397))
  }
  return [y, sand, shade, bank]
}
function seastar(world, paint, height, [x, z, size, yaw, kind]) {
  // Five softly tapering arms conform to the sand, with raised mid-ribs.
  const top = patch(320, 22, (s, t) => {
    const a = s * 2 * PI,
      w = abs(s * 5 - Math.round(s * 5))
    const long = 1.016 + 0.077 * sin(a * 4) + 0.056 * cos(a * 2)
    const edge = long / (1 + 6.4 * (Math.sqrt(w * w + 0.0018) - 0.041))
    const r = edge * t,
      angle = a + yaw + 0.21 * r * r * cos(a * 2)
    const u = x + size * cos(angle) * r,
      v = z + size * sin(angle) * r
    const crest = (0.148 - 0.041 * r) * Math.sqrt(max(0, 1 - t * t))
    return [u, height(u, v) + size * (crest + 0.007), v]
  })
  world.add(new T.Mesh(top, paint(kind)))
}
function scallop(world, paint, height, [x, z, size, yaw, kind]) {
  const shell = patch(120, 28, (u, v) => {
    const a = (u - 0.5) * 2.74,
      swell = Math.max(0.001, cos(a))
    const l = (0.63 + 0.69 * swell + 0.045 * cos(u * 40 * PI)) * v
    const across = sin(a) * l,
      along = cos(a) * l - 0.464
    const xx = x + size * (cos(yaw) * across + sin(yaw) * along)
    const zz = z + size * (-sin(yaw) * across + cos(yaw) * along)
    const bulge = 0.31 * sin(v * PI) * swell ** 0.66 + (0.067 + 0.027 * cos(u * 40 * PI)) * v
    return [xx, height(xx, zz) + size * (0.016 + bulge), zz]
  })
  world.add(new T.Mesh(shell, paint(kind)))
}
export function decorate(world, mat, land, hits) {
  const paint = materials(mat),
    random = rng(219),
    height = (x, z) => shore(x, z)[0]
  const flowers = colonies.map(([x, z, size, type, ...times]) => ({
    pos: [x, height(x, z) + size * (type > 2 ? 0.23 : 0.38), z],
    type,
    size,
    times
  }))
  const shells = []
  for (let i = 0; i < 350; i++) {
    const x = random() * 7.76 - 3.8,
      z = random() * 5 - 2.4
    const [y, sand] = shore(x, z)
    if (y > 0.71 || (sand > 0.3 && random() < 0.74)) continue
    if (features.some(([u, v, s]) => hypot(x - u, z - v) < s + 0.062) || hypot(x + 0.81, z - 1.13) < 0.46)
      continue
    const r = 0.025 + 0.12 * random() ** 2
    shells.push({
      pos: [x, y, z],
      rx: r,
      rz: r * 0.702,
      ry: r * 0.514,
      yaw: random() * PI,
      i: i + 67,
      type: random() > 0.83 ? 4 : 0
    })
  }
  for (let i = shells.length - 1; i >= 0; i--) {
    const {
      pos: [x, , z]
    } = shells[i]
    if (hypot(x + 0.99, z - 0.51) < 0.36) shells.splice(i, 1)
  }
  for (const f of stars) seastar(world, paint, height, f)
  for (const f of fans) scallop(world, paint, height, f)
  wrack(world, mat, land, channel)
  const crab = hermit(world, paint)
  const flora = populate(world, mat, land, { flowers, shells, chips: 0 })
  const school = swimmers(world, mat, flowers, channel, height)
  return (t, line, hit) => {
    flora(t, line, hit)
    school(t, hits)
    crab(t, hit)
  }
}
