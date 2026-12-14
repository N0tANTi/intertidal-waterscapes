import * as T from 'three'
import { ease } from './land.js'
import { patch, marineV } from './marine.js'

const { sin, cos, PI } = Math
const turn = PI * 2

const bodyFrag = `
uniform float part;
varying vec3 P,N,A; varying vec2 st;
void main(){
  vec3 V=normalize(cameraPosition-P), nn=normalize(N);
  if(dot(nn,V)<0.) nn=-nn;
  float diff=max(0.,dot(nn,sun()));
  float fres=pow(1.-abs(dot(nn,V)),2.4);
  float spec=pow(max(0.,dot(reflect(-V,nn),sun())),38.);
  vec3 col;
  if(part<0.5){
    // Iridescent metallic emerald-cyan thorax & segmented abdomen.
    float seg=smoothstep(.76,.96,abs(sin(st.x*TAU*4.)));
    vec3 jade=vec3(.04,.58,.48);
    vec3 cyan=vec3(.12,.86,.92);
    vec3 gold=vec3(.38,.88,.54);
    col=mix(jade,cyan,fres*.75+.25*diff);
    col=mix(col,gold,pow(max(0.,nn.y),2.)*.38);
    col*=1.-.52*seg;
    col*=.42+.62*diff+.25*day;
    col+=spec*vec3(.75,1.,.96)*.85+fres*vec3(.12,.58,.65)*.45;
    gl_FragColor=vec4(mix(col,ink(st),line),1.);
  }else if(part<1.5){
    // Glossy obsidian compound eyes.
    col=vec3(.03,.05,.06)+spec*vec3(.95,.98,1.)*1.2+fres*vec3(.15,.48,.46)*.5;
    gl_FragColor=vec4(mix(col,ink(st),line),1.);
  }else{
    // Translucent gossamer iridescent wings with fine vein shimmer.
    float vein=smoothstep(.65,.98,abs(sin(st.x*34.+sin(st.y*9.))))*.35+smoothstep(.7,.98,abs(sin(st.y*22.)))*.22;
    float edge=smoothstep(.75,1.,st.x)+smoothstep(.82,1.,abs(st.y*2.-1.));
    vec3 irid=mix(vec3(.74,.98,.96),vec3(1.,.90,.66),fres*.65+dusk*.48);
    col=irid*(.68+.44*diff)+spec*vec3(1.,.98,.92)*1.25+vein*.28;
    float alpha=clamp(.34+.30*fres+.24*vein+.22*edge+.34*spec,0.,.92)*(1.-line);
    gl_FragColor=vec4(col,alpha);
  }
}`

// Water-tap ripple events triggered by the damselfly: [x, z, time, power]
export const dragonflyTaps = [
  [0.36, 0.14, 6.2, 0.78],
  [-0.28, 0.22, 23.6, 0.84]
]

export function dragonfly(world, mat) {
  const root = new T.Group()
  world.add(root)
  const bodyMat = mat(marineV, bodyFrag, { part: { value: 0 } })
  const eyeMat = mat(marineV, bodyFrag, { part: { value: 1 } })
  const wingMat = mat(marineV, bodyFrag, { part: { value: 2 } })
  wingMat.transparent = true
  wingMat.depthWrite = false

  // Slender segmented abdomen along -X.
  const abd = new T.Mesh(
    patch(24, 14, (u, v) => {
      const r = 0.015 * (1.0 - 0.36 * u) * (1.0 + 0.16 * sin(u * PI * 8))
      return [-0.04 - 0.30 * u, r * cos(turn * v) - 0.012 * u * u, r * sin(turn * v)]
    }),
    bodyMat
  )
  root.add(abd)

  // Compact metallic thorax at origin.
  const thorax = new T.Mesh(
    patch(14, 14, (u, v) => {
      const r = 0.03 * sin(u * PI) ** 0.72
      return [0.065 * u - 0.038, 0.004 + r * 1.08 * cos(turn * v), r * 0.88 * sin(turn * v)]
    }),
    bodyMat
  )
  root.add(thorax)

  // Head + twin compound eyes.
  const orb = new T.SphereGeometry(1, 12, 10)
  const head = new T.Mesh(orb, bodyMat)
  head.position.set(0.042, 0.008, 0)
  head.scale.set(0.022, 0.02, 0.026)
  root.add(head)
  for (const s of [-1, 1]) {
    const eye = new T.Mesh(orb, eyeMat)
    eye.position.set(0.052, 0.013, 0.02 * s)
    eye.scale.set(0.016, 0.017, 0.014)
    root.add(eye)
  }

  // Four slender gossamer wings (fore + hind pairs).
  const wingGeo = patch(18, 10, (u, v) => {
    const width = 0.046 * sin(u * PI) ** 0.62 * (0.65 + 0.35 * u)
    const chord = (v - 0.38) * width
    return [chord - 0.012 * u, 0.004 * sin(u * PI), 0.255 * u]
  })
  const wings = []
  for (const s of [-1, 1]) {
    for (const pair of [0, 1]) {
      const piv = new T.Group()
      piv.position.set(pair === 0 ? 0.01 : -0.018, 0.024, 0.012 * s)
      const mesh = new T.Mesh(wingGeo, wingMat)
      mesh.scale.set(pair === 0 ? 1.0 : 0.92, 1, s * (pair === 0 ? 1.0 : 0.94))
      piv.add(mesh)
      root.add(piv)
      wings.push({ piv, s, pair })
    }
  }

  root.scale.setScalar(1.32)

  // Piecewise smooth flight path (always y >= 0.865, safely above water surface 0.835).
  function samplePos(t) {
    // Pass 1 (4.5s -> 12.1s): glide in -> tap water at t=6.2s (0.36, 0.14) -> perch on floating maple leaf (1.06, -0.89) -> lift away.
    if (t >= 4.4 && t <= 12.3) {
      if (t < 6.2) {
        const p = ease(4.4, 6.2, t)
        const x = 2.65 * (1 - p) + 0.36 * p + 0.28 * sin(p * PI)
        const z = -1.15 * (1 - p) + 0.14 * p + 0.22 * sin(p * PI * 1.4)
        const y = 1.92 * (1 - p) ** 1.5 + 0.885 * (1 - (1 - p) ** 1.5) + 0.14 * sin(p * PI)
        return [x, y, z, 0]
      }
      if (t < 8.4) {
        const p = ease(6.2, 8.4, t)
        // Float target matches floating leaf #3 ([1.062, -0.891] in autumn.js) gently bobbing.
        const lx = 1.062 + 0.08 * sin(t * 0.639 + 1.2)
        const lz = -0.891 + 0.06 * cos(t * 0.639 + 1.2)
        const x = 0.36 * (1 - p) + lx * p - 0.32 * sin(p * PI)
        const z = 0.14 * (1 - p) + lz * p + 0.24 * sin(p * PI)
        const y = 0.885 + 0.38 * sin(p * PI) + 0.02 * (1 - p)
        return [x, y, z, p > 0.92 ? (p - 0.92) / 0.08 : 0]
      }
      if (t < 10.65) {
        // Perched gracefully on the crimson maple leaf!
        const lx = 1.062 + 0.08 * sin(t * 0.639 + 1.2)
        const lz = -0.891 + 0.06 * cos(t * 0.639 + 1.2)
        return [lx, 0.875 + 0.004 * sin(t * 1.85), lz, 1]
      }
      const p = ease(10.65, 12.25, t)
      const lx = 1.062 + 0.08 * sin(10.65 * 0.639 + 1.2)
      const lz = -0.891 + 0.06 * cos(10.65 * 0.639 + 1.2)
      const x = lx + 1.85 * p + 0.18 * sin(p * PI * 2)
      const z = lz - 1.45 * p
      const y = 0.875 + 1.55 * p ** 1.35 + 0.12 * sin(p * PI)
      return [x, y, z, 1 - ease(10.65, 10.9, t)]
    }

    // Pass 2 (20.9s -> 25.8s): golden-hour opposite-bank low skim -> tap water at t=23.6s (-0.28, 0.22) -> soar into dusk.
    if (t >= 20.9 && t <= 25.9) {
      if (t < 23.6) {
        const p = ease(20.9, 23.6, t)
        const x = 1.55 * (1 - p) + -0.28 * p + 0.26 * sin(p * PI * 1.6)
        const z = -1.65 * (1 - p) + 0.22 * p - 0.24 * sin(p * PI)
        const y = 1.72 * (1 - p) ** 1.4 + 0.88 * (1 - (1 - p) ** 1.4) + 0.18 * sin(p * PI)
        return [x, y, z, 0]
      }
      const p = ease(23.6, 25.85, t)
      const x = -0.28 - 2.35 * p + 0.22 * sin(p * PI * 1.5)
      const z = 0.22 - 1.35 * p + 0.16 * sin(p * PI)
      const y = 0.88 + 1.52 * p ** 1.3 + 0.14 * sin(p * PI)
      return [x, y, z, 0]
    }
    return null
  }

  return (t) => {
    const cur = samplePos(t)
    if (!cur) {
      root.visible = false
      return
    }
    root.visible = true
    const [x, y, z, perched] = cur
    root.position.set(x, y, z)

    const next = samplePos(t + 0.04) || cur
    const prev = samplePos(t - 0.04) || cur
    const dx = next[0] - prev[0]
    const dy = next[1] - prev[1]
    const dz = next[2] - prev[2]
    const spd = Math.hypot(dx, dy, dz)

    if (perched > 0.65 || spd < 1e-4) {
      root.rotation.set(0.05 * sin(t * 1.8), -0.65 + 0.08 * sin(t * 0.9), 0.12 + 0.03 * sin(t * 2.3), 'YXZ')
    } else {
      const yaw = Math.atan2(-dz, dx)
      const pitch = Math.asin(Math.max(-0.5, Math.min(0.5, dy / spd)))
      const bank = 0.28 * sin(t * 4.2) * (1 - perched)
      root.rotation.set(bank, yaw, pitch * 0.75, 'YXZ')
    }

    // Wing flap: rapid iridescent shimmer in flight, gentle breath-fold when perched.
    for (const { piv, s, pair } of wings) {
      if (perched > 0.5) {
        const rest = 0.52 + 0.08 * sin(t * 2.2 + pair)
        piv.rotation.set(s * rest, s * (pair === 0 ? -0.22 : -0.34), 0)
      } else {
        const flap = 0.56 * sin(t * 92.0 + pair * 1.15)
        piv.rotation.set(s * (0.14 + flap), s * (pair === 0 ? -0.06 : -0.16), 0.08 * cos(t * 92.0 + pair))
      }
    }
  }
}
