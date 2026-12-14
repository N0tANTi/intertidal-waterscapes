import * as T from 'three'
import { marks, focal, elevation } from './staging.js'
export function rng(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
const r = rng(723),
  map = Float32Array.from({ length: 65536 }, () => 2 * r() - 1)
const lerp = (a, b, t) => a + (b - a) * t
export function ease(a, b, x) {
  x = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return x * x * (3 - 2 * x)
}
export function n(x, z) {
  const i = Math.floor(x),
    j = Math.floor(z),
    p = (i + 257 * j) & 65535,
    u = ease(0, 1, x - i),
    v = ease(0, 1, z - j)
  return lerp(
    lerp(map[p], map[(p + 1) & 65535], u),
    lerp(map[(p + 257) & 65535], map[(p + 258) & 65535], u),
    v
  )
}
export const mark = (k) => marks[k.charCodeAt(0) - 65]
export function project(u, v, h) {
  const s = Math.sin(elevation),
    c = Math.cos(elevation),
    d = (focal * s - h) / (focal * s + (v - 225) * 0.01 * c)
  return [(u - 360) * 0.01 * d, h, focal * c * (1 - d) + (v - 225) * 0.01 * d * s]
}
export const flowers = [
  ['B', 0.39, 0, 2.32, 8.15],
  ['C', 0.32, 1, 2.52, 9.76],
  ['D', 0.399, 0, 7.48, 9.31],
  ['E', 0.192, 2, 7.34, 8.9],
  ['F', 0.302, 1, 3.45, 4.97, 7.14, 8.05],
  ['G', 0.358, 0, 3.51, 5.37],
  ['H', 0.322, 1, 3.5, 6.29],
  ['L', 0.279, 1, 2.24, 3.92],
  ['M', 0.36, 0, 2.19, 6.08],
  ['N', 0.32, 0, 3.4, 4.42, 7.88, 8.23],
  ['Q', 0.167, 2],
  ['S', 0.302, 0],
  ['W', 0.294, 1, 3.26, 3.96, 4.1, 5, 8.25, 11.14],
  [[80, 316, -0.09], 0.16, 2, 2.24, 4.75],
  [[107, 365, 0.13], 0.144, 2, 2.34, 4.68],
  [[652, 307, 0.23], 0.168, 2, 3.82, 6.18, 8.85, 9.42],
  ['U', 0.2, 3],
  [[84, 277, -0.21], 0.212, 3],
  [[163, 182, -0.22], 0.218, 4],
  [[277, 131, 0.35], 0.184, 3],
  [[651, 194, 0.38], 0.213, 3],
  [[544, 117, 0.43], 0.205, 4],
  [[476, 397, 0.25], 0.19, 4]
].map(([id, size, type, ...times]) => ({
  pos: typeof id === 'string' ? mark(id) : project(...id),
  size,
  type,
  times,
  id
}))

// Horizontal radii, vertical radius, yaw, shell/stone finish.
export const shells = [
  ['A', 0.268, 0.173, 0.112, 0.34, 1],
  ['K', 0.243, 0.207, 0.095, 1.09, 1],
  [[557, 332, 0.103], 0.211, 0.151, 0.085, -0.43, 1],
  ['J', 0.195, 0.174, 0.107, 2.39, 2],
  ['I', 0.135, 0.115, 0.076, -0.96, 2],
  ['O', 0.103, 0.198, 0.079, 0.75, 4],
  ['P', 0.083, 0.163, 0.086, -0.28, 0],
  ['V', 0.12, 0.135, 0.069, 0.43, 0],
  ['R', 0.141, 0.199, 0.087, -1.16, 4],
  ['T', 0.035, 0.068, 0.037, 0.63, 0],
  [[522, 298, 0.01], 0.114, 0.152, 0.07, 1.02, 0],
  [[558, 285, 0.07], 0.095, 0.167, 0.081, 0.34, 0],
  [[362, 280, -0.18], 0.182, 0.14, 0.09, 0.46, 4],
  [[398, 334, -0.132], 0.098, 0.097, 0.061, 0, 0],
  [[334, 232, -0.179], 0.1, 0.111, 0.066, 0, 0],
  [[500, 258, 0.02], 0.093, 0.082, 0.05, 0, 0],
  [[163, 295, -0.28], 0.083, 0.096, 0.068, 0, 5],
  ...[
    [49, 112, 0.4, 16, 21],
    [91, 218, -0.04, 10, 13],
    [621, 116, 0.48, 18, 13],
    [620, 82, 0.62, 9, 14],
    [664, 100, 0.6, 9, 16],
    [553, 62, 0.66, 15, 9],
    [582, 79, 0.53, 9, 8],
    [534, 90, 0.52, 11, 10],
    [664, 59, 0.73, 12, 13],
    [650, 351, 0.32, 18, 10],
    [74, 350, 0.26, 12, 11],
    [228, 351, 0.088, 9, 5],
    [319, 417, 0.41, 14, 10],
    [548, 441, 0.56, 18, 10],
    [625, 404, 0.5, 14, 11],
    [703, 320, 0.6, 10, 15],
    [710, 145, 0.58, 12, 8],
    [706, 245, 0.48, 14, 11],
    [600, 430, 0.62, 15, 13],
    [456, 439, 0.38, 9, 8],
    [117, 403, 0.48, 14, 10],
    [699, 380, 0.59, 13, 14]
  ].map(([u, v, y, a, b], i) => [
    [u, v, y],
    a * 0.0096,
    b * 0.0105,
    Math.min(a, b) * 0.0075,
    (i % 5) * 0.34 - 0.61,
    0
  ])
].map(([id, rx, rz, ry, yaw, type], i) => ({
  pos: typeof id === 'string' ? mark(id) : project(...id),
  id,
  rx,
  rz,
  ry,
  yaw,
  type,
  i
}))
shells.push(
  { pos: [0.518, -0.15, 0.753], rx: 0.115, rz: 0.16, ry: 0.08, yaw: 0.4, type: 4, i: 44 },
  { pos: [1.131, -0.06, 1.502], rx: 0.091, rz: 0.114, ry: 0.073, yaw: 0.33, type: 0, i: 45 }
)
const pads = [
  ...flowers.map(({ pos, size, type }) => [...pos, size * (type > 2 ? 0.24 : 0.47), size * 0.63]),
  ...shells.map(({ pos, rx, rz, ry }) => [...pos, ry * 0.7, Math.max(rx, rz) * 0.92])
]
const sq = (x) => x * x
function ellipseRidge(a, b) {
  return ease(
    1.02,
    0.72,
    Math.max(Math.abs((a - 1.173) / 0.587), Math.abs((b + 0.54 + 0.116 * (a - 1.15)) / 0.142))
  )
}
function profile(x, z) {
  const m = n(x * 1.7, z * 1.7),
    l = n(x * 4.3, z * 4.3),
    q = n(x * 13, z * 13),
    micro = n(x * 31, z * 31)
  const a = x + 0.1 * m + 0.041 * l + 0.018 * q,
    b = z + 0.08 * n(x * 2, 9 + z * 2) + 0.038 * l + 0.012 * q
  const ellipse = (cx, cz, sx, sz) => 1 - Math.hypot((a - cx) / sx, (b - cz) / sz)
  const back = ellipse(-0.24, -2.37, 1.36, 1.425)
  const bank = Math.max(-ellipse(0.2, -0.07, 4.92, 3.15), back * 0.53, ellipse(-2.15, 3.35, 1.5, 1.06) * 0.43)
  const shoal = Math.max(
    ellipse(-1.82, 0.14, 1.02, 1.17),
    ellipse(0.62, 0.83, 2.11, 1.2),
    ellipse(2.7, -0.52, 1.75, 1.85),
    ellipse(0.51, 1.65, 0.39, 0.86),
    ellipse(1.18, -0.715, 0.59, 0.32),
    ellipse(-0.73, 1.52, 0.39, 0.21)
  )
  const crack = Math.abs(a + 1.17 + (b - 1.2) * 1.07)
  const fissure = Math.max(
    ease(0.14, 0.078, crack) * ease(0.47, 1.12, b) * ease(0.6, 1.12, Math.abs(a)),
    ease(0.085, 0.045, Math.abs(a - 1.8 - 0.17 * b)) * ease(0.56, -0.32, b),
    ease(0.088, 0.053, Math.abs(b + 0.73 + 0.21 * (a - 1.15))) * ease(0.39, 0.66, a) * ease(2, 1.6, a)
  )
  let sand = ease(-0.024, 0.025, shoal) * (1 - fissure)
  const grain = 0.048 * m + 0.028 * l + 0.009 * q
  const rock =
    0.105 * m + 0.065 * l + 0.032 * q + 0.014 * micro - 0.042 * Math.exp(-16 * Math.abs(l + 0.14 * q))
  let h =
    -0.14 +
    0.33 * ease(0.74, 2.59, a) +
    0.19 * ease(0.15, -1.43, b) -
    0.34 * ease(-0.45, -1.57, a) +
    0.2 * ease(0.95, 1.9, b) +
    grain
  h += 0.047 * Math.sin(13 * b - 5 * a + 2 * m) * sand - 0.084 * (1 - sand) + rock * (1 - sand)
  h -= 0.31 * ease(0.02, -0.32, shoal) * ease(1.82, 0.5, b)
  h = Math.max(h, lerp(-0.94, 0.57, ease(-0.48, 0, bank)) + rock)
  const apron = ease(0.63, 1.56, b) * ease(-0.19, -1.02, a)
  h = lerp(h, Math.max(h, 0.074 + 0.19 * (b - 1.37) + rock * 0.59), apron)
  h = Math.max(h, -0.49 + rock * 0.42)
  const near = ease(0.52, 2.25, b) * ease(1.1, -1.4, a)
  const crest = lerp(1.9 - 0.29 * ease(-0.1, 0.1, back), 1.314 + 0.022 * m, near)
  const cliff = lerp(0.68, crest, ease(-0.06, 0.24, bank)) + 0.03 * m + 0.03 * l + rock * (1 - near * 0.48)
  h = lerp(h, cliff, ease(-0.05, 0.013, bank))
  let w = 0,
    y = 0,
    shade = 1
  for (const [px, py, pz, dy, size] of pads) {
    const dx = x - px,
      dz = z - pz,
      d = sq(dx) + sq(dz)
    if (d > 1.3) continue
    const weight = 13 * Math.exp(-d / sq(size * 1.04 + 0.021))
    w += weight
    y += weight * (py - dy + grain * 0.51)
    shade *=
      1 -
      (px === 1.131 || px === 0.518 ? 0.14 : 0.83) *
        Math.exp(-(sq(dx - size * 0.53) + sq(dz - size * 0.36)) / sq(size * 1.24))
  }
  h = (h + y) / (1 + w)
  const upper =
    ease(0.59, 0.53, Math.abs(a - 1.19)) * ease(0.245, 0.202, Math.abs(b + 1.026 + 0.13 * (a - 1.2)))
  const lower = ellipseRidge(a, b)
  const terrace = Math.max(upper, lower)
  const cleft =
    ease(0.69, 0.61, Math.abs(a - 1.15)) * ease(0.193, 0.139, Math.abs(b + 0.701 + 0.16 * (a - 1)))
  h = lerp(h, Math.min(h, 0.011 + 0.29 * rock), cleft * 0.92)
  h = lerp(h, 0.163 + 0.136 * upper + 0.031 * l + 0.01 * q, terrace)
  sand = lerp(sand * (1 - cleft), 1, terrace)
  h += rock * 0.37 * (1 - sand)
  h -= 0.054 * Math.exp(-sq((h - 1.019) / 0.109))
  h += 0.028 * Math.sin(h * 29 + 1.18 * q) * ease(0.92, 1.37, h) * (1 - near)
  h += 0.044 * Math.exp(-15 * (sq(x + 0.51) + sq(z - 1.45)))
  h += 0.07 * Math.exp(-sq((x + 0.91) / 0.23) - sq((z - 0.67) / 0.24))
  const hero = ease(0.56, 0.25, Math.abs(x + 0.945)) * ease(0.3, 0.133, Math.abs(z - 1.405 + 0.517 * (x + 1)))
  h = lerp(h, 0.04 + 0.14 * (x + 1.12) + 0.026 * n(7 * x, 7 * z), hero)
  sand *= 1 - hero * 0.97
  sand *=
    1 - ease(0.063, 0.034, Math.abs(a + 0.5 - 0.63 * (b - 1.35))) * ease(1.29, 1.53, b) * ease(1.98, 1.81, b)
  const fractured = 1 - ease(0.012, 0.115, Math.abs(n(4.6 * x + 0.6 * m, 4.6 * z + 0.43 * l) + 0.17 * q))
  h += (0.031 * q - 0.064 * fractured + 0.012 * micro) * (1 - sand)
  sand *= ease(0.02, -0.08, bank)
  return [h, sand, shade, bank]
}
export function terrain(sample = profile) {
  const nx = 512,
    nz = 384,
    dx = 14 / nx,
    dz = 10 / nz
  const field = new Float32Array(nx * nz * 4)
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) field.set(sample((i + 0.5) * dx - 7, (j + 0.5) * dz - 5), 4 * (j * nx + i))
  const height = (x, z) =>
    field[
      4 *
        (Math.min(nz - 1, Math.max(0, Math.floor((z + 5) / dz))) * nx +
          Math.min(nx - 1, Math.max(0, Math.floor((x + 7) / dx))))
    ]
  // Ambient occlusion from the neighbouring relief.
  for (let j = 10; j < nz - 10; j++)
    for (let i = 10; i < nx - 10; i++) {
      const p = 4 * (j * nx + i)
      let occ = 0
      for (const d of [4, 4 * nx, 4 * nx + 4, 4 * nx - 4])
        for (const s of [2, 6, 10])
          occ += Math.max(0, (field[p + s * d] + field[p - s * d] - 2 * field[p]) / (s * dx))
      field[p + 2] *= Math.max(0.29, 1 - occ * 0.044)
    }
  const tex = new T.DataTexture(field, nx, nz, T.RGBAFormat, T.FloatType)
  tex.minFilter = tex.magFilter = T.LinearFilter
  tex.needsUpdate = true
  return { tex, height }
}
