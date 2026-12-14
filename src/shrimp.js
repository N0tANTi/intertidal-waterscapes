import * as T from 'three'
import { ease } from './land.js'
import { patch, marineV } from './marine.js'
import { extendedCreek } from './creek-cut.js'
const { sin, cos, PI } = Math,
  turn = PI * 2
const vec = (x, y, z) => new T.Vector3(x, y, z)
const finish = `
uniform float kind;
varying vec3 P,N,A; varying vec2 st;
void main(){
 vec3 V=normalize(cameraPosition-P),nn=normalize(N);
 if(dot(nn,V)<0.)nn=-nn;
 vec3 reflected=reflect(-V,nn);
 float bevel=pow(1.-abs(dot(V,nn)),2.);
 float gloss=pow(max(0.,dot(reflected,normalize(vec3(.42,.81,.32)))),26.);
 float top=max(.0,nn.y),edge=max(0.,dot(nn,sun()));
 float noise=fb(st*17.+kind),grain=n(st*209.);
 vec3 ivory=vec3(.981,.874,.669),red=mix(vec3(.662,.078,.009),vec3(1.,.364,.071),noise);
 vec3 hue;
 if(kind<7.){
   float wave=st.x+.063*sin(st.y*17.)+.055*(noise-.5);
   float stripe=kind==0.?band(wave-.293,.092,.143):band(wave-.447,.284,.382)*step(.5,mod(kind,2.));
   hue=mix(red,ivory,stripe);
   hue*=.853+.227*grain+.091*noise;
   hue+=.489*smoothstep(.825,.962,n(st*vec2(55,168.)));
   hue*=.808+.191*smoothstep(.02,.22,st.x);
   hue+=.123*band(st.x-.931,.00,.06);
 }else if(kind==7.)hue=mix(red,ivory,st.x*.71);
 else if(kind==8.)hue=vec3(.027,.016,.015);
 else if(kind==9.)hue=mix(ivory,red,.32*st.x+.239);
 else if(kind==10.)hue=mix(red,ivory,.37+.37*sin(st.x*74.));
 else hue=mix(red,ivory,.24+.17*cos(st.y*39.));
 vec3 c=hue*(.491+.29*edge+.251*top+.283*glow(P))*(.585+.415*visible(P));
 if(kind!=8.)c+=.267*hue*bevel+.098*red*(1.-top)+.128*hue*noise;
 c+=gloss*vec3(.985,.866,.61)*(kind==8.?1.:.32)+.119*bevel;
 if(kind==8.)c+=pow(max(0.,reflected.y),13.)*.86;
 gl_FragColor=vec4(mix(c,ink(st),line),1.);
}`
function feeler(points, width) {
  const path = new T.CatmullRomCurve3(points.map((p) => vec(...p))),
    len = 35
  const frames = path.computeFrenetFrames(len, false)
  return patch(len, 7, (u, v) => {
    const k = Math.round(u * len),
      r = width * (1 - 0.73 * u * u)
    return path
      .getPointAt(u)
      .addScaledVector(frames.normals[k], r * sin(turn * v))
      .addScaledVector(frames.binormals[k], r * cos(turn * v))
      .toArray()
  })
}
export function shrimp(world, mat) {
  const paint = Array.from({ length: 12 }, (_, k) => mat(marineV, finish, { kind: { value: k } }))
  const root = new T.Group()
  world.add(root)
  const tween = []
  function add(parent, geometry, kind) {
    const m = new T.Mesh(geometry, paint[kind])
    parent.add(m)
    return m
  }
  const orb = new T.SphereGeometry(1, 20, 16)
  function ellipse(parent, kind, p, r) {
    const m = add(parent, orb, kind)
    m.position.set(...p)
    m.scale.set(...r)
    return m
  }
  function strand(parent, kind, w, ps) {
    return add(parent, feeler(ps, w), kind)
  }
  // Carapace with a pointed, toothed rostrum.
  add(
    root,
    patch(38, 42, (u, v) => {
      const r = 0.103 * (0.97 + 0.174 * sin(u * PI) - 0.88 * u * u)
      return [0.293 * u - 0.049, 0.162 - 0.032 * u + 0.885 * r * cos(turn * v), r * 0.77 * sin(turn * v)]
    }),
    0
  )
  strand(root, 7, 0.013, [
    [0.083, 0.215, 0],
    [0.208, 0.195, 0],
    [0.354, 0.215, 0]
  ])
  for (let i = 0; i < 8; i++) {
    const x = 0.153 + 0.021 * i
    strand(root, 7, 0.005, [
      [x, 0.196, 0],
      [x + 0.013, 0.208, 0],
      [x + 0.019, 0.22, 0]
    ])
  }
  // Overlapping abdominal segments, linked in a chain from the thorax.
  let last = root
  for (let i = 1; i <= 6; i++) {
    const joint = new T.Group()
    const len = i == 6 ? 0.078 : 0.054
    joint.position.set(i === 1 ? -0.032 : -0.054, i === 1 ? 0.162 : 0, 0)
    last.add(joint)
    const r = 0.108 - 0.004 * i - 0.00126 * i * i
    add(
      joint,
      patch(17, 36, (u, v) => {
        const a = turn * v
        const d = r * (0.94 + 0.052 * sin(u * PI) - 0.147 * u)
        return [-len * 1.3 * u + 0.004, 0.854 * d * cos(a), 0.769 * d * sin(a)]
      }),
      i
    )
    if (i < 6)
      for (const s of [-1, 1]) {
        const m = ellipse(joint, 11, [-0.032, -0.075, 0.037 * s], [0.017, 0.041, 0.005])
        tween.push((t, move) => (m.rotation.z = -0.508 + (0.196 + move * 0.31) * sin(15 * t + i)))
      }
    tween.push((t, move, flex) => {
      joint.rotation.z = (i === 1 ? -0.094 : i === 6 ? -0.48 : 0.147) + 0.019 * sin(4 * t + i) * move
      joint.rotation.y = (0.024 + 0.145 * flex) * sin(1.73 * t - 0.263 * i)
    })
    last = joint
  }
  for (let j = -2; j <= 2; j++) {
    const fin = add(
      last,
      patch(21, 10, (u, v) => {
        const w = (0.007 + 0.021 * sin(u * PI) ** 0.611) * sin(turn * v)
        return [-u * (0.151 - 0.006 * Math.abs(j)), 0.005 * cos(turn * v) + 0.026 * u * u, w]
      }),
      11
    )
    fin.position.x = -0.084
    tween.push((t, move) => (fin.rotation.y = j * (0.336 + 0.057 * sin(t * 5) * move)))
  }
  const leg = new T.CylinderGeometry(0.58, 1, 1, 9),
    up = vec(0, 1, 0)
  function link(m, a, b, w) {
    const d = b.clone().sub(a)
    m.scale.set(w, d.length(), w)
    m.quaternion.setFromUnitVectors(up, d.normalize())
    m.position.copy(a).lerp(b, 0.5)
  }
  for (const s of [-1, 1]) {
    strand(root, 7, 0.015, [
      [0.142, 0.174, 0.028 * s],
      [0.166, 0.181, 0.047 * s],
      [0.187, 0.185, 0.06 * s]
    ])
    ellipse(root, 8, [0.19, 0.186, s * 0.06], [0.021, 0.021, 0.021])
    for (let i = 0; i < 3; i++) {
      const antenna = new T.Group()
      antenna.position.set(0.19, 0.132, s * 0.035)
      root.add(antenna)
      const ps =
        i === 0
          ? [
              [0, 0, 0],
              [0.127, 0.054, 0.074 * s],
              [0.314, 0.076, 0.172 * s],
              [0.516, 0.033, 0.29 * s]
            ]
          : i === 1
            ? [
                [0, 0, 0],
                [0.057, 0.029, 0.04 * s],
                [0.199, 0.102, 0.076 * s],
                [0.319, 0.177, 0.064 * s]
              ]
            : [
                [0, 0, 0],
                [0.09, 0.01, 0],
                [0.204, 0.034, 0.01 * s],
                [0.274, 0.041, 0.032 * s]
              ]
      strand(antenna, i === 0 ? 10 : 9, i === 0 ? 0.0049 : 0.0037, ps)
      tween.push((t) => {
        antenna.rotation.y = s * (0.135 * sin(t * 3.3 + s + i) - 0.045)
        antenna.rotation.z = 0.081 * sin(t * 4 + s + i)
      })
    }
    // Five pairs of legs. The two front pairs graze the substrate.
    for (let j = 0; j < 5; j++) {
      const base = vec(0.166 - 0.046 * j, 0.115, s * 0.041)
      const femur = add(root, leg, 7),
        shin = add(root, leg, 9),
        toe = add(root, leg, 9)
      tween.push((t, move, flex, progress) => {
        const k = turn * progress * 3.39 + PI * j * 0.85 + s * 1.67
        const graze = j < 2 ? 0.5 + 0.5 * sin(t * 10.6 + s + j * 1.59) : 0
        const foot = vec(
          0.29 - j * 0.112 + 0.044 * cos(k) * move - 0.098 * graze,
          0.029 * Math.max(0, sin(k)) * move + 0.079 * graze,
          s * (0.071 + j * 0.018)
        )
        const knee = base.clone().add(vec(0.074 - 0.023 * j, 0.015, 0.076 * s))
        const ankle = foot.clone().add(vec(-0.035, 0.028, 0.012 * s))
        link(femur, base, knee, 0.009)
        link(shin, knee, ankle, 0.007)
        link(toe, ankle, foot, 0.0045)
      })
    }
  }
  return (t, duck) => {
    const out = extendedCreek
      ? (ease(12.567, 13.556, t) * 0.28 + ease(13.696, 14.889, t) * 0.72) * (1 - ease(26.2, 28.6, t))
      : (ease(12.567, 13.556, t) * 0.28 + ease(13.696, 14.889, t) * 0.72) * (1 - ease(19.75, 21, t))
    // In 30s bitan, the shrimp pauses subtly with an alert antenna perk when a leaf lands nearby at 16.4s.
    const leafPerk = extendedCreek ? ease(16.4, 16.65, t) * (1 - ease(17.0, 17.85, t)) : 0
    const progress = out * (1 - duck) * (1 - 0.06 * leafPerk)
    root.position.set(
      -1.573 + 0.664 * progress,
      0.078 + 0.012 * Math.sin(PI * duck) + 0.005 * leafPerk,
      1.231 - 0.077 * progress
    )
    root.rotation.y = 0.237 - 0.089 * progress + 0.019 * sin(3.5 * t) + 0.045 * leafPerk
    const move = Math.min(1, sin(PI * progress) + 0.35 * leafPerk)
    for (const f of tween) f(t, move, Math.min(1, Math.sin(duck * PI) + 0.4 * leafPerk), progress)
  }
}
