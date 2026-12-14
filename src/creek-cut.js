import { ease } from './land.js'
import { dragonflyTaps } from './dragonfly.js'

export const extendedCreek = __MODE__ === 'creek' && __SECONDS__ === 30

// Choreographed falling red maple leaves:
// [landX, landZ, landTime, scale, seed, ripplePower, spinDir, fallDuration]
export const leafDrops = [
  [-0.38, 0.52, 3.85, 0.245, 0, 0.88, 1, 3.1],
  [0.92, 0.22, 7.55, 0.225, 1, 0.84, -1, 3.3],
  [-0.58, 0.88, 11.45, 0.205, 2, 0.78, 1, 3.2],
  [-0.96, 1.04, 16.25, 0.215, 0, 0.85, -1, 3.4],
  [-0.45, -0.25, 22.35, 0.26, 1, 0.94, 1, 3.4],
  [0.26, 0.34, 27.55, 0.24, 0, 0.94, -1, 3.2]
]

// Preserve the graceful opening rhythm, then diversify the second half:
// - 0..12s (0..360): familiar opening pan with falling maple leaves touching down
// - 12..19.5s (360..585): extended intimate shrimp macro, dipping lower and arcing closer
// - 19.5..25.5s (585..765): opposite-bank (front-right) low-angle golden hour sweep
// - 25.5..30s (765..899): serene high-angle near-zenith overhead twilight finale
export function creekTrack(original) {
  return [
    ...original.filter(([f]) => f <= 350),
    [365, 0.28, 0.45, 5.48, 0.23, 0.835],
    [385, -0.45, 0.72, 4.35, 0.46, 0.785],
    [405, -1.06, 0.99, 3.34, 0.68, 0.735],
    [435, -1.16, 1.02, 3.04, 0.67, 0.72],
    [450, -1.16, 1.02, 2.98, 0.64, 0.715],
    [480, -1.07, 1.07, 2.62, 0.49, 0.645],
    [515, -0.97, 1.12, 2.34, 0.28, 0.585],
    [555, -0.92, 1.14, 2.26, 0.08, 0.565],
    [585, -0.88, 1.05, 2.68, 0.05, 0.575],
    [612, -0.82, 0.62, 3.55, 0.32, 0.51],
    [638, -0.96, 0.08, 4.35, 0.58, 0.42],
    [662, -1.12, -0.42, 4.88, 0.76, 0.35],
    [690, -1.18, -0.58, 5.02, 0.82, 0.325],
    [725, -1.06, -0.48, 5.15, 0.74, 0.34],
    [758, -0.82, -0.28, 5.58, 0.62, 0.41],
    [788, -0.52, -0.08, 6.22, 0.48, 0.56],
    [818, -0.24, 0.06, 6.68, 0.35, 0.76],
    [846, -0.02, 0.14, 6.88, 0.26, 0.95],
    [874, 0.1, 0.19, 6.92, 0.19, 1.09],
    [899, 0.16, 0.22, 6.94, 0.14, 1.16]
  ]
}

// Feed active leaf-landing & dragonfly-tap ripples into hits[0..4] (keeping hits[5] for user clicks).
export function syncLeafHits(t, hits) {
  const scheduled = [
    [1.65, 0.58, 1.95, 0.72],
    ...dragonflyTaps,
    ...leafDrops.map(([x, z, landTime, , , power]) => [x, z, landTime, power])
  ]
  const active = scheduled.filter(([, , landTime]) => t >= landTime - 0.2 && t <= landTime + 1.85)
  for (let i = 0; i < 5; i++) {
    const ev = active[i]
    if (ev) hits[i].set(ev[0], ev[1], ev[2], ev[3])
    else hits[i].set(0, 0, -20, 0)
  }
}

// Progressive 30s mountain-stream lighting evolution:
// 0..12s crisp jade morning -> 12..20s warm sunlit clearing ->
// 20..26s autumn amber-gold sunset -> 26..30s serene jade-indigo twilight afterglow.
export function creekLighting(t, uniforms) {
  const clearing = ease(11.5, 16.5, t) * (1 - ease(21.2, 23.8, t))
  const afternoon = ease(19.6, 21.6, t) * (1 - ease(23.2, 24.8, t))
  uniforms.day.value = Math.min(1, 0.32 * clearing + 0.88 * afternoon)
  uniforms.dusk.value = ease(22.4, 24.9, t)
  uniforms.twilight.value = ease(25.2, 29.2, t)
}
