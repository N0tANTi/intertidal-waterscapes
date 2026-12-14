import * as T from 'three'
import { ease } from './land.js'
import { patch } from './marine.js'
const { sin, cos, PI } = Math
const TAU = 2 * PI
const v = (x, y, z) => new T.Vector3(x, y, z)
const up = v(0, 1, 0)

// A continuous accreting shell with an open aperture. The mantle edge and
// inner lining are wound on the same logarithmic helix as the outer whorls.
function whorl(u, a, wall = 1) {
  const angle = (u - 1) * 24.9,
    r = Math.exp(0.128 * angle),
    b = a * TAU
  const ribs =
    1 +
    0.019 * cos(b * 28 + 0.275 * sin(u * 177)) +
    0.081 * Math.max(0, cos(b * 8)) ** 9 * Math.max(0, cos(u * 403)) ** 3 +
    0.006 * cos(591 * u + 2 * b)
  const lip = 1 + 0.033 * Math.exp(-((1 - u) ** 2) / 0.000021)
  const tube = 0.169 * r * ribs * lip * wall
  const radial = 0.141 * r + tube * cos(b)
  const axial = 0.326 * (1 - r) + tube * 0.988 * sin(b)
  const d = radial * cos(angle) - 0.141
  const depth = radial * sin(angle)
  const x = -0.782 * d - 0.623 * axial,
    y = -0.623 * d + 0.782 * axial
  return [x, 0.164 + y * 0.904 + depth * 0.427, -y * 0.427 + depth * 0.904]
}
function add(root, geo, mat) {
  const m = new T.Mesh(geo, mat)
  root.add(m)
  return m
}
export function spiral(root, material) {
  add(
    root,
    patch(298, 128, (u, v) => whorl(u, v)),
    material(0)
  )
  add(
    root,
    patch(40, 128, (u, v) => whorl(0.936 + u * 0.064, v, 0.905)),
    material(1)
  )
  add(
    root,
    patch(4, 128, (u, v) => whorl(1 + 0.00064 * sin(PI * u), v, 0.905 + 0.095 * u)),
    material(7)
  )
}
function segment(tip = false) {
  return patch(12, 15, (u, a) => {
    const r =
      (tip ? 1.05 - 0.974 * u : 0.71 + 0.244 * sin(PI * u) + 0.1 * cos(PI * u)) *
      Math.min(1, Math.sqrt(u * 14 + 0.01), Math.sqrt(14 * (1 - u) + 0.009))
    return [r * cos(a * TAU), u, r * sin(a * TAU)]
  })
}
function join(m, a, b, w, h = w) {
  const dir = b.clone().sub(a)
  m.position.copy(a)
  m.scale.set(w, dir.length(), h)
  m.quaternion.setFromUnitVectors(up, dir.normalize())
}
export function hermit(world, material) {
  const root = new T.Group(),
    shell = new T.Group(),
    face = new T.Group()
  world.add(root)
  root.add(shell, face)
  spiral(shell, material)
  const tube = segment(),
    tip = segment(true),
    sphere = new T.SphereGeometry(1, 26, 17)
  function ball(parent, k, x, y, z, a, b = a, c = a) {
    const m = add(parent, sphere, material(k))
    m.position.set(x, y, z)
    m.scale.set(a, b, c)
    return m
  }
  const limb = (parent, k = 3, point = false) => add(parent, point ? tip : tube, material(k))
  // The thorax and feeding appendages sit behind the two eyestalks.
  ball(face, 2, 0, -0.008, -0.065, 0.096, 0.076, 0.152)
  ball(face, 2, 0, 0.008, 0.004, 0.083, 0.064, 0.084)
  const actions = []
  for (const side of [-1, 1]) {
    ball(face, 2, 0.026 * side, -0.018, 0.068, 0.023, 0.029, 0.026)
    const stalk = limb(face),
      eye = ball(face, 5, 0, 0, 0, 0.024, 0.03, 0.024)
    const collar = ball(face, 7, 0, 0, 0, 0.017, 0.016, 0.017)
    // Two pairs of gently sweeping, tapered feelers.
    const feelers = [0, 1].map((short) => {
      const curve = patch(22, 6, (u, a) => {
        const w = 0.005 * (1 - 0.64 * u)
        return [
          side * (0.06 * u + 0.143 * u * u) * (short ? 0.32 : 1) + w * cos(TAU * a),
          0.115 * u - 0.039 * u * u + w * sin(TAU * a),
          (0.203 * u + 0.054 * u * u) * (short ? 0.55 : 1)
        ]
      })
      const m = add(face, curve, material(short ? 7 : 6))
      m.position.set(side * (short ? 0.011 : 0.063), 0.014, 0.058)
      return m
    })
    actions.push((t, out, look) => {
      const a = v(side * 0.035, 0.044, 0.035)
      const b = v(side * (0.052 + 0.018 * out) + look * 0.025, 0.049 + 0.116 * out, 0.053 + 0.068 * out)
      join(stalk, a, b, 0.017)
      eye.position.copy(b)
      collar.position.copy(b).lerp(a, 0.18)
      feelers.forEach((m, j) => {
        m.rotation.y = side * (0.14 + 0.24 * sin(4.74 * t + side + 2 * j)) + look * 0.17
        m.rotation.x = 0.04 + 0.182 * sin(t * 6 + side * 2.1 + j)
        m.scale.setScalar(0.32 + 0.68 * out)
      })
    })
    // Crab has two exposed pairs of walking legs. Feet alternate while the
    // shell advances; each foot remains planted during the opposite step.
    for (let j = 0; j < 2; j++) {
      const upper = limb(root),
        shin = limb(root),
        toe = limb(root, 4, true)
      const knuckle = ball(root, 2, 0, 0, 0, 0.023),
        joint = ball(root, 3, 0, 0, 0, 0.0165)
      actions.push((t, out, look, advance) => {
        const beat = ease(
          14.43 + 0.18 * ((j + (side > 0 ? 1 : 0)) % 2),
          15.13 + 0.18 * ((j + (side > 0 ? 1 : 0)) % 2),
          t
        )
        const base = face.position.clone().add(v(side * 0.046, -0.029, -0.044 - 0.069 * j))
        const knee = face.position
          .clone()
          .add(v(side * (0.071 + out * (0.094 + 0.023 * j)), 0.008 + 0.023 * out, -0.004 - 0.086 * j))
        const ankle = face.position
          .clone()
          .add(v(side * (0.08 + out * (0.143 + 0.026 * j)), -0.058, 0.032 - 0.139 * j))
        const foot = v(
          side * (0.068 + out * (0.185 + 0.011 * j)),
          0.04 * (1 - out) + 0.036 * sin(PI * beat) * out,
          0.008 + (0.286 - 0.159 * j + (beat * 0.09 - advance) / 1.19) * out
        )
        join(upper, base, knee, 0.024)
        knuckle.position.copy(knee)
        joint.position.copy(ankle)
        join(shin, knee, ankle, 0.026)
        join(toe, ankle, foot, 0.021)
      })
    }
    const elbow = limb(root),
      fore = limb(root)
    const palm = new T.Group()
    root.add(palm)
    const size = side < 0 ? 1.08 : 0.86
    palm.scale.setScalar(size)
    ball(palm, 2, 0, 0, 0, 0.056, 0.059, 0.078)
    const finger = limb(palm, 4, true),
      thumb = limb(palm, 4, true)
    // A fixed and a hinged finger define the negative space in the claw.
    join(finger, v(side * 0.028, -0.009, 0.032), v(-side * 0.006, -0.006, 0.129), 0.026, 0.029)
    actions.push((t, out, look) => {
      const curl = ease(14.15, 14.69, t) * (1 - ease(15.29, 15.81, t)) * (side < 0 ? 0.3 : 1)
      const base = face.position.clone().add(v(side * 0.049, -0.038, -0.021))
      const joint = face.position.clone().add(v(side * (0.071 + 0.059 * out), -0.066, 0.022 + 0.033 * out))
      const target = face.position
        .clone()
        .add(
          v(
            side * (0.05 + 0.048 * out),
            -0.002 - 0.066 * out + curl * 0.077,
            0.075 + out * (0.072 + 0.016 * sin(3 * t + side))
          )
        )
      join(elbow, base, joint, 0.034)
      join(fore, joint, target, 0.032)
      palm.position.copy(target)
      palm.rotation.set(0.18 - 0.75 * curl, -side * 0.36, side * 0.37)
      const pinch = 0.013 + 0.019 * ease(0.09, 0.78, out) + curl * 0.026 + 0.008 * sin(5.1 * t + side)
      join(thumb, v(-side * 0.021, 0.018, 0.035), v(-side * (0.004 + pinch), 0.007, 0.123), 0.025, 0.026)
    })
  }
  return (t, hit) => {
    let out = 0.28 * (1 - ease(6.4, 6.78, t)) + 0.22 * ease(12.76, 13.33, t) + 0.78 * ease(13.4, 14.38, t)
    out *= 1 - 0.7 * ease(19.8, 21, t)
    if (hit.w && Math.hypot(hit.x + 0.91, hit.y - 1.18) < 1.29) {
      const dt = t - hit.z
      out *= 1 - ease(0, 0.27, dt) * (1 - ease(0.55, 1.59, dt))
    }
    const look = (0.74 * sin(t * 3.51 + 0.47) + 0.26 * sin(t * 6.4)) * out
    const advance = 0.09 * ease(14.53, 15.25, t) * (1 - ease(19.93, 21, t))
    const yaw = 1.37 + 0.028 * look
    root.scale.setScalar(1.19)
    root.position.set(-1.126 + sin(yaw) * advance, 0.045, 1.219 + cos(yaw) * advance)
    root.rotation.y = yaw
    shell.scale.set(1.05, 1.02, 1.14)
    shell.rotation.x = 0.562 - 0.012 * out
    shell.position.z = -0.046 - 0.025 * out
    shell.position.y = 0.011 + 0.022 * out + 0.009 * sin(16 * t) * sin((advance / 0.09) * PI)
    face.position.set(-0.047 * out, 0.114 + 0.056 * out, -0.104 + 0.31 * out)
    face.rotation.y = 0.15 * look - 0.155 * out
    for (const step of actions) step(t, out, look, advance)
  }
}
