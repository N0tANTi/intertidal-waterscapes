import * as T from 'three'
import { track as original, focal } from './staging.js'
import { extendedBay, bayTrack, bayLighting } from './bay-cut.js'
import { extendedCreek, creekTrack, creekLighting, syncLeafHits } from './creek-cut.js'
import { terrain, rng, ease } from './land.js'
import { common, vertex, photonV, photonF, groundV, groundF } from './light.js'
import { populate } from './life.js'
import { details } from './shoal.js'
import { water, finish, quad } from './lens.js'
import { splash, hits } from './impact.js'
import { controls } from './viewer.js'

import { shore, decorate, title } from './chaosheng.js'

import { bay, stream } from './waterscapes.js'
const custom =
  __MODE__ === 'pearl'
    ? bay
    : __MODE__ === 'creek'
      ? stream
      : __MODE__ === 'hermit'
        ? { shore, decorate }
        : null
const shaderFlag = custom ? '\n#define STATIC_BED\n#define ' + __MODE__.toUpperCase() + '\n' : ''
const creek30Def = extendedCreek ? '#define CREEK30\n' : ''
const track = extendedBay ? bayTrack(original) : extendedCreek ? creekTrack(original) : original
// Interpolate timed camera marks with non-uniform cubic Hermite splines.
export function pose(t) {
  const f = Math.min(track[track.length - 1][0], t * 30)
  let j = 1
  while (track[j][0] < f) j++
  const a = track[j - 1],
    b = track[j],
    p = track[j - 2] || a,
    q = track[j + 1] || b
  const len = b[0] - a[0],
    h = (f - a[0]) / len
  return [1, 2, 3, 4, 5].map(
    (i) =>
      a[i] +
      h * h * (3 - 2 * h) * (b[i] - a[i]) +
      len * h * (1 - h) * (((1 - h) * (b[i] - p[i])) / (b[0] - p[0]) - (h * (q[i] - a[i])) / (q[0] - a[0]))
  )
}
function start() {
  const canvas = document.querySelector('canvas')
  const renderer = new T.WebGLRenderer({ canvas, powerPreference: 'high-performance' })
  if (
    !renderer.extensions.has('EXT_color_buffer_float') ||
    !renderer.extensions.has('OES_texture_float_linear')
  )
    throw Error('需要支持浮点渲染和线性采样的 WebGL 2 显卡')
  renderer.setClearColor(0)
  const world = new T.Scene(),
    dummy = new T.Camera(),
    cam = new T.PerspectiveCamera(35, 1.6, 0.04, 40)
  const photons = new T.WebGLRenderTarget(896, 896, { type: T.HalfFloatType, depthBuffer: false })
  const shadow = new T.WebGLRenderTarget(1536, 1536, { depthTexture: new T.DepthTexture(1536, 1536) })
  const lamp = new T.OrthographicCamera(-5, 5, 5, -5, 0.05, 20)
  const color = new T.WebGLRenderTarget(1, 1, { samples: 4, depthTexture: new T.DepthTexture(1, 1) })
  const composed = new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
  const land = terrain(custom?.shore),
    random = rng(417)
  const noise = new T.DataTexture(
    Uint8Array.from({ length: 256 ** 2 * 4 }, () => random() * 256),
    256,
    256
  )
  noise.minFilter = noise.magFilter = T.LinearFilter
  noise.wrapS = noise.wrapT = T.RepeatWrapping
  noise.needsUpdate = true
  const text = document.createElement('canvas')
  text.width = 720
  text.height = 148
  const ctx = text.getContext('2d')
  ctx.scale(2, 2)
  ctx.shadowColor = '#000b'
  ctx.shadowBlur = 6
  ctx.fillStyle = '#eef4f5'
  if (custom) title(ctx, custom.main, custom.sub)
  else {
    ctx.font = 'bold 14px Arial'
    ctx.letterSpacing = '2.3px'
    ctx.fillText('INTERTIDAL', 26, 35)
    ctx.font = '9px Arial'
    ctx.letterSpacing = '1.92px'
    ctx.fillText('COASTAL TIDEPOOL · PROCEDURAL THREE.JS', 26, 49)
  }
  const U = Object.fromEntries(
    Object.entries({
      t: 0,
      hits,
      day: 0,
      dusk: 0,
      twilight: 0,
      line: 0,
      macro: 0,
      low: 0,
      focus: 6,
      aspect: 1.6,
      lens: 4.5 / focal,
      occlusion: shadow.depthTexture,
      lightVP: new T.Matrix4(),
      land: land.tex,
      photons: photons.texture,
      noiseMap: noise,
      caption: new T.CanvasTexture(text),
      colorTex: color.texture,
      zTex: color.depthTexture,
      imageTex: composed.texture,
      eye: cam.position,
      forward: new T.Vector3(),
      right: new T.Vector3(),
      up: new T.Vector3(),
      size: new T.Vector2()
    }).map(([k, value]) => [k, { value }])
  )
  function mat(v, f, extra = {}) {
    return new T.ShaderMaterial({
      vertexShader: creek30Def + vertex + v,
      fragmentShader: creek30Def + common + f,
      uniforms: { ...U, ...extra },
      side: T.DoubleSide
    })
  }
  const terrainMesh = new T.Mesh(
    new T.PlaneGeometry(14, 10, 466, 333),
    mat(shaderFlag + groundV, shaderFlag + groundF)
  )
  terrainMesh.frustumCulled = false
  world.add(terrainMesh)
  const plants = custom ? custom.decorate(world, mat, land, hits) : populate(world, mat, land),
    fish = custom ? null : details(world, mat, land),
    events = splash(world, mat)
  const casters = []
  world.traverse((mesh) => {
    if (!mesh.isMesh) return
    const m = mesh.material
    const depth = new T.ShaderMaterial({
      vertexShader: m.vertexShader,
      fragmentShader: 'void main(){gl_FragColor=vec4(0.);}',
      side: T.DoubleSide,
      uniforms: m.uniforms
    })
    casters.push([mesh, m, depth])
  })
  const lightMesh = new T.Mesh(new T.PlaneGeometry(1, 1, 286, 286), mat(photonV, photonF))
  lightMesh.material.blending = T.AdditiveBlending
  lightMesh.material.depthTest = false
  const screen = new T.PlaneGeometry(2, 2)
  const surface = new T.Mesh(screen, mat(quad, shaderFlag + water)),
    out = new T.Mesh(screen, mat(quad, finish))
  function draw(t, free = null) {
    const [x, z, d, az, el] = free || pose(t)
    cam.position.set(
      x + d * Math.cos(el) * Math.sin(az),
      d * Math.sin(el),
      z + d * Math.cos(el) * Math.cos(az)
    )
    cam.lookAt(x, 0, z)
    cam.updateMatrixWorld()
    U.forward.value.setFromMatrixColumn(cam.matrixWorld, 2).negate()
    U.up.value.setFromMatrixColumn(cam.matrixWorld, 1)
    U.right.value.setFromMatrixColumn(cam.matrixWorld, 0)
    const macro = ease(4.74, 3.22, d),
      low = ease(0.6, 0.28, el)
    U.t.value = t
    U.macro.value = macro
    U.low.value = low
    U.focus.value = d - 0.22 * macro - (custom ? 2.63 : 2.13) * low
    if (extendedBay) bayLighting(t, U)
    else if (extendedCreek) {
      creekLighting(t, U)
      syncLeafHits(t, hits)
    } else {
      U.day.value = ease(17.1, 17.62, t) * (1 - ease(18.42, 18.73, t))
      U.dusk.value = ease(18.37, 18.83, t)
    }
    U.line.value = free ? 0 : 1 - ease(0.61, 1.55, t)
    plants(t, U.line.value, hits[5])
    fish?.(t)
    events(t)
    renderer.setRenderTarget(photons)
    renderer.render(lightMesh, dummy)
    lamp.position
      .set(-0.61, 0.87, -0.45)
      .lerp(new T.Vector3(0.54, 0.88, -0.4), U.day.value)
      .normalize()
      .multiplyScalar(10)
    lamp.lookAt(0, 0, 0)
    lamp.updateMatrixWorld()
    U.lightVP.value.multiplyMatrices(lamp.projectionMatrix, lamp.matrixWorldInverse)
    for (const [mesh, m, depth] of casters) mesh.material = depth
    renderer.setRenderTarget(shadow)
    renderer.render(world, lamp)
    for (const [mesh, m] of casters) mesh.material = m
    renderer.setRenderTarget(color)
    renderer.render(world, cam)
    renderer.setRenderTarget(composed)
    renderer.render(surface, dummy)
    renderer.setRenderTarget(null)
    renderer.render(out, dummy)
  }
  function resize(w, h) {
    renderer.setSize(w, h, false)
    color.setSize(w, h)
    composed.setSize(w, h)
    U.size.value.set(w, h)
    U.aspect.value = cam.aspect = w / h
    cam.fov = (360 / Math.PI) * Math.atan(U.lens.value * 0.5)
    cam.updateProjectionMatrix()
  }
  const gl = renderer.getContext(),
    ext = gl.getExtension('WEBGL_debug_renderer_info')
  window.pool = {
    draw,
    resize,
    pose,
    seconds: __SECONDS__,
    device: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'WebGL 2',
    frame(i) {
      draw(i / 30)
      return canvas.toDataURL('image/jpeg', 0.985).split(',')[1]
    }
  }
  if (location.hash === '#capture') {
    resize(1440, 900)
    draw(2)
    return
  }
  controls(draw, resize, pose, land.height, (x, y, t) => {
    if (t === undefined) {
      hits[5].w = 0
      return
    }
    const trace = new T.Raycaster()
    trace.setFromCamera(new T.Vector2(2 * x - 1, 1 - 2 * y), cam)
    const q = trace.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -0.835), new T.Vector3())
    if (q && land.height(q.x, q.z) < 0.835) hits[5].set(q.x, q.z, t, 1.13)
  })
}
try {
  start()
} catch (e) {
  document.querySelector('output').textContent = '潮池加载失败 · ' + e.message
  throw e
}
