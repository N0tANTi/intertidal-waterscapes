import * as T from 'three'
import { ease } from './land.js'
const { sin, cos, PI, abs } = Math
const V = `
attribute float zone;
uniform float seed,koi;
varying vec3 P,N,Q;varying vec2 st;varying float k;
void main(){
 k=zone;st=uv;Q=position;
 vec3 p=position;
 float phase=t*mix(11.,6.91,koi)+seed;
 float w=max(.0,.59-p.x);
 float a=phase+3.72*p.x;
 float bend=mix(.096,.138,koi)*w*w;
 float slope=bend*(3.72*cos(a)-2.*sin(a)/max(.01,w));
 p.z+=bend*sin(a);p.x+=bend*.27;
 if(zone==2.){
   p.x+=.068*sin(phase)*st.y;
   p.y+=.085*cos(phase)*st.y;
 }
 N=mat3(modelMatrix)*vec3(normal.x-slope*normal.z,normal.yz);
 P=(modelMatrix*vec4(p,1.)).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`
const F = `
uniform float seed,koi;
varying vec3 P,N,Q;varying vec2 st;varying float k;
void main(){
 vec3 nn=normalize(N),v=normalize(cameraPosition-P);
 if(dot(nn,v)<0.)nn=-nn;
 float key=max(0.,dot(nn,sun()));
 float fres=1.-abs(dot(nn,v));
 float gloss=pow(max(0.,dot(nn,normalize(v+sun()))),30.);
 vec3 inkBlue=vec3(.024,.031,.057),milk=vec3(1.,.925,.80),amber=vec3(1.,.697,.052);
 vec3 col;
 vec2 scales=vec2(Q.x*47.,atan(Q.y,Q.z)*4.7);
 float edge=sin((scales.x+.24*cos(scales.y*TAU))*TAU);
 if(koi>0.){
   vec2 s=(Q.xz+.134*Q.y)*vec2(4.8,4.1)+vec2(seed*15.,seed*.7);
   float pattern=fb(s)+.075*n(s*21.)+.113*Q.y;
   vec3 copper=mix(vec3(.827,.065,.016),vec3(1.,.337,.023),n(s*6.));
   col=mix(milk,copper,smoothstep(.505,.539,pattern));
   if(seed==1.||seed==4.)col=mix(col,inkBlue,smoothstep(.615,.66,fb(s*1.39-32.)));
   if(seed==2.)col=mix(amber,milk,.244+.64*smoothstep(.46,.71,pattern));
   if(seed==3.)col=mix(milk,copper,1.-smoothstep(.115,.154,length(Q.xz-vec2(.424,0.))+.014*n(s*9.)));
   if(k>.5)col=mix(col,milk,.83);
   if(k>2.5)col=milk;
   col+=edge*.049*(1.-smoothstep(.37,.46,Q.x))+.062*n(s*43.);
 }else{
   float flank=Q.x+.17*Q.y;
   col=mix(vec3(1.,.515,.015),amber,smoothstep(-.31,.16,Q.y));
   if(mod(seed,3.)<1.5){
     col=mix(col,milk,band(flank-.065,.266,.352));
     float bars=sin((Q.x+abs(Q.y)*.69)*84.);
     col*=1.-.31*smoothstep(.65,.995,bars)*band(flank-.05,.19,.246);
   }else{
     col+=vec3(.02,.215,.056)*smoothstep(.36,.86,sin(flank*77.));
   }
   col=mix(col,inkBlue,band(Q.x+.19*Q.y-.414,.043,.068));
   col=mix(col,inkBlue,band(Q.x+.48,.018,.052));
   if(k==1.&&Q.x>-.58)col=mix(col,amber,.67);
   if(length(Q.xy-vec2(-.316,.285))<.073)col=inkBlue;
   if(k==1.&&Q.x<-.58)col=mix(amber,milk,band(st.y-.78,.003,.12));
   col+=.036*edge;
 }
 if(k==1.||k==2.){
  float rays=pow(abs(cos(st.x*43.)),5.);
  col*=(.77+.27*rays+.16*st.y);
  col=mix(col,vec3(.172,.385,.422),koi*(.38-.24*rays));
 }
 if(k==4.)col=vec3(.019,.017,.024)+.209*pow(fres,.76);
 float light=.48+.359*key+.253*max(0.,nn.y)+.265*day;
 vec3 paint=col*(light+glow(P)*.283)+vec3(.67,.79,.73)*gloss+vec3(.11,.136,.117)*fres;
 if(k==4.)paint+=.7*pow(max(0.,dot(nn,normalize(v+vec3(.74,.1,.5)))),18.);
 gl_FragColor=vec4(mix(paint,ink(st),line),1.);
}`
function model(koi) {
  const p = [],
    index = [],
    uv = [],
    zone = []
  function grid(n, m, k, fn) {
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= m; j++) {
        const h = zone.length
        p.push(...fn(i / n, j / m))
        uv.push(i / n, j / m)
        zone.push(k)
        if (i && j) index.push(h, h - 1, h - 1 - m, h - 1, h - 2 - m, h - 1 - m)
      }
  }
  const length = koi ? 1.36 : 1.12,
    center = koi ? 0.661 : 0.52
  function section(u) {
    const hump = Math.max(0, sin(u * PI))
    const r = koi ? 0.217 * hump ** 0.48 * (0.36 + 1.011 * u) : 0.445 * hump ** 0.741
    const height = r + 0.054 * (1 - u) ** 2
    return [length * u - center, height, (koi ? 0.878 : 0.373) * height]
  }
  grid(54, 30, 0, (u, v) => {
    const [x, h, w] = section(u)
    return [x, h * cos(v * PI * 2), w * sin(v * PI * 2)]
  })
  // Fanned caudal fin with longer trailing tips.
  grid(38, 10, 1, (u, v) => {
    const q = 2 * u - 1,
      reach = koi ? 0.36 + 0.194 * abs(q) ** 1.68 : 0.301 - 0.079 * q * q
    return [
      -center + 0.04 - reach * v,
      q * (0.067 + (koi ? 0.23 : 0.174) * v),
      0.021 * sin(8 * u) * v + 0.012 * cos(u * PI * 27) * v
    ]
  })
  for (const s of [-1, 1]) {
    grid(33, 8, 1, (u, v) => {
      const [x, h] = section((s < 0 ? 0.104 : 0.124) + u * (s < 0 ? 0.33 : 0.615))
      const r = koi
        ? 0.148 * sin(PI * u) ** 0.77
        : 0.166 * sin(PI * u) ** 0.57 + 0.156 * Math.exp(-((u - 0.21) ** 2) / 0.025)
      return [x - 0.134 * v, s * (h * 0.964 + r * v), 0.025 * sin(PI * v) * sin(9 * u)]
    })
    grid(21, 7, 2, (u, v) => {
      const r = sin(u * PI) ** 0.68
      return [
        0.236 - 0.09 * u - (0.2 + 0.145 * u) * r * v,
        -0.035 - 0.128 * u - 0.041 * v,
        s * ((koi ? 0.141 : 0.105) + r * v * (koi ? 0.227 : 0.146))
      ]
    })
    const x = koi ? 0.541 : 0.402,
      [, h, w] = section((x + center) / length)
    const sz = koi ? 0.038 : 0.049
    grid(16, 14, 4, (u, v) => [
      x + sz * cos(2 * PI * u) * sin(PI * v),
      h * 0.304 + sz * cos(PI * v),
      s * (w * 0.924 + 0.62 * sz * sin(2 * PI * u) * sin(PI * v))
    ])
    if (koi)
      grid(16, 5, 3, (u, v) => [
        0.646 - 0.094 * u * u,
        0.003 * cos(PI * 2 * v) - 0.029 - 0.05 * u,
        s * (0.059 + 0.101 * u + 0.006 * sin(v * 2 * PI))
      ])
  }
  // Projecting snout distinguishes the butterflyfish silhouette.
  if (!koi)
    grid(12, 10, 0, (u, v) => {
      const r = 0.096 - 0.073 * u
      return [0.536 + 0.199 * u, -0.015 + r * sin(2 * PI * v), r * 0.66 * cos(2 * PI * v)]
    })
  const g = new T.BufferGeometry()
  for (const [name, a, d] of [
    ['position', p, 3],
    ['uv', uv, 2],
    ['zone', zone, 1]
  ])
    g.setAttribute(name, new T.Float32BufferAttribute(a, d))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
export function fishSchool(world, mat, koi, height, hits) {
  const geo = model(koi)
  const scales = koi ? [0.717, 0.568, 0.39, 0.48, 0.412] : [0.301, 0.35, 0.251, 0.273, 0.337, 0.216, 0.278]
  const motions = scales.map((size, i) => {
    const mesh = new T.Mesh(geo, mat(V, F, { koi: { value: +koi }, seed: { value: i } }))
    world.add(mesh)
    mesh.scale.setScalar(size)
    function trajectory(t) {
      let x, z, y
      if (koi) {
        const u = (2 * PI * t) / 14.5 + [0.18, 1.19, 2.01, 3.79, 4.62][i]
        x = 0.49 + (1.791 + 0.061 * i) * cos(u) + 0.132 * sin(2.68 * u + i)
        z = -0.227 + (1.065 + 0.076 * sin(i * 4.83)) * sin(u) + 0.209 * x
        y = 0.349 + 0.089 * sin(t * 0.729 + i)
      } else {
        const a =
          (t - 13.41) * 0.578 +
          [-0.54, -0.14, 0.156, 0.423, 0.715, 2.66, 3.24][i] +
          0.072 * sin(t * 1.529 + i)
        x = 0.457 + 1.925 * sin(a) + 0.137 * sin(i * 12.2 + t * 0.52)
        z = 0.075 - 0.719 * cos(a) + 0.203 * sin(t * 0.89 + i * 3.96)
        y = 0.404 + 0.109 * sin(t * 1.39 + i * 4.12)
      }
      // Pass behind the featured animal even as the camera pushes in.
      z -= Math.exp(-((x + 1) ** 2) / 0.684) * 0.56 * ease(-0.64, 0.658, z)
      const h = hits[5],
        elapsed = t - h.z
      if (h.w && elapsed > 0 && elapsed < 1.48) {
        const dx = x - h.x,
          dz = z - h.y
        const k =
          ease(0, 0.38, elapsed) * (1 - ease(0.49, 1.48, elapsed)) * 0.384 * Math.exp(-dx * dx - dz * dz)
        x += dx * k
        z += dz * k
      }
      return new T.Vector3(x, Math.min(0.58, Math.max(y, height(x, z) + 0.22)), z)
    }
    return (t) => {
      mesh.position.copy(trajectory(t))
      const d = trajectory(t + 0.112)
        .sub(trajectory(t - 0.112))
        .normalize()
      const bank = (koi ? 0.165 : 0.321) * sin(t * 2.61 + i * 3.1)
      mesh.rotation.set(bank, Math.atan2(-d.z, d.x), 0.41 * Math.asin(d.y), 'YXZ')
    }
  })
  return (t) => motions.forEach((fn) => fn(t))
}
