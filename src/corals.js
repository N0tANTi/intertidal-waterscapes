import * as T from 'three'
import { rng } from './land.js'
import { marineV } from './marine.js'

const fragment = `
varying vec3 P,N,A;varying vec2 st;
void main(){
 vec3 V=normalize(cameraPosition-P),nn=normalize(N);
 if(dot(nn,V)<0.)nn=-nn;
 vec3 c=st.x<.5?vec3(1.,.222,.105):st.x<1.5?vec3(1.,.636,.089):vec3(.736,.298,.672);
 c=mix(c,vec3(.99,.73,.552),.725*st.y);
 float bumps=n(vec2(P.x+P.y*.476,P.z-.639*P.y)*345.);
 float spec=pow(max(dot(nn,normalize(sun()+V)),0.),15.);
 c=c*(.484+.336*dot(sun(),nn)+.248*bumps+.196*day+.268*glow(P))*(.72+.28*visible(P));
 c+=.251*spec+.181*pow(1.-abs(dot(nn,V)),2.)+cool()*.41;
 gl_FragColor=vec4(mix(c,vec3(.357,.437,.452),line),1.);
}`
export function corals(scene, mat, { height }) {
  const rand = rng(193),
    p = [],
    uv = [],
    index = []
  function branch(x, y, z, size, dir, hue) {
    const base = new T.Vector3(x, y, z)
    const left = new T.Vector3(Math.cos(dir), 0, Math.sin(dir))
    const face = new T.Vector3(-left.z, 0.36, left.x)
    const up = new T.Vector3(left.z * 0.36, 1, -left.x * 0.36)
    function sprout(start, a, lvl) {
      const length = size * 0.79 ** lvl * (0.18 + 0.089 * rand())
      const d = left
        .clone()
        .multiplyScalar(Math.sin(a))
        .addScaledVector(up, Math.cos(a))
        .addScaledVector(face, 0.283 * (rand() - 0.5))
        .normalize()
      const right = face.clone().cross(d).normalize(),
        front = right.clone().cross(d)
      const r = size * (0.006 + 0.024 * 0.698 ** lvl)
      const end = start.clone().addScaledVector(d, length)
      const tip = lvl >= 6 || (lvl > 3 && rand() < 0.066)
      const rings = tip
        ? [
            [0, 1.15],
            [0.756, 1.12],
            [0.92, 1.67],
            [1.057, 0.12]
          ]
        : [
            [0, 1.07],
            [0.897, 0.89],
            [1.062, 0.667]
          ]
      for (let j = 0; j < rings.length; j++) {
        const [u, w] = rings[j]
        for (let i = 0; i <= 6; i++) {
          const b = (i * Math.PI) / 3
          const pt = start
            .clone()
            .lerp(end, u)
            .addScaledVector(right, r * w * Math.cos(b))
            .addScaledVector(front, r * w * Math.sin(b))
          const h = p.length / 3
          p.push(...pt.toArray())
          uv.push(hue, tip ? Math.max(0, u - 0.49) * 1.741 : 0)
          if (i * j) index.push(h, h - 1, h - 7, h - 1, h - 8, h - 7)
        }
      }
      if (!tip) {
        const q = 0.35 + 0.38 * rand()
        sprout(end, a * 0.839 + q, lvl + 1)
        sprout(end, a * 0.86 - q + 0.33 * (rand() - 0.5), lvl + 1)
      }
    }
    for (const s of [-0.87, 0, 0.81]) sprout(base, s, 0)
  }
  const fans = [
    [-1.736, 0.28, 0.712, 0.011, 0],
    [-1.511, 0.19, 0.358, 0.528, 1],
    [-2.66, 0.259, 0.51, 0.74, 2],
    [-0.14, -1.562, 0.763, -0.13, 1],
    [1.294, -1.809, 0.767, 0.48, 0],
    [1.946, -1.719, 0.61, 0.27, 2],
    [2.818, -0.669, 0.71, -0.68, 1],
    [2.176, 1.584, 0.712, 0.11, 0],
    [0.437, 1.881, 0.59, 0.31, 2],
    [-1.669, 1.95, 0.295, 0.34, 1],
    [-2.447, -1.193, 0.561, 0.08, 0]
  ]
  for (const [x, z, s, a, k] of fans) {
    const y = height(x, z) - 0.014
    branch(x, y, z, Math.min(s, 0.82 - y), a, k)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  scene.add(new T.Mesh(g, mat(marineV, fragment)))
  return () => {}
}
