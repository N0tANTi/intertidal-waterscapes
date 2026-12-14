import * as T from 'three'
import { rng, flowers, project, ease } from './land.js'
const vert = `
uniform float seed,kind;
varying vec3 P,N,Q;varying float part;
attribute float zone;
void main(){
 vec3 v=position;Q=v;part=zone;
 if(kind<.5)v.z+=pow(max(.0,.64-v.x),2.)*.09*sin(t*(14.+mod(seed,5.))+seed+v.x*4.);
 if(kind>1.5)v.x+=v.y*v.y*.2*sin(t*2.83+seed+v.y*3.);
 P=(modelMatrix*vec4(v,1.)).xyz;N=mat3(modelMatrix)*normal;
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`
const frag = `
uniform float seed,kind;
varying vec3 P,N,Q;varying float part;
void main(){
 vec3 nn=normalize(N),v=normalize(cameraPosition-P);
 float d=.56+.43*abs(dot(nn,sun()));
 vec3 color;
 if(kind<.5){
  color=mix(vec3(.46,.41,.26),vec3(.077,.13,.146),smoothstep(-.051,.087,Q.y));
  color+=vec3(.41,.43,.53)*band(Q.y-.047,.003,.018);
  if(part>.5)color=vec3(.45,.39,.12)*(.78+.12*cos(Q.y*155.));
  if(distance(Q.xy,vec2(.54,.04))<.035)color=vec3(.014);
 }else if(kind<1.5){
  color=mix(vec3(.38,.29,.17),vec3(.45,.395,.31),n(P.xz*894.));
  if(part>.5)color*=.3;
 }else{
  color=vec3(.088,.15,.081)*(.45+.5*sin(3.8*Q.y));
 }
 color=color*d+pow(abs(dot(nn,normalize(v+sun()))),13.)*.42*warm()+cool()*.47;
 if(line>.9&&kind==1.)discard;
 gl_FragColor=vec4(mix(color,vec3(.52,.62,.69),line),1);
}`
function geo(v, index, zone) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3))
  g.setAttribute('zone', new T.Float32BufferAttribute(zone, 1))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
function minnow() {
  const v = [],
    idx = [],
    zone = []
  for (let i = 0; i < 18; i++)
    for (let j = 0; j <= 14; j++) {
      const u = i / 17,
        a = (j * Math.PI) / 7,
        r = 0.007 + 0.184 * Math.pow(Math.sin(Math.PI * u), 0.63) * (0.32 + 0.86 * u)
      v.push(u * 1.37 - 0.6, r * Math.cos(a), r * 0.62 * Math.sin(a))
      zone.push(0)
      const k = v.length / 3 - 1
      if (i * j) idx.push(k, k - 1, k - 15, k - 1, k - 16, k - 15)
    }
  const fin = (...xyz) => {
    const i = v.length / 3
    v.push(...xyz)
    zone.push(1, 1, 1)
    idx.push(i, i + 1, i + 2)
  }
  for (const s of [-1, 1]) {
    fin(-0.55, 0, 0, -0.97, 0.19 * s, 0, -0.77, 0, 0)
    fin(0.29, 0, s * 0.05, 0.05, -0.11, s * 0.184, 0.14, -0.054, s * 0.065)
  }
  fin(0.17, 0.115, 0, -0.11, 0.24, 0, -0.19, 0.08, 0)
  return geo(v, idx, zone)
}
export function details(scene, mat, { height }) {
  const random = rng(622),
    m = (kind, seed) => mat(vert, frag, { kind: { value: kind }, seed: { value: seed } })
  const fish = minnow(),
    motions = []
  for (let i = 0; i < 17; i++) {
    const mesh = new T.Mesh(fish, m(0, i))
    mesh.scale.setScalar(i === 2 || i === 5 ? 0.171 : 0.118 + 0.036 * random())
    const phase = random() * 6.28,
      lag = i * 0.075,
      ofs = (random() - 0.5) * 0.67
    function swim(s) {
      const a =
        (s - 10) * 0.59 +
        lag -
        0.76 +
        0.16 * Math.sin(s * 1.34 + phase) +
        (i > 13 ? 2.8 : 0) +
        (i === 2 || i === 5 ? 0.85 * Math.exp(-((s - 15) ** 2) * 0.28) : 0)
      let x = 0.05 + 1.85 * Math.sin(a) + ofs
      let z =
        ((i === 2 || i === 5) && s > 11 ? 0.62 * Math.exp(-((s - 15) ** 2) * 0.67) : 0) +
        0.32 -
        0.29 * Math.cos(a) +
        0.27 * Math.sin(a * 2 + phase) +
        0.135 * Math.sin(s * 1.6 + phase)
      let y = 0.31 + 0.09 * Math.sin(a * 3 + phase) + Math.max(0, x) * 0.094
      if (i === 2 || i === 5) {
        const f = ease(12.9, 14.26, s) * (1 - ease(16.25, 17.33, s))
        const lead = i === 2
        x += f * ((lead ? -0.47 : -0.133) - 0.854 * (s - 15) - x)
        z += f * ((lead ? 0.665 : 0.638) + 0.034 * Math.sin((s - 15) * 1.98) - z)
        y += f * ((lead ? 0.375 : 0.31) + 0.027 * Math.sin((s - 15) * 3.27) - y)
      }
      for (const {
        pos: [u, h, w],
        size
      } of flowers)
        y = Math.max(y, h + size * 0.95 - ((x - u) ** 2 + (z - w) ** 2) / size)
      return new T.Vector3(x, Math.min(0.79, y), z)
    }
    scene.add(mesh)
    motions.push((t) => {
      mesh.position.copy(swim(t))
      let dir = swim(t + 0.038)
        .sub(swim(t - 0.038))
        .normalize()
      mesh.rotation.order = 'YXZ'
      mesh.rotation.set(0.1 * Math.sin(t * 7 + phase), Math.atan2(-dir.z, dir.x), 0.31 * Math.asin(dir.y))
    })
  }
  const v = [],
    idx = [],
    zone = []
  for (let i = 0; i < 1100; i++) {
    const x = random() * 10 - 5,
      z = random() * 6 - 3,
      h = height(x, z)
    if (h < 0.65 || h > 1.12) continue
    for (let j = 0; j < random() * 6; j++) {
      const u = x + 0.11 * (random() - 0.5),
        w = z + 0.11 * (random() - 0.5),
        y = height(u, w) - 0.012
      const size = 0.009 + 0.019 * random()
      for (let k = 0; k < 4; k++)
        for (let l = 0; l <= 9; l++) {
          const a = (l * Math.PI * 2) / 9,
            rad = size * [1.08, 0.69, 0.52, 0.35][k] * (1 + 0.089 * Math.sin(46 * a))
          const id = v.length / 3
          v.push(u + rad * Math.cos(a), y + size * [-0.73, 0.98, 1.02, 0.28][k], w + rad * Math.sin(a))
          zone.push(k === 3 ? 1 : 0)
          if (k * l) idx.push(id, id - 1, id - 10, id - 1, id - 11, id - 10)
        }
    }
  }
  scene.add(new T.Mesh(geo(v, idx, zone), m(1, 0)))
  for (const [u, w, h] of [
    [613, 285, 0.17],
    [685, 203, 0.4],
    [582, 126, 0.34],
    [636, 152, 0.43],
    [93, 167, -0.19],
    [166, 273, -0.4],
    [346, 161, 0.14],
    [18, 247, 0.1],
    [254, 227, -0.38],
    [704, 311, 0.37]
  ]) {
    let [x, , z] = project(u, w, h)
    for (let i = 0; i < 2; i++) {
      const v = [],
        idx = [],
        zone = []
      for (let j = 0; j <= 22; j++)
        for (const s of [-1, 1]) {
          const t = j / 22,
            r = Math.sin(t * Math.PI) * 0.082 * (0.84 + 0.16 * Math.sin(t * 50)) * s
          v.push(r * Math.sin(t * 7) + 0.05 * Math.cos(t * 9), t, r * Math.cos(t * 7) + 0.52 * t * t)
          zone.push(0)
          const k = v.length / 3 - 1
          if (j && s > 0) idx.push(k, k - 1, k - 2, k - 1, k - 3, k - 2)
        }
      const mesh = new T.Mesh(geo(v, idx, zone), m(2, u + i))
      mesh.scale.setScalar(0.23 + random() * 0.34)
      mesh.rotation.y = random() * 6.283
      mesh.position.set(x, height(x, z) - 0.018, z)
      scene.add(mesh)
    }
  }
  return (t) => motions.forEach((fn) => fn(t))
}
