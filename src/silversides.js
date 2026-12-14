import * as T from 'three'
import { rng, ease } from './land.js'
const vs = `
attribute float fin;
uniform float seed;
varying vec3 P,N,Q;varying float part;
void main(){
  vec3 p=position;
  Q=position;part=fin;
  float w=max(0.,.72-p.x);
  float bend=.075*w*w*sin(16.*t+seed+3.45*p.x);
  p.z+=bend;
  P=(modelMatrix*vec4(p,1.)).xyz;
  N=mat3(modelMatrix)*vec3(normal.x+normal.z*bend*.86,normal.yz);
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`
const fs = `
varying vec3 P,N,Q;varying float part;
void main(){
  vec3 V=normalize(cameraPosition-P),nn=normalize(N);
  if(dot(V,nn)<0.)nn=-nn;
  float shine=pow(max(0.,dot(normalize(V+sun()),nn)),18.);
  vec3 scale=mix(vec3(.69,.857,.939),vec3(.017,.185,.356),smoothstep(.018,.105,Q.y));
  scale+=.09*cos(Q.x*85.)*cos(Q.y*136.);
  scale+=vec3(.14,.75,1.)*band(Q.y-.091+.095*Q.x*Q.x,.0,.018);
  scale+=vec3(.37,.62,.82)*band(abs(Q.z)-.058,.003,.023)*smoothstep(.0,.078,Q.y);
  if(part>.5)scale=mix(vec3(.236,.51,.668),vec3(.93,.715,.218),smoothstep(.12,.235,abs(Q.y)))*(.83+.18*sin(Q.y*95.));
  vec3 paint=scale*(.63+.45*max(0.,dot(nn,sun()))+.39*glow(P))+shine;
  float eye=distance(Q.xy,vec2(.562,.041));
  if(eye<.058)paint=vec3(.91,.693,.35);
  if(eye<.042)paint=vec3(.012);
  if(distance(Q.xy,vec2(.577,.059))<.011)paint=vec3(1.);
  gl_FragColor=vec4(mix(paint,vec3(.69,.789,.76),line),1);
}`
function silverside() {
  const p = [],
    idx = [],
    fin = []
  for (let i = 0; i <= 30; i++)
    for (let j = 0; j <= 20; j++) {
      const t = i / 30,
        a = j * Math.PI * 0.1
      const d = 0.012 + 0.224 * Math.sin(Math.PI * t) ** 0.612 * (0.39 + 0.888 * t)
      p.push(-0.727 + t * 1.5, d * Math.cos(a), 0.679 * d * Math.sin(a))
      const k = fin.length
      fin.push(0)
      if (i && j) idx.push(k, k - 1, k - 21, k - 1, k - 22, k - 21)
    }
  function triangle(...v) {
    const k = fin.length
    p.push(...v)
    fin.push(1, 1, 1)
    idx.push(k, k + 1, k + 2)
  }
  for (const s of [-1, 1]) {
    triangle(-0.655, 0, 0, -1.071, 0.31 * s, 0.018 * s, -0.824, 0.015 * s, 0)
    triangle(0.305, 0.012, 0.109 * s, -0.046, -0.15, 0.233 * s, 0.173, -0.12, 0.073 * s)
    triangle(-0.13, -0.113, 0.045 * s, -0.287, -0.223, 0.074 * s, -0.226, -0.126, 0.044 * s)
  }
  triangle(0.137, 0.184, 0, -0.058, 0.316, 0, -0.295, 0.119, 0)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('fin', new T.Float32BufferAttribute(fin, 1))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
export function swimmers(world, mat, flowers, channel, height) {
  const geometry = silverside(),
    random = rng(316),
    tau = 2 * Math.PI
  const school = Array.from({ length: 14 }, (_, i) => {
    const seed = random() * tau,
      rank = Math.floor(i / 3),
      place = (i % 3) - 1
    const mesh = new T.Mesh(geometry, mat(vs, fs, { seed: { value: seed } }))
    mesh.scale.setScalar(0.143 + random() * 0.071)
    world.add(mesh)
    function position(t, hits) {
      const pause = 1.79 * ease(14, 18.54, t)
      const a =
        ((t - 13.36 - pause) * tau) / 7 +
        (2 - rank) * 0.197 -
        0.114 * place +
        0.064 * Math.sin((t * tau) / 3 + seed)
      let x = (2.58 + place * 0.175) * Math.sin(a)
      let z =
        channel(x) -
        0.158 -
        (0.48 + place * 0.202) * Math.cos(a) +
        0.081 * Math.sin((t * tau * 5) / 21 + seed)
      // Keep the shoal upstream of the crab while it is emerging.
      const along = Math.exp(-((x + 1) ** 2) / 0.63)
      z -= along * 0.256
      for (const h of hits) {
        const dt = t - h.z
        if (h.w && dt > 0 && dt < 1) {
          const dx = x - h.x,
            dz = z - h.y,
            len = Math.hypot(dx, dz)
          const w =
            (ease(0, 0.27, dt) * (1 - ease(0.32, 1, dt)) * 0.34 * Math.exp(-len * len)) / Math.max(0.12, len)
          x += w * dx
          z += w * dz
        }
      }
      let y = 0.407 + 0.058 * Math.cos(seed + a * 4) + 0.062 * place + 0.21 * along
      for (const {
        pos: [u, h, v],
        size
      } of flowers) {
        y = Math.max(y, h + size + 0.06 - (((u - x) ** 2 + (v - z) ** 2) * 0.9) / size)
      }
      return new T.Vector3(x, Math.min(0.761, Math.max(y, height(x, z) + 0.17)), z)
    }
    return (t, hits) => {
      mesh.position.copy(position(t, hits))
      const dir = position(t + 0.05, hits)
        .sub(position(t - 0.05, hits))
        .normalize()
      mesh.rotation.set(
        0.31 * Math.sin(t * 3.6 + seed),
        Math.atan2(-dir.z, dir.x),
        0.49 * Math.asin(dir.y),
        'YXZ'
      )
    }
  })
  return (t, hits) => school.forEach((step) => step(t, hits))
}
