import { ease } from './land.js'

export const extendedBay = __MODE__ === 'pearl' && __SECONDS__ === 30

// Preserve the opening and reveal. Follow the nacre in a shallow arc,
// then pick up the original low-angle marks with a longer sunset.
export function bayTrack(original) {
  const mark = (frame, source) => [frame, ...original.find(([f]) => f === source).slice(1)]
  return [
    ...original.filter(([f]) => f <= 450),
    [470, -1.147, 1.024, 2.907, 0.586, 0.78],
    [510, -1.058, 1.076, 2.408, 0.44, 0.81],
    [550, -0.975, 1.133, 1.945, 0.249, 0.831],
    [585, -0.945, 1.157, 1.802, 0.095, 0.82],
    [606, -0.939, 1.12, 1.99, 0.005, 0.795],
    [625, -0.869, 0.86, 2.896, -0.143, 0.768],
    mark(642, 490),
    mark(652, 495),
    mark(661, 500),
    mark(670, 505),
    mark(682, 510),
    mark(729, 540),
    mark(797, 570),
    mark(817, 585),
    mark(833, 595),
    mark(842, 600),
    mark(851, 605),
    mark(860, 610),
    mark(870, 615),
    mark(882, 620),
    mark(899, 629)
  ]
}

export function bayLighting(t, uniforms) {
  uniforms.day.value = ease(22.65, 23.61, t) * (1 - ease(24.8, 25.74, t))
  uniforms.dusk.value = ease(24.7, 25.93, t)
}
