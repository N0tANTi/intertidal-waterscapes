import { n, rng, ease } from './land.js'
import { populate } from './life.js'
import { pearl } from './pearl.js'
import { shrimp } from './shrimp.js'
import { foliage } from './autumn.js'
import { corals } from './corals.js'
import { fishSchool } from './reef-fish.js'

const { max, min, sin, hypot, abs, exp } = Math
const lerp = (a, b, k) => a + (b - a) * k
const bayReef = [
  [-1.95, 0.83, 0.315, 0],
  [-1.79, 0.5, 0.224, 0],
  [-1.536, 0.443, 0.142, 3],
  [-2.144, 0.36, 0.198, 1],
  [-2.4, 0.77, 0.244, 0],
  [-2.68, 1.25, 0.183, 4],
  [-1.35, 1.992, 0.137, 2],
  [-0.98, 2.157, 0.207, 1],
  [-0.229, -1.185, 0.27, 1],
  [0.125, -1.13, 0.183, 1],
  [0.427, -1.286, 0.139, 4],
  [1.229, -1.48, 0.292, 0],
  [1.711, -1.23, 0.268, 0],
  [1.49, -1.027, 0.156, 3],
  [2.53, -0.327, 0.32, 0],
  [2.92, -0.456, 0.249, 1],
  [2.86, -0.004, 0.26, 3],
  [1.728, 1.57, 0.358, 1],
  [1.33, 1.806, 0.289, 0],
  [0.954, 1.684, 0.212, 0],
  [1.29, 1.328, 0.204, 3],
  [2.071, 1.374, 0.173, 1],
  [-2.77, -0.555, 0.33, 1],
  [-2.62, -0.988, 0.207, 2]
]
// Elliptical caps model polished river stones, including a shelf for the shrimp.
const boulders = [
  [-2.16, 1.312, 0.454, 0.452, 0.458],
  [-1.725, 0.915, 0.482, 0.54, 0.391],
  [-1.51, 0.251, 0.406, 0.394, 0.214],
  [-1.08, -0.172, 0.306, 0.22, 0.087],
  [-1.98, 1.755, 0.407, 0.334, 0.392],
  [-2.532, 0.49, 0.537, 0.69, 0.474],
  [-2.27, -0.823, 0.676, 0.706, 0.877],
  [-1.472, -1.89, 0.789, 0.63, 0.915],
  [1.33, -1.991, 0.71, 0.6, 1.026],
  [2.27, -1.54, 0.55, 0.393, 0.69],
  [2.791, 0.606, 0.714, 0.804, 0.395],
  [3.141, -0.51, 0.59, 0.32, 0.474],
  [0.78, 1.968, 0.867, 0.552, 0.484],
  [1.542, 1.742, 0.54, 0.514, 0.237],
  [-0.032, 2.337, 0.456, 0.56, 0.44],
  [-0.365, 0.168, 0.314, 0.279, 0.146],
  [0.344, 0.27, 0.22, 0.179, -0.086]
]
function profile(river) {
  return (x, z) => {
    const m = n(1.46 * x, 1.46 * z),
      l = n(4.27 * x, 4.27 * z),
      q = n(11 * x, 11 * z)
    const a = x + 0.087 * m + 0.048 * l,
      b = z + 0.058 * n(1.67 * x, 31 + 1.67 * z) + 0.035 * l
    const ell = (cx, cz, rx, rz) => 1 - hypot((a - cx) / rx, (b - cz) / rz)
    const bank = max(
      -ell(0.06, -0.15, 4.82, 3.18),
      0.413 * ell(-2.15, 3.23, 1.66, 1.01),
      river ? 0.364 * ell(1.49, -3.076, 1.35, 1.045) : 0.481 * ell(0.984, -3.54, 1.96, 1.64),
      0.492 * ell(-3.088, -2.38, 1.287, 1.18)
    )
    const rock =
      0.107 * m + 0.07 * l + 0.036 * q + 0.016 * n(x * 32, z * 32) - 0.068 * exp(-18 * abs(l + 0.16 * q))
    const near = ease(0.51, 2.25, b) * ease(0.91, -1.677, a)
    const crest = lerp(1.933, 1.12, near)
    const cliff = lerp(0.701, crest, ease(-0.057, 0.264, bank)) + rock
    let h, sand
    if (!river) {
      // A horseshoe of pale sand opens into blue water in the background.
      const circle = hypot((a - 0.382) / 2.18, (b + 0.536) / 1.67)
      const crescent = 0.338 - abs(circle - 1)
      const cove = max(crescent, 0.714 * ell(-0.988, 1.316, 1.277, 0.754))
      const coral = max(
        ell(-2.057, 0.601, 0.613, 0.748),
        ell(0.798, -1.61, 1.243, 0.643),
        ell(1.426, 1.72, 0.812, 0.53),
        ell(2.762, -0.394, 0.624, 0.416)
      )
      const ridge = ease(-0.056, 0.39, coral)
      h = -0.39 + rock
      h = lerp(
        h,
        -0.16 + 0.041 * m + 0.018 * l + 0.021 * sin(circle * 41 + l) + 0.17 * ease(1.09, 1.452, circle),
        ease(-0.21, 0.06, cove)
      )
      h = lerp(h, 0.026 + 0.209 * max(0, coral) + rock, ridge)
      sand = ease(-0.046, 0.065, cove) * (1 - ridge)
    } else {
      const path = 1 - abs(a - 0.56 - 0.541 * sin(b * 1.816 + 0.51)) / 2.171
      h =
        -0.344 + 0.114 * sin(a * 2.46 - b) + 0.045 * m + 0.018 * l + 0.013 * sin(21 * b + 1.7 * sin(a * 4.9))
      sand = ease(-0.113, 0.347, path) * (0.61 + 0.192 * m)
      for (const [u, v, rx, rz, peak] of boulders) {
        const d = ell(u, v, rx, rz)
        if (d < 0) continue
        const top = -0.508 + (peak + 0.508) * Math.sqrt(1 - (1 - d) ** 2) + 0.484 * rock
        sand *= 1 - ease(-0.012, 0.048, top - h)
        h = max(h, top)
      }
    }
    h = max(h, lerp(-0.647, 0.552, ease(-0.421, 0, bank)) + rock)
    h = lerp(h, cliff, ease(-0.059, 0.017, bank))
    sand *= ease(-0.067, -0.282, bank)
    const stage = ease(
      1.226,
      0.778,
      hypot((x + (river ? 1.135 : 0.934)) / (river ? 0.931 : 0.658), (z - 1.194) / 0.485)
    )
    h = lerp(h, (river ? 0.076 : -0.139) + 0.005 * l, stage)
    sand = lerp(sand, river ? 0.086 : 1, stage)
    const shade = 1 - (river ? 0.32 : 0.69) * exp(-((x + 0.939) ** 2 + (z - 1.222) ** 2) * 12)
    return [h, sand, shade, bank]
  }
}
function compose(river) {
  return (world, mat, land, hits) => {
    const height = land.height,
      random = rng(river ? 831 : 165)
    const shells = [],
      flowers = []
    if (!river)
      for (const [x, z, size, type] of bayReef) {
        const times = []
        for (const h of hits.slice(0, 5)) {
          const d = hypot(h.x - x, h.y - z)
          if (d < 0.95) times.push(h.z + d * 0.21, h.z + d * 0.21 + 0.882)
        }
        flowers.push({ pos: [x, height(x, z) + size * 0.37, z], size, type, times })
      }
    for (let i = 0; i < (river ? 392 : 151); i++) {
      const x = random() * 7.33 - 3.595,
        z = random() * 5.243 - 2.45,
        h = height(x, z)
      if (h > 0.42 || hypot(x + 0.935, z - 1.22) < 0.627) continue
      const r = 0.019 + random() ** 2 * (river ? 0.17 : 0.096)
      const pebble = {
        pos: [x, h, z],
        rx: r,
        rz: r * (0.49 + 0.52 * random()),
        ry: r * 0.586,
        yaw: random() * 3.14,
        i: 73 + i,
        type: i % 6 ? 0 : 4
      }
      if (!river || hypot(x + 1.645, (z - 1.17) * 1.47) > 0.64) shells.push(pebble)
    }
    if (!river)
      for (const [x, z, r] of [
        [-0.125, 0.39, 0.134],
        [1.055, 1.185, 0.166],
        [-1.579, 1.657, 0.093],
        [0.346, 1.93, 0.138],
        [2.21, -0.374, 0.11]
      ]) {
        shells.push({
          pos: [x, height(x, z) + 0.28 * r, z],
          rx: r,
          ry: r * 0.76,
          rz: r * 0.93,
          yaw: random() * 6.28,
          type: 2,
          i: 4
        })
      }
    const animals = populate(world, mat, land, { flowers, shells, chips: 0 })
    const fish = fishSchool(world, mat, river, height, hits)
    const background = river ? foliage(world, mat, land) : corals(world, mat, land)
    const subject = river ? shrimp(world, mat) : pearl(world, mat)
    return (t, line, hit) => {
      animals(t, line, hit)
      fish(t)
      background(t)
      const dt = t - hit.z
      const duck =
        hit.w && hypot(hit.x + 0.934, hit.y - 1.192) < 1.48
          ? ease(0, river ? 0.185 : 0.273, dt) * (1 - ease(0.562, 1.514, dt))
          : 0
      subject(t, duck)
    }
  }
}
export const bay = { main: '贝光', sub: '珍珠湾 · 蝴蝶鱼', shore: profile(false), decorate: compose(false) }
export const stream = {
  main: '碧潭',
  sub: '溪石 · 锦鲤与溪虾',
  shore: profile(true),
  decorate: compose(true)
}
