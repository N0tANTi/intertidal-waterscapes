import * as T from 'three'
import { marineV, patch } from './marine.js'
import { n, rng, ease } from './land.js'
import { extendedCreek, leafDrops } from './creek-cut.js'
import { dragonfly } from './dragonfly.js'
const { sin, cos, PI, abs } = Math
const painted = `
uniform float kind,seed;
varying vec3 P,N,A;varying vec2 st;
void main(){
 vec3 nn=normalize(N);vec3 eye=normalize(cameraPosition-P);
 if(dot(eye,nn)<0.)nn=-nn;
 float d=max(.0,dot(nn,sun()));
 float spec=pow(max(.0,dot(nn,normalize(eye+sun()))),23.);
 float f=fb(P.xz*25.);
 vec3 color;
 if(kind==0.){
   float crown=.2*nn.y+.484*f+.415*n(P.xz*118.)+.214*n(P.xz*435.);
   float moss=smoothstep(.492,.712,crown);
   float stone=abs(.5-fb(P.xy*12.+5.*P.z));
   color=(.051+stone*.52)*vec3(.88,.982,1.173)+.112*band(stone-.064,0.,.018);
   color=mix(color,vec3(.394,.576,.084)*(.31+.921*crown)*(.543+n(P.xz*278.)),moss);
   spec*=.88-.77*moss;
 }else if(kind==1.){
   float u=abs(fract(st.x*7.)-.5);
   float midrib=band(u*st.y,.0,.012);
   float smallribs=band(fract(12.*length(A.xz)-u*1.526)-.5,0.,.152);
   float dry=smoothstep(.84,.99,st.y);
   float sunset=.61*fb(A.xz*5.+seed)+.31*dry+.188*smallribs;
   color=mix(vec3(.593,.024,.017),vec3(1.,.398,.015),sunset);
   if(seed>1.)color+=vec3(.116,.291,.023);
   color+=vec3(.362,.258,.079)*midrib+.1*(n(A.xz*148.)-.5);
   #ifdef CREEK30
   float trans=pow(max(0.,dot(-eye,sun())),2.5)*(.35+.65*dusk);
   color+=vec3(.92,.32,.04)*trans*(1.-twilight*.55);
   #endif
   spec*=.34;
 }else color=vec3(.536,.197,.04);
 color*= (.44+.597*d+.375*glow(P)+.24*day)*(.55+.45*visible(P));
 color+=spec*.277*warm();
 gl_FragColor=vec4(mix(color,kind==0.?ink(st)*.51:ink(st),line),1.);
}`
function maple() {
  return patch(420, 14, (u, v) => {
    const a = (u - 0.5) * 4.57
    const center = abs(((u * 7) % 1) - 0.5)
    const outer = (0.42 + 0.565 * (1 - 2 * center) ** 1.392) * (0.62 + 0.38 * cos(a))
    const tooth = 0.031 * (((center * 19) % 1) - 0.49)
    const length = v * Math.max(0, outer + tooth + 0.041 * cos(a * 3))
    return [sin(a) * length, 0.102 * length ** 2 - 0.018 * length * cos(u * 14 * PI), cos(a) * length]
  })
}
const plantV = `
attribute float species; varying float typ;
varying vec3 P,N;varying vec2 st;
void main(){
  st=uv;N=normal;P=position;typ=species;
  P.x+=st.y*st.y*(species<.5?.079:.002)*sin(t*1.933+P.z*2.48+P.y*1.683);
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`
const plantF = `
varying float typ; varying vec3 P,N;varying vec2 st;
void main(){
 float d=abs(dot(normalize(N),sun()));
 vec3 color=mix(vec3(.083,.246,.106),typ<.5?vec3(.55,.715,.14):vec3(.527,.632,.034),.185+.6*st.y);
 color*=.582+.34*d+.12*band(st.x-.47,.0,.08)+.379*glow(P)+.188*n(P.xz*287.);
 color*=.58+.42*visible(P);
 gl_FragColor=vec4(mix(color,vec3(.187,.292,.284),line),1.);
}`
function weeds(world, mat, height, rand, roof) {
  const positions = [],
    uv = [],
    idx = [],
    species = []
  function blade(x, y, z, h, w, type) {
    const a = rand() * PI * 2,
      bend = 0.241 + 0.636 * rand(),
      n = type ? 3 : 13
    for (let j = 0; j <= n; j++) {
      const t = j / n,
        tip = Math.max(0.018, 1 - t ** 2)
      const path = t * h * (0.34 + 0.64 * t) ** 2 * bend
      for (let i = -1; i <= 1; i++) {
        const d = w * i * tip
        const p = positions.length / 3
        positions.push(
          x + path * sin(a) - d * cos(a),
          y + h * (1.37 * t - 0.586 * t * t) - 0.22 * d * sin(a + 6 * t) + 0.39 * abs(d),
          z + path * cos(a) + d * sin(a)
        )
        uv.push(0.5 + 0.5 * i, t)
        species.push(type)
        if (j && i >= 0) idx.push(p, p - 1, p - 3, p - 1, p - 4, p - 3)
      }
    }
  }
  for (const [x, z, len] of [
    [-1.4, 0.49, 0.486],
    [-1.04, 0.166, 0.424],
    [-2.349, -0.1, 0.79],
    [-0.377, -1.565, 0.586],
    [0.672, -1.382, 0.734],
    [2.64, -0.475, 0.724],
    [2.481, 1.402, 0.518],
    [1.967, 1.624, 0.67],
    [-0.285, 2.019, 0.383],
    [-1.816, 1.951, 0.469]
  ]) {
    for (let j = 0; j < 60; j++) {
      const a = rand() * PI * 2,
        r = 0.14 * rand(),
        xx = x + r * cos(a),
        zz = z + r * sin(a)
      blade(xx, height(xx, zz) - 0.013, zz, len * (0.327 + 0.881 * rand()), 0.009 + 0.015 * rand(), 0)
    }
  }
  for (let i = 0; i < 1030; i++) {
    const x = rand() * 7 - 3.5,
      z = rand() * 4.76 - 2.38,
      y = height(x, z)
    if (y < 0.151 || n(x * 3, z * 3) < -0.4) continue
    for (let j = 0; j < 25; j++) {
      const xx = x + (rand() - 0.5) * 0.1,
        zz = z + (rand() - 0.5) * 0.081
      blade(xx, height(xx, zz) - 0.016, zz, 0.021 + 0.068 * rand(), 0.004, 1)
    }
  }
  // Short moss filaments follow the actual surface of the overhanging rock.
  for (let j = 0; j < 2800; j++) {
    const [x, y, z] = roof(rand(), 0.09 + rand() * 0.309)
    if (n(x * 9, z * 9) > -0.11) blade(x, y - 0.004, z, 0.01 + 0.028 * rand(), 0.0026, 1)
  }
  const g = new T.BufferGeometry()
  for (const [name, v, d] of [
    ['position', positions, 3],
    ['uv', uv, 2],
    ['species', species, 1]
  ])
    g.setAttribute(name, new T.Float32BufferAttribute(v, d))
  g.setIndex(idx)
  g.computeVertexNormals()
  world.add(new T.Mesh(g, mat(plantV, plantF)))
}
export function foliage(scene, mat, { height }) {
  const rand = rng(22)
  const surface = (k, s = 0) => mat(marineV, painted, { kind: { value: k }, seed: { value: s } })
  const roof = (u, v) => {
    const a = u * 2 * PI,
      b = v * PI,
      r = sin(b) * (1 + 0.076 * sin(3 * a) + 0.037 * sin(7 * a))
    const x = -1.864 + 0.538 * r * cos(a),
      z = 1.133 + 0.421 * r * sin(a)
    const y =
      0.436 + 0.139 * cos(b) + 0.026 * n(x * 8, z * 8) + 0.145 * (x + 1.855) - 0.47 * Math.max(0, -x - 1.958)
    return [x, y, z]
  }
  scene.add(new T.Mesh(patch(86, 45, roof), surface(0)))
  weeds(scene, mat, height, rand, roof)
  const leaf = maple()
  const stem = patch(18, 7, (u, v) => [
    0.019 * sin(PI * 2 * v) + 0.068 * u * u,
    0.02 * cos(PI * 2 * v) - 0.011 * u,
    -0.599 * u
  ])
  const leaves = [
    [-2.001, 0.038, 0.261],
    [-2.52, -0.245, 0.184],
    [-0.777, -0.968, 0.211],
    [1.062, -0.891, 0.234],
    [1.32, -0.655, 0.158],
    [2.891, -0.666, 0.297],
    [2.654, -0.05, 0.117],
    [2.233, 1.481, 0.211],
    [1.124, 1.972, 0.258],
    [0.946, 1.73, 0.174],
    [0.445, 2.277, 0.248],
    [-1.553, 2.197, 0.151],
    [-2.196, 1.696, 0.207],
    [-1.867, 1.102, 0.202, 0.599]
  ]
  const stemMat = surface(2)
  const motions = leaves.map(([x, z, s, fixed], j) => {
    const leafGroup = new T.Group()
    scene.add(leafGroup)
    leafGroup.add(new T.Mesh(leaf, surface(1, j % 3)), new T.Mesh(stem, stemMat))
    leafGroup.scale.setScalar(s)
    const a = rand() * 6.28
    return (t) => {
      const u = t * 0.639 + a
      leafGroup.rotation.set(0.021 * sin(u * 2), a + (fixed ? 0 : 0.372 * sin(u)), 0.023 * cos(u))
      if (fixed) {
        leafGroup.rotateOnWorldAxis(new T.Vector3(0, 0, 1), 0.145)
        leafGroup.position.set(x, fixed + 0.005, z)
        return
      }
      leafGroup.position.set(x + 0.096 * sin(u), 0.845 + 0.004 * sin(t * 1.85 + a), z + 0.071 * cos(u))
    }
  })
  if (extendedCreek) {
    // Airborne falling maple leaves that spiral down and touch water to trigger ripples.
    for (let idx = 0; idx < leafDrops.length; idx++) {
      const [lx, lz, landT, sc, sd, , dir, fallDur] = leafDrops[idx]
      const leafGroup = new T.Group()
      scene.add(leafGroup)
      leafGroup.add(new T.Mesh(leaf, surface(1, sd)), new T.Mesh(stem, stemMat))
      leafGroup.scale.setScalar(sc)
      const baseYaw = rand() * 6.28
      motions.push((t) => {
        const startT = landT - fallDur
        if (t < startT) {
          leafGroup.visible = false
          return
        }
        leafGroup.visible = true
        if (t < landT) {
          const p = (t - startT) / fallDur
          const rem = 1 - p
          // Smooth aerodynamic descent: gentle slow-down right before kissing the water.
          const y = 0.845 + 2.55 * rem ** 1.42 + 0.08 * sin(p * PI * 4.5) * rem
          const swayR = (0.48 * rem + 0.06) * Math.sqrt(rem)
          const spiral = p * PI * 3.1 * dir + idx * 1.37
          const px = lx + swayR * cos(spiral) + 0.18 * rem * dir
          const pz = lz + swayR * 0.72 * sin(spiral) - 0.14 * rem
          leafGroup.position.set(px, y, pz)
          const flutter = 0.62 * rem + 0.08
          leafGroup.rotation.set(
            flutter * sin(p * PI * 5.2 + idx),
            baseYaw + p * PI * 2.4 * dir,
            flutter * 0.85 * cos(p * PI * 4.4 + idx * 0.7)
          )
        } else {
          const dt = t - landT
          const settle = 1 - ease(0, 0.75, dt)
          const drift = ease(0, 1.4, dt) * dt
          const u = t * 0.58 + baseYaw
          leafGroup.position.set(
            lx + 0.032 * drift * dir + 0.055 * sin(u) * ease(0, 1.2, dt),
            0.845 + 0.004 * sin(t * 2.1 + idx) - 0.014 * Math.exp(-dt * 4.5) * sin(dt * 11),
            lz + 0.024 * drift + 0.042 * cos(u) * ease(0, 1.2, dt)
          )
          leafGroup.rotation.set(
            0.09 * settle * sin(dt * 8) + 0.022 * sin(u * 2),
            baseYaw + PI * 2.4 * dir + 0.28 * sin(u * 0.8),
            0.08 * settle * cos(dt * 7) + 0.02 * cos(u)
          )
        }
      })
    }
    // Underwater suspended silt/organic motes + rising glassy micro-bubbles.
    const count = 300
    const pos = new Float32Array(count * 3)
    const meta = new Float32Array(count * 4) // [phase, size, isBubble, floorY]
    for (let i = 0; i < count; i++) {
      const isBubble = i >= 236 ? 1 : 0
      let x, z
      if (isBubble) {
        // Cluster rising micro-bubbles near the mossy shelf, shrimp, and aquatic weed tufts.
        const anchors = [
          [-1.32, 1.12, 0.55],
          [-0.92, 1.18, 0.42],
          [-1.04, 0.18, 0.35],
          [0.65, -0.95, 0.55],
          [0.25, 0.45, 0.85]
        ]
        const [ax, az, spread] = anchors[i % anchors.length]
        const ang = rand() * 6.283
        const rad = Math.sqrt(rand()) * spread
        x = ax + cos(ang) * rad
        z = az + sin(ang) * rad
      } else {
        x = (rand() - 0.5) * 6.4
        z = (rand() - 0.5) * 4.4
      }
      const floorY = height(x, z)
      const safeFloor = Math.min(0.68, floorY + 0.05)
      const y = safeFloor + rand() * Math.max(0.08, 0.8 - safeFloor)
      pos[i * 3] = x
      pos[i * 3 + 1] = y
      pos[i * 3 + 2] = z
      meta[i * 4] = rand() * 6.283
      meta[i * 4 + 1] = isBubble ? 0.55 + rand() * 0.95 : 0.38 + rand() * 0.72
      meta[i * 4 + 2] = isBubble
      meta[i * 4 + 3] = safeFloor
    }
    const pGeo = new T.BufferGeometry()
    pGeo.setAttribute('position', new T.BufferAttribute(pos, 3))
    pGeo.setAttribute('meta', new T.BufferAttribute(meta, 4))
    const pMat = mat(
      `
attribute vec4 meta;
varying vec3 P;
varying float vBubble,vAlpha,vPhase;
void main(){
  float phase=meta.x,sz=meta.y,bub=meta.z,floorY=meta.w;
  vec3 p=position;
  float waterTop=.815;
  float span=max(.08,waterTop-floorY);
  if(bub>.5){
    // Rising glassy stream bubbles with gentle helical wobble.
    float cycle=fract((p.y-floorY)/span+t*(.095+.045*sin(phase)));
    p.y=floorY+cycle*span;
    p.x+=.038*sin(t*2.4+phase+cycle*5.5);
    p.z+=.034*cos(t*2.1+phase*1.3+cycle*4.8);
    vAlpha=smoothstep(0.,.14,cycle)*(1.-smoothstep(.84,1.,cycle));
  }else{
    // Suspended underwater micro-motes gently drifting with current.
    p.x+=.16*sin(t*.31+phase)+.06*cos(t*.67+phase*1.7);
    p.z+=.12*cos(t*.27+phase*1.2)+.045*sin(t*.53+phase);
    p.y=clamp(p.y+.045*sin(t*.48+phase*1.4),floorY+.02,waterTop-.03);
    vAlpha=smoothstep(floorY,floorY+.08,p.y)*(1.-smoothstep(waterTop-.09,waterTop,p.y));
  }
  P=p;vBubble=bub;vPhase=phase;
  vec4 mv=viewMatrix*vec4(p,1.);
  float dist=max(.6,-mv.z);
  float px=(bub>.5?22.:16.)*sz/dist;
  gl_PointSize=clamp(px,2.,16.);
  gl_Position=projectionMatrix*mv;
}`,
      `
varying vec3 P;
varying float vBubble,vAlpha,vPhase;
void main(){
  if(line>.95||P.y>.825)discard;
  vec2 c=gl_PointCoord*2.-1.;
  float r=length(c);
  if(r>1.)discard;
  vec3 caus=glow(P);
  float shimmer=.65+.35*sin(t*3.1+vPhase*3.);
  vec3 col;
  float a;
  if(vBubble>.5){
    // Translucent glassy micro-bubble with crisp rim and specular highlight dot.
    float rim=smoothstep(.45,.92,r)*(1.-smoothstep(.88,1.,r));
    float spec=exp(-dot(c-vec2(-.32,-.34),c-vec2(-.32,-.34))*18.);
    float core=(1.-r*r)*.18;
    col=mix(vec3(.58,.86,.84),vec3(1.,.97,.90),spec)+caus*.65;
    col*=mix(vec3(1.),vec3(1.12,.92,.76),dusk)*(1.-twilight*.28);
    a=(rim*.58+spec*.88+core)*vAlpha*.72;
  }else{
    // Soft sun-catching underwater dust mote.
    float soft=pow(1.-r*r,2.2);
    vec3 lit=vec3(.52,.66,.56)*.38+caus*(.85+.45*shimmer)+warm()*(.14+.16*dusk);
    col=lit*(1.-twilight*.35);
    a=soft*vAlpha*(.22+.32*clamp(length(caus),0.,1.))*shimmer;
  }
  a*=1.-line;
  if(a<.01)discard;
  gl_FragColor=vec4(col,a);
}`
    )
    pMat.transparent = true
    pMat.depthWrite = false
    pMat.depthTest = true
    const points = new T.Points(pGeo, pMat)
    points.frustumCulled = false
    scene.add(points)

    // Choreographed emerald-cyan damselfly gliding, tapping water, and perching on a maple leaf.
    motions.push(dragonfly(scene, mat))

    // Delicate warm twilight fireflies (and subtle golden-hour forest dust motes) floating above the water.
    const fCount = 26
    const fPos = new Float32Array(fCount * 3)
    const fMeta = new Float32Array(fCount * 4) // [phase, pulseRate, radius, isDuskMote]
    for (let i = 0; i < fCount; i++) {
      const ang = rand() * 6.283
      const rad = 0.55 + rand() * 2.85
      fPos[i * 3] = cos(ang) * rad * 1.15
      fPos[i * 3 + 1] = 0.96 + rand() * 1.05
      fPos[i * 3 + 2] = sin(ang) * rad * 0.85
      fMeta[i * 4] = rand() * 6.283
      fMeta[i * 4 + 1] = 1.65 + rand() * 1.85
      fMeta[i * 4 + 2] = 0.75 + rand() * 0.85
      fMeta[i * 4 + 3] = i < 6 ? 1 : 0
    }
    const fGeo = new T.BufferGeometry()
    fGeo.setAttribute('position', new T.BufferAttribute(fPos, 3))
    fGeo.setAttribute('fmeta', new T.BufferAttribute(fMeta, 4))
    const fMat = mat(
      `
attribute vec4 fmeta;
varying float vPulse,vMote;
void main(){
  float ph=fmeta.x,rate=fmeta.y,sz=fmeta.z,mote=fmeta.w;
  vec3 p=position;
  p.x+=.34*sin(t*.42+ph)+.14*cos(t*.87+ph*1.4);
  p.z+=.28*cos(t*.37+ph*1.2)+.11*sin(t*.74+ph);
  p.y=max(.93,p.y+.18*sin(t*.65+ph*1.7));
  float breathe=pow(.5+.5*sin(t*rate+ph),2.2);
  vPulse=breathe;vMote=mote;
  vec4 mv=viewMatrix*vec4(p,1.);
  float dist=max(.8,-mv.z);
  float vis=mote>.5?smoothstep(19.5,22.5,t)*(1.-twilight*.35):smoothstep(.05,.62,twilight);
  float px=(mote>.5?46.:115.)*sz*(.68+.52*breathe)*vis/dist;
  gl_PointSize=clamp(px,0.,48.);
  gl_Position=projectionMatrix*mv;
}`,
      `
varying float vPulse,vMote;
void main(){
  if(line>.9)discard;
  float vis=vMote>.5?smoothstep(19.5,22.5,t)*(1.-twilight*.35):smoothstep(.05,.62,twilight);
  if(vis<.01)discard;
  vec2 c=gl_PointCoord*2.-1.;
  float r=length(c);
  if(r>1.)discard;
  float core=exp(-r*r*15.);
  float halo=pow(1.-r,2.3)*.65;
  vec3 col=vMote>.5
    ?mix(vec3(1.1,.82,.42),vec3(1.5,1.42,1.15),core)
    :mix(vec3(1.18,.96,.24),vec3(1.9,1.85,1.35),core);
  float a=(core*1.15+halo)*(.38+.62*vPulse)*vis*(vMote>.5?.48:1.)*(1.-line);
  if(a<.01)discard;
  gl_FragColor=vec4(col*a,a);
}`
    )
    fMat.transparent = true
    fMat.depthWrite = false
    fMat.depthTest = true
    fMat.blending = T.AdditiveBlending
    const fireflies = new T.Points(fGeo, fMat)
    fireflies.frustumCulled = false
    scene.add(fireflies)
  }
  return (t) => motions.forEach((fn) => fn(t))
}
