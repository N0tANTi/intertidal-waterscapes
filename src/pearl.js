import * as T from 'three'
import { patch, marineV } from './marine.js'
import { ease, rng } from './land.js'
import { extendedBay } from './bay-cut.js'
const { cos, sin, PI } = Math

const surface = `
uniform float layer,openAngle;
varying vec3 P,N,A;varying vec2 st;
void main(){
 vec3 eye=normalize(cameraPosition-P),nn=normalize(N);
 if(dot(eye,nn)<0.)nn=-nn;
 vec3 r=reflect(-eye,nn);
 float fill=max(0.,dot(nn,normalize(vec3(.55,.873,.32))));
 float side=max(0.,dot(nn,sun())),sh=visible(P);
 float gloss=pow(max(0.,dot(r,normalize(vec3(-.38,.876,.39)))),44.);
 float grazing=1.-abs(dot(eye,nn));
 float flute=.5+.5*cos(st.x*TAU*22.);
 float cloud=fb(st*24.);
 float nacre=3.43*r.x-2.8*r.z+st.y*2.74+4.82*grazing+1.21*cloud;
 vec3 opal=.5+.5*cos(nacre+vec3(0,2.51,4.47));
 vec3 color;
 if(layer==2.){
    // Reflection of the luminous valves, the sky and two sharp highlights.
    float halo=pow(1.-abs(dot(nn,eye)),.74);
    vec3 glaze=.5+.5*cos(vec3(0,2.02,4.30)+3.*r.z+halo*4.+fb(st*18.)*.44);
    float sheen=.568+.114*fill+.21*side+.174*r.y+.033*fb(st*9.);
    color=vec3(1.01,.89,.79)*sheen+.105*glaze+vec3(.14,.042,.06)*halo;
    color+=vec3(1.,.97,.67)*gloss*.447+vec3(.71,.57,.36)*pow(max(0.,dot(r,sun())),93.);
    color+=vec3(.12,.18,.19)*band(r.y+.25-.16*cloud,.0,.62)*(.51+.39*r.x);
    color*=.937+.065*n(st*341.)+.062*cloud;
 }else if(layer==3.)color=vec3(.70,.448,.184)+.37*opal+.31*gloss;
 else if(layer==4.)color=vec3(.99,.897,.65);
 else{
    float growth=cos(st.y*478.+3.14*cloud+.61*flute);
    vec3 coral=vec3(.81,.28,.249),rose=vec3(.862,.54,.646);
    if(layer==1.){
      float rosette=sin(43.*st.y+5.*fb(st*9.)+.83*flute);
      color=mix(coral,vec3(.996,.803,.512),smoothstep(-.73,.67,rosette+.44*flute));
      color=mix(color,rose,.326*band(st.y-.43,.03,.32));
      color=mix(color,vec3(.921,.887,.733),smoothstep(.914,.999,st.y)*.66);
      color*=.73+.28*flute+.051*growth+.08*n(st*389.);
      color=color*(.36+.28*fill+.35*side+.28*glow(P))*(.75+.25*sh)+.064*opal;
    }else{
      color=mix(vec3(.637,.346,.468),vec3(.964,.736,.682),.39*flute+.53*st.y);
      color+=.157*opal+.033*growth+.044*n(st*401.);
      color*=.436+.29*fill+.23*side+.073*r.y+.19*glow(P);
      color*=.661+.339*sh+.109*cloud;
      float nearPearl=length(P-vec3(-.901,.005,1.234));
      color+=openAngle*exp(-4.4*nearPearl)*vec3(.487,.316,.152);
      color+=.157*pow(1.-abs(r.y),4.)*opal;
      color*=1.-.62*exp(-dot(P.xz-vec2(-.903,1.234),P.xz-vec2(-.903,1.234))*40.)*(1.-smoothstep(.0,.14,P.y));
      float hinge=1.-smoothstep(.0,.42,st.y);
      color=mix(color,vec3(.583,.214,.104)+.175*opal,hinge*.84);
      color=mix(color,vec3(1,.749,.38),.81*band(st.y-.982,.001,.008));
    }
    color+=.43*gloss+.13*grazing;
 }
 #ifdef PEARL_CLOSEUP
 // A single crest of light travels across both the nacre and the pearl.
 if(layer==0. || layer==2.){
   float x=P.x+.903-.36*(P.z-1.234)-.23*P.y;
   float crest=x+.063*sin(P.z*9.+2.1*t)+.014*cloud-(t-18.45)*.481;
   float edge=exp(-pow(abs(crest)*32.,2.));
   float scatter=exp(-abs(crest)*12.);
   color+=openAngle*vec3(1.,.848,.513)*(.117*edge+.06*scatter)*(.53+.52*fill+.42*gloss);
 }
 #endif
 gl_FragColor=vec4(mix(color,ink(st),line),1);
}`

// Both valves share a scalloped rim and hinge; the interior is hollow even when shut.
function shape(a, b, w) {
  const theta = (a - 0.5) * 2.685,
    flute = cos(a * 44 * PI)
  const d = (0.397 + 0.392 * cos(theta) + 0.012 * flute + 0.009 * cos(a * 157) + 0.005 * sin(a * 63)) * b
  const bowl = Math.sin(b * PI) ** 0.79 * Math.sin(a * PI) ** 0.53
  const radius = 0.16 * bowl + 0.009 * flute * (0.16 + 0.84 * b) * bowl + 0.002 * sin(82 * b + a * 15) * bowl
  return [
    d * sin(theta) * 1.052 + (a - 0.5) * 0.337 * (1 - b) ** 2,
    radius + w * (0.018 + 0.007 * flute * bowl),
    d * cos(theta)
  ]
}
export function pearl(world, mat) {
  const root = new T.Group(),
    lid = new T.Group(),
    bottom = new T.Group()
  root.position.set(-1.058, 0.024, 0.831)
  root.rotation.y = 0.372
  world.add(root)
  root.add(lid, bottom)
  const openAngle = { value: 0 }
  const shader = extendedBay ? '\n#define PEARL_CLOSEUP\n' + surface : surface
  const paints = Array.from({ length: 5 }, (_, k) =>
    mat(marineV, shader, { layer: { value: k }, openAngle })
  )
  const pieces = [
    [patch(240, 46, (a, b) => shape(a, b, 1)), 1],
    [patch(240, 46, (a, b) => shape(a, b, 0)), 0],
    [patch(240, 4, (a, w) => shape(a, 1, w)), 3],
    [patch(42, 4, (a, w) => shape(a, 0, w)), 3],
    ...[0, 1].map((i) => [patch(26, 4, (b, w) => shape(i, b, w)), 3])
  ]
  for (const group of [lid, bottom]) for (const [geo, k] of pieces) group.add(new T.Mesh(geo, paints[k]))
  bottom.scale.y = -1
  const jewel = new T.Mesh(new T.SphereGeometry(0.135, 84, 60), paints[2])
  jewel.position.set(-0.002, -0.019, 0.432)
  root.add(jewel)
  const random = rng(357),
    sphere = new T.IcosahedronGeometry(1, 1)
  const motes = Array.from({ length: 32 }, () => {
    const angle = random() * 6.283,
      r = 0.29 + 0.32 * random(),
      phase = random(),
      m = new T.Mesh(sphere, paints[4])
    const size = 0.002 + random() ** 2 * 0.007
    root.add(m)
    return (t, amount) => {
      const u = (t * 0.393 + phase) % 1
      m.position.set(r * cos(angle) + 0.048 * sin(t * 3 + angle), -0.08 + 0.621 * u, 0.37 + r * sin(angle))
      m.visible = amount > 0.3
      m.scale.setScalar(size * Math.sin(u * PI) * amount)
    }
  })
  return (t, duck) => {
    const small = 0.077 + 0.037 * sin(t * 1.76)
    const close = extendedBay ? ease(27.4, 29.42, t) : ease(19.46, 20.92, t)
    const full = ease(12.78, 14.72, t) * (1 - close)
    const gap = small * (1 - ease(6.34, 7.08, t)) + (1 - 0.028 * cos(t * 3.39)) * full
    const opening = gap * (1 - duck)
    lid.rotation.x = -1.346 * opening
    jewel.visible = opening > 0.029
    openAngle.value = opening
    for (const motion of motes) motion(t, opening)
  }
}
