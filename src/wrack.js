import * as T from 'three'
import { rng } from './land.js'
// Paired paddle leaves grow on flexible stems. Current displacement is
// depth-weighted in the vertex shader, so the holdfast cannot slide.
const vertex = `
attribute float flex,tint;
varying float k; varying vec3 P,N; varying vec2 st;
void main(){
 st=uv; k=tint; N=normal;P=position;
 float swing=sin(t*2.42-position.z*1.46+position.x*3.1);
 P.xz+=flex*vec2(.106*swing,.041*cos(t*1.74+position.x));
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`
const surface = `
varying float k; varying vec3 P,N; varying vec2 st;
void main(){
 vec3 v=normalize(cameraPosition-P),nn=normalize(N);
 if(dot(v,nn)<0.)nn=-nn;
 float d=dot(nn,sun()),shine=pow(max(0.,dot(nn,normalize(v+sun()))),27.);
 vec3 color;
 if(k<2.){
  color=mix(vec3(.067,.285,.173),vec3(.524,.482,.123),st.y*st.y*.72+k*.22);
  color+=.097*band(st.x-.5,.003,.054)+.046*cos(st.x*22.)+.079*(fb(P.xz*35.)-.5);
  color*=.67+.33*abs(d);
 }else if(k<3.){
  float banding=sin(70.*st.y+3.*fb(st*14.));
  color=mix(vec3(.021,.049,.074),vec3(.193,.151,.289),.5+.5*banding);
  color+=vec3(.06,.117,.141)*pow(1.-dot(v,nn),2.);
 }else if(k<4.){
  color=mix(vec3(.81,.708,.529),vec3(.201,.087,.091),smoothstep(.55,.89,st.y));
  color*=.68+.24*n(P.xz*334.)+.09*cos(st.x*51.);
 }else{
  color=vec3(.71,.557,.413)*(.79+.14*n(P.xz*689.)+.15*cos(st.x*31.));
 }
 color=color*(.56+.44*max(0.,d)+.38*glow(P))*(.65+.35*visible(P))+(k<2.?.39:.59)*shine*warm()+cool()*.31;
 gl_FragColor=vec4(mix(color,k<2.?vec3(.235,.245,.248)*(.316+.911*band(st.x-.51,.01,.24)):vec3(.092,.098,.104),line),1);
}`
export function wrack(scene, mat, { height }, channel) {
  const rand = rng(369),
    tau = Math.PI * 2
  const verts = [],
    uv = [],
    flex = [],
    tint = [],
    idx = []
  function surfaceGrid(n, m, k, sample) {
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= m; i++) {
        const [x, y, z, f = 0] = sample(i / m, j / n)
        const a = flex.length
        verts.push(x, y, z)
        flex.push(f)
        tint.push(k)
        uv.push(i / m, j / n)
        if (i * j) idx.push(a, a - 1, a - 1 - m, a - 1, a - 2 - m, a - 1 - m)
      }
  }
  const beds = [
    [-2.34, 0.22, 0.58],
    [-2.52, -0.21, 0.38],
    [-1.42, -0.36, 0.56],
    [-0.16, -0.88, 0.515],
    [0.25, -1.25, 0.44],
    [0.85, -1.18, 0.43],
    [1.94, 0.92, 0.38],
    [2.15, 1.4, 0.52],
    [-0.345, 1.94, 0.39],
    [0.01, 1.83, 0.32],
    [2.77, -1.69, 0.41],
    [3.19, 0.27, 0.65]
  ]
  for (const [x, z, size] of beds)
    for (let j = 0; j < 11; j++) {
      const a = rand() * tau,
        start = rand() * 0.123
      const u = x + start * Math.cos(a),
        v = z + start * Math.sin(a),
        y = height(u, v) - 0.027
      const len = Math.min(0.81 - y, size * (0.46 + 0.74 * rand()))
      if (len < 0.06) continue
      const bend = 0.33 + 0.41 * rand(),
        phase = rand() * tau,
        weight = rand()
      const stem = (t) =>
        new T.Vector3(
          u + Math.cos(a) * len * bend * t,
          y + len * (1.26 * t - 0.31 * t * t),
          v + Math.sin(a) * len * bend * t + 0.092 * t * t
        )
      const sample = (q) => [q.x, q.y, q.z, Math.max(0, q.y - y) ** 2 * 2.7]
      surfaceGrid(6, 4, 0.31, (b, t) => {
        const q = stem(t)
        q.x += 0.006 * Math.cos(b * tau)
        q.z += 0.006 * Math.sin(b * tau)
        return sample(q)
      })
      for (let p = 0; p < 9; p++) {
        const origin = stem(0.28 + 0.085 * p),
          angle = a + p * 2.412
        surfaceGrid(9, 4, weight, (s, t) => {
          const w = (s - 0.5) * 0.095 * Math.sin(t * Math.PI) ** 0.62
          const h = (0.196 - 0.008 * p) * t
          const q = origin
            .clone()
            .add(
              new T.Vector3(
                h * Math.cos(angle) - w * Math.sin(angle),
                0.088 * t +
                  0.066 * Math.sin(t * Math.PI) +
                  w * Math.cos(t * 15 + phase) * 0.44 +
                  Math.abs(w) * 0.29,
                h * Math.sin(angle) + w * Math.cos(angle)
              ).multiplyScalar(len * 1.72)
            )
          return sample(q)
        })
      }
    }
  // A thin margin of barnacles and mussels where rock meets the water.
  for (let j = 0; j < 575; j++) {
    const x = rand() * 8 - 4,
      z = rand() * 5.1 - 2.55,
      y = height(x, z)
    if (y < 0.072 || y > 1.15) continue
    for (let i = 0; i < 4 + rand() * 13; i++) {
      const u = x + (rand() - 0.5) * 0.181,
        v = z + (rand() - 0.5) * 0.171
      const a = rand() * tau,
        radius = 0.012 + rand() * 0.022
      const mussel = y < 0.74 && rand() < 0.71
      const shape = mussel
        ? [0.55, 0.85, 1, 0.96, 0.85, 0.64, 0.35, 0.02]
        : [1.1, 1, 0.89, 0.78, 0.61, 0.47, 0.36, 0.1]
      const baseY = height(u, v)
      surfaceGrid(7, 10, mussel ? 2 : 3, (s, t) => {
        const r = radius * shape[Math.round(t * 7)],
          b = s * tau
        const dx = r * Math.cos(b),
          dz = r * Math.sin(b) * (mussel ? 1.8 : 1)
        const elev = mussel ? t * 1.96 - 0.45 : 1.05 - 3.66 * (t - 0.624) ** 2
        return [
          u + dx * Math.cos(a) - dz * Math.sin(a),
          baseY + radius * elev,
          v + dx * Math.sin(a) + dz * Math.cos(a)
        ]
      })
    }
  }
  // Sparse shell grit stays close to the edges of the trough.
  for (let j = 0; j < 380; j++) {
    const x = rand() * 5 - 2.3,
      z = channel(x) + (rand() < 0.5 ? 1 : -1) * (0.25 + rand() * 0.54)
    const y = height(x, z),
      r = 0.004 + rand() ** 4 * 0.025
    if (y > 0.33 || Math.hypot(x + 1, z - 1.24) < 0.35) continue
    surfaceGrid(3, 6, 4, (a, b) => [
      x + r * Math.cos(a * tau) * b,
      y + r * (0.61 - b * b),
      z + r * 0.75 * Math.sin(a * tau) * b
    ])
  }
  const g = new T.BufferGeometry()
  for (const [name, data, size] of [
    ['position', verts, 3],
    ['uv', uv, 2],
    ['flex', flex, 1],
    ['tint', tint, 1]
  ])
    g.setAttribute(name, new T.Float32BufferAttribute(data, size))
  g.setIndex(idx)
  g.computeVertexNormals()
  scene.add(new T.Mesh(g, mat(vertex, surface)))
}
