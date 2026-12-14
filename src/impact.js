import * as T from 'three'
import { rng } from './land.js'
import { extendedCreek } from './creek-cut.js'

// Surface x, z, impact time, impulse. The last entry is viewer controlled.
export const hits = [
  [-2.38, 0.87, 2.18, 1.18],
  [1.76, 0.61, 3.42, 1.24],
  [1.19, 0.07, 6.406, 0.83],
  [-0.2, 0.04, 7.255, 0.84],
  [1.216, 1.933, 8.051, 0.86],
  [0, 0, -10, 0]
].map((a) => new T.Vector4(...a))
export function splash(world, mat) {
  const random = rng(132)
  const drops = Array.from({ length: 37 }, () => {
    const a = 6.283 * random(),
      v = 0.59 + random() * 3.2
    return [v * Math.cos(a), 1.4 + random() * 3.6, v * Math.sin(a), 0.005 + 0.017 * random()]
  })
  const m = mat(
    `
 varying vec3 N;varying float stone;
 void main(){
  N=normal;stone=float(gl_InstanceID==0);
  gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
 }`,
    `
 varying vec3 N;varying float stone;
 void main(){
   float light=.5+.45*dot(normalize(N),sun());
   vec3 glass=mix(vec3(.08,.145,.193),vec3(.97,.986,1),pow(light,.44));
   vec3 marble=mix(vec3(.07,.038,.09),vec3(.34,.222,.165),pow(light,3.));
   gl_FragColor=vec4(mix(glass,marble,stone),1.);
 }`
  )
  const mesh = new T.InstancedMesh(new T.SphereGeometry(1, 10, 7), m, drops.length + 1)
  mesh.frustumCulled = false
  world.add(mesh)
  const obj = new T.Object3D()
  return (t) => {
    mesh.visible = false
    for (let i = hits.length - 1; i >= (extendedCreek ? 0 : 2); i--) {
      const { x, y: z, z: start, w: power } = hits[i],
        dt = t - start
      if (!power || dt < (extendedCreek ? 0 : -0.17) || dt > 0.45) continue
      mesh.visible = true
      const y = 0.83 - (dt < 0 ? 12 : 4.4) * dt
      obj.position.set(x - 0.34 * dt, y, z - 1.61 * dt)
      obj.scale.set(0.116, 0.065, 0.091)
      obj.rotation.set(0.41, dt * 4, 0.21)
      if (i === 5 || extendedCreek) obj.scale.setScalar(0.00001)
      obj.updateMatrix()
      mesh.setMatrixAt(0, obj.matrix)
      const sprayScale = extendedCreek && i < 5 ? 0.48 : 1
      drops.forEach(([u, v, w, r], j) => {
        const h = v * sprayScale * dt - 16.7 * dt * dt
        obj.scale.setScalar(h > 0 ? r * (extendedCreek && i < 5 ? 0.62 : 1) : 1e-6)
        obj.position.set(x + u * sprayScale * dt, 0.836 + h, z + w * sprayScale * dt)
        obj.updateMatrix()
        mesh.setMatrixAt(j + 1, obj.matrix)
      })
      mesh.instanceMatrix.needsUpdate = true
      break
    }
  }
}
