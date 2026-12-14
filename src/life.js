import * as T from 'three'
import { flowers, shells, ease, rng } from './land.js'
const TAU = 2 * Math.PI
const flowerV = `
attribute vec4 branch;
uniform float phase,opened,kind;
varying vec3 P,N;varying vec2 coord;varying float crown,variation;
void main(){
 float spin=branch.x,k=branch.y,u=position.z,l=branch.z,r=branch.w;
 float o=opened;
 vec3 v,nm;
 if(k<0.){
   nm=normal;v=position;coord=uv;
   v.xz*=mix(.395,.366,o);
   v.y=mix(-.13,-.225,o)+v.y*mix(.39,.30,o)-.42*smoothstep(.0,1.,-v.y)*o;
   crown=-1.;variation=.3;
 }else{
   bool thorn=kind>2.5;
   float wet=t*2.6+phase;
   float sway=sin(wet+spin*2.+k*6.)*.096+sin(wet*.7+u*3.)*.06;
   float a=spin+o*u*(.116*sin(spin*7.+phase)+sway);
   vec2 dir=vec2(cos(a),sin(a)),side=vec2(-dir.y,dir.x);
   float slope=mix(.75,.21,k),bend=mix(.26,.34,k);
   float ext=mix(.36,.80,k);
   float x=.20+.12*k+l*(ext*.57*u+ext*.31*u*u);
   float y=.05-.21*k+l*(slope*u-bend*u*u+.08*sin(3.14*u));
   float dx=l*(ext*.57+ext*.62*u),dy=l*(slope-2.*bend*u+.25*cos(3.14*u));
   if(thorn){
     float h=1.-k*1.25,d=sqrt(1.-h*h);x=d*(.21+.69*l*u);y=-.26+h*(.21+.69*l*u);
     dx=d;dy=h;
   }
   float polar=1.68-.88*(1.-k)-u*(.72+.25*k);
   x=mix(.387*sin(polar),x,o);y=mix(-.135+.4*cos(polar),y,o);
   vec2 slope2=normalize(mix(vec2(-cos(polar),sin(polar)),vec2(dx,dy),o));
   nm=vec3(0);nm.xz=position.x*side+position.y*slope2.y*dir;nm.y=-position.y*slope2.x;
   v=vec3(dir.x*x,y,dir.y*x);
   v.xz+=o*u*u*vec2(sin(wet*.84+u*1.3),cos(wet*.71+u))*(thorn?.009:.078);
   v+=nm*(.0055+pow(1.-u,.62)*r)*mix(.46,1.,o);
   coord=vec2(spin/TAU,u);crown=u;variation=l-.72;
 }
 P=(modelMatrix*vec4(v,1.)).xyz;
 N=mat3(modelMatrix)*nm;
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1);
}`
const flowerF = `
uniform float kind,opened;
varying vec3 P,N;varying vec2 coord;varying float crown,variation;
void main(){
 vec3 base,tip;
 if(kind<.5){base=vec3(.012,.32,.321);tip=vec3(.73,.96,.61);}
 else if(kind<1.5){base=vec3(.35,.075,.252);tip=vec3(1,.71,.59);}
 else if(kind<2.5){base=vec3(.44,.118,.063);tip=vec3(1,.73,.36);}
 else if(kind<3.5){base=vec3(.053,.015,.14);tip=vec3(.21,.088,.53);}
 else {base=vec3(.16,.018,.097);tip=vec3(.49,.082,.247);}
 vec3 norm=normalize(N),V=normalize(cameraPosition-P),L=sun();
 float k=max(0.,crown);
 vec3 col=mix(base,tip,mix(.53,.11+.76*k,opened));
 if(crown<0.)col=mix(col,base,opened*.7);
 if(crown<0.)col*=mix(.89,.58,opened)*(.76+.24*cos(coord.x*238.));
 float rim=pow(1.-abs(dot(norm,V)),2.);
 float shine=pow(abs(dot(norm,normalize(V+L))),16.);
 float direct=.37+.25*dot(norm,normalize(vec3(.47,.56,-.48)))+.39*rim+variation*.64+.14*k+.13*day;
 col=col*(direct+.37*glow(P))+.133*shine*(tip+.24)+cool()*.47;
 col*=.67+.33*visible(P);
 col+=(1.-day)*max(low,dusk*.54)*(.54*max(.18,dot(norm,vec3(0.,.79,-.55)))+.43)*mix(vec3(.58,.348,.122),vec3(.41,.187,.14),min(kind,1.))*(.45+.55*k);
 if(kind>2.5)col*=.81;
 col+=.32*base*(1.-smoothstep(.01,.54,k))+day*.115*tip;
 col=mix(col,ink(coord),line);
 gl_FragColor=vec4(col,1.);
}`
function stems(thorn) {
  const random = rng(thorn ? 241 : 76),
    core = new T.SphereGeometry(1, 40, 26)
  let v = Array.from(core.attributes.position.array),
    nm = Array.from(core.attributes.normal.array),
    uv = Array.from(core.attributes.uv.array)
  let b = [],
    idx = Array.from(core.index.array)
  for (let j = 0; j < v.length / 3; j++) b.push(0, -1, 0, 0)
  const num = thorn ? 310 : 154,
    segments = thorn ? 2 : 7,
    sides = thorn ? 4 : 6
  for (let j = 0; j < num; j++) {
    const angle = j * 2.399963 + 0.16 * random(),
      k = (j + 0.5) / num,
      l = 0.73 + 0.43 * random(),
      w = (thorn ? 0.016 : 0.036) * (0.81 + 0.39 * random())
    for (let t = 0; t <= segments; t++)
      for (let m = 0; m < sides; m++) {
        const i = v.length / 3,
          a = (TAU * m) / sides
        v.push(Math.cos(a), Math.sin(a), t / segments)
        b.push(angle, k, l, w)
        nm.push(0, 1, 0)
        uv.push(0, 0)
        if (t) {
          const next = i + (m === sides - 1 ? 1 - sides : 1)
          idx.push(i, next, i - sides, next, next - sides, i - sides)
        }
      }
  }
  const geo = new T.BufferGeometry()
  for (const [name, data, size] of [
    ['position', v, 3],
    ['normal', nm, 3],
    ['uv', uv, 2],
    ['branch', b, 4]
  ])
    geo.setAttribute(name, new T.Float32BufferAttribute(data, size))
  geo.setIndex(idx)
  geo.boundingSphere = new T.Sphere(new T.Vector3(), 1.5)
  return geo
}
const shellV = `
varying vec3 P,N,obj;varying vec2 coord;
void main(){
 coord=uv;obj=position;P=(modelMatrix*vec4(position,1)).xyz;
 N=transpose(mat3(viewMatrix))*normalMatrix*normal;
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1);
}`
const shellF = `
uniform float kind,phase;
varying vec3 P,N,obj;varying vec2 coord;
void main(){
 vec3 norm=normalize(N),V=normalize(cameraPosition-P),L=sun();
 float grain=n(vec2(obj.x+obj.y*.4,obj.z)*151.);
 vec3 col;
 if(kind==1.){
   float rad=length(vec2(obj.x*1.25+.79,(obj.z-1.39)*1.65));
   float groove=sin(rad*17.+obj.x*1.5+.68*n(obj.xz*5.));
   norm=normalize(norm+.067*groove*vec3(-.78,.27,.65));
   vec3 ref=reflect(-V,norm);
   float h=ref.y+.04*fb(ref.xz*7.)+.04*groove;
   vec3 pearl=mix(vec3(.15,.067,.185),vec3(.41,.33,.23),smoothstep(-.8,-.29,h));
   pearl=mix(pearl,vec3(.011,.076,.225),smoothstep(.05,.34,h));
   pearl+=vec3(.046,.008,.076)*(.6+.4*sin(rad*15.));
   pearl+=vec3(.24,.24,.095)*band(h+.065,.04,.28);
   float arc=pow(max(0.,dot(ref,normalize(vec3(-.83,.53,.33)))),4.);
   pearl+=arc*vec3(.89,.35,.48)*(.24+.61*smoothstep(-.78,.93,groove));
   pearl+=arc*vec3(.88,.84,.51)*band(h-.17,.007,.14);
   vec3 blue=vec3(.014,.071,.225)+.03*vec3(.6,.3,1.)*sin(rad*11.);
   float facing=dot(V,norm);
   float edge=(1.-smoothstep(.51,.95,obj.y+.018*groove+.22*(facing-.7)));
   float sunset=smoothstep(-.51,.47,obj.z);
   float nacre=sin(obj.y*15.+groove*.32+obj.x*8.6+fb(ref.xy*4.)*3.);
   vec3 rainbow=mix(vec3(.47,.396,.195),vec3(.162,.221,.126),.5+.5*nacre);
   rainbow=mix(rainbow,vec3(.25,.079,.275),(1.-smoothstep(-.96,-.16,obj.x)));
   vec3 shell=mix(blue,rainbow,edge*(.14+.86*sunset));
   float glare=exp(-pow(abs(obj.x+.57+.083*V.x)/.34,2.)-pow(abs(obj.z-.67)/.48,2.));
   if(phase>0.){glare*=.14;shell+=edge*vec3(.28,.274,.127);}
   shell+=low*.42*warm()*pow(max(dot(ref,vec3(-.55,.64,.53)),0.),3.);
   shell+=glare*mix(vec3(1.,.54,.72),vec3(1.,.95,.51),smoothstep(.47,.84,obj.z))*(.32+1.24*pow(.5+.5*groove,1.78));
   shell+=max(0.,ref.y)*vec3(.011,.043,.044);
   col=(mix(shell,pearl,.28)+.045*grain-.012+(.071*fb(ref.xz*7.)-.028)*vec3(1.,.89,.63));
   col=mix(phase>.5?vec3(.25,.232,.128):vec3(.39,.135,.103),col,smoothstep(-.07,.31,obj.y+.03*groove));
   if(phase>.5){
    float z=phase==1.?obj.x*.92+obj.z*.26:obj.x;
    float ring=sin(37.*length(vec2(obj.x-.48,obj.z*.73)));
    col=mix(col,vec3(.97,.79,.37),(.105+.68*smoothstep(.48,.83,-z))*clamp(1.-obj.y,.0,1.)*(1.-.44*low));
    col+=vec3(.101,.149,.23)*smoothstep(.5,1.,ring)*smoothstep(.18,.86,-z);
   }
 }else if(kind==2.){
   float a=coord.x*133.+2.2*cos(coord.y*TAU)+1.8*fb(coord*19.);
   float stripe=smoothstep(.44,.71,sin(a));
   col=mix(vec3(.81,.78,.72),vec3(.32,.136,.107),stripe);
   col*=.58+.42*coord.x;
 }else{
   float f=fract(phase*.397);
   col=mix(vec3(.042,.054,.089),vec3(.29,.251,.226),smoothstep(.33,.93,f));
   if(kind==4.){
     col=vec3(.092,.063,.086);
     float vein=obj.x+.054*sin(obj.z*8.)+.043*sin(obj.z*17.)+.21*fb(obj.xy*4.);
     col+=vec3(.27,.35,.36)*band(vein,.032,.14);
   }
   if(kind==5.)col=vec3(.076,.237,.21)*(.58+.27*sin(21.*length(obj.xz)+atan(obj.x,obj.z)));
   if(phase==10.)col=vec3(.017,.061,.089);if(phase==11.)col=vec3(.216,.187,.176);if(phase==28.)col=vec3(.59,.413,.28);col*=.8+.28*grain;
 }
 float shine=pow(max(dot(norm,normalize(V+L)),0.),56.);
 float rim=pow(1.-abs(dot(norm,V)),2.);
 float glint=pow(max(0.,dot(normalize(vec3(.37,.125,-.92)),reflect(-V,norm))),23.);
 vec3 reflectColor=vec3(.17,.24,.31)*rim+warm()*shine*.21+vec3(.56,.72,.93)*glint;
 if(kind==1.)reflectColor*=.13;
 if(kind!=1.)col*=.54+.61*max(dot(norm,L),0.);
 col=col*(.92+.46*glow(P))+reflectColor+cool()*.50;
 col*=.83+.17*visible(P);
 if(line>0.){
   if(kind!=1.&&kind!=2.&&kind!=5.&&line>.66)discard;
   if(kind==1.||kind==2.||kind==5.)col=mix(col,ink(coord)*1.23,line);else col*=1.-line*.61;
 }
 gl_FragColor=vec4(col,1.);
}`
function coil() {
  const g = new T.BufferGeometry(),
    v = [],
    uv = [],
    idx = []
  for (let i = 0; i <= 140; i++)
    for (let j = 0; j <= 32; j++) {
      const u = i / 140,
        a = (u - 1) * 11.6,
        b = (j / 32) * TAU
      const rad = 0.825 * Math.exp(0.137 * a),
        d = rad * (1 + 0.44 * Math.cos(b))
      v.push(d * Math.cos(a) - 0.19, rad * Math.sin(b) * 0.94, d * Math.sin(a) + 0.18)
      uv.push(u, j / 32)
      if (i * j) {
        const k = i * 33 + j
        idx.push(k, k - 1, k - 33, k - 1, k - 34, k - 33)
      }
    }
  g.setIndex(idx)
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.computeVertexNormals()
  return g
}
function pebble(pearl) {
  const g = new T.SphereGeometry(1, pearl ? 72 : 30, pearl ? 48 : 22),
    p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const d = pearl
      ? 1 + 0.012 * Math.cos(6 * x + 2 * z) + 0.29 * x * x * z * z
      : 1 + 0.032 * Math.sin(4 * x + 2 * y) * Math.cos(4 * z - y)
    p.setXYZ(i, x * d, (y * d + 0.024 * x) * (1 - 0.11 * x), z * d * (1 - 0.13 * x))
  }
  g.computeVertexNormals()
  return g
}
export function populate(world, mat, land, layout = { flowers, shells, chips: 38 }) {
  const bloom = stems(false),
    thorn = stems(true),
    stone = pebble(false),
    pearl = pebble(true),
    spiral = coil()
  const plants = layout.flowers.map(({ pos, size, type, times, id }, i) => {
    const opened = { value: 1 }
    const mesh = new T.Mesh(
      type > 2 ? thorn : bloom,
      mat(flowerV, flowerF, { kind: { value: type }, phase: { value: i * 17.13 }, opened })
    )
    mesh.scale.set(size, size * (id === 'B' || id === 'C' ? 0.73 : 0.89), size)
    mesh.position.fromArray(pos)
    mesh.rotation.z = id === 'D' ? 0.24 : id === 'B' ? 0.02 : id === 'C' ? -0.13 : Math.sin(i * 4.3) * 0.11
    mesh.rotation.x = id === 'C' ? -0.23 : id === 'B' ? -0.35 : id === 'D' ? 0.86 : -0.16 * Math.cos(i * 8.3)
    world.add(mesh)
    return (t, line, hit) => {
      mesh.visible = true
      let f = 1
      for (let j = 0; j < times.length; j += 2)
        f *=
          1 -
          ease(times[j] - 0.12, times[j] + 0.14, t) * (1 - ease(times[j + 1] - 0.1, times[j + 1] + 0.52, t))
      if (hit.w > 0) {
        const dist = Math.hypot(pos[0] - hit.x, pos[2] - hit.y),
          s = t - hit.z - dist * 0.18
        if (dist < 1.2) f *= 1 - ease(0, 0.21, s) * (1 - ease(0.73, 1.51, s))
      }
      opened.value = type > 2 ? 1 - line : f * (1 - ease(0.04, 0.81, line))
    }
  })
  const chip = new T.DodecahedronGeometry(1, 0),
    random = rng(50)
  for (let j = 0; j < layout.chips; j++) {
    const x = -1.48 + 0.81 * random(),
      z = 1.42 - 0.525 * (x + 0.93) + 0.18 * (random() - 0.5)
    const h = land.height(x, z),
      r = 0.008 + random() * 0.032
    const mesh = new T.Mesh(
      chip,
      mat(shellV, shellF, { kind: { value: 0 }, phase: { value: random() * 43 } })
    )
    mesh.position.set(x, h + 0.002, z)
    mesh.scale.set(r * 1.37, r * 0.53, r * 0.88)
    mesh.rotation.y = random() * 3
    world.add(mesh)
  }
  for (const { pos, rx, rz, ry, yaw, type, i } of layout.shells) {
    const mesh = new T.Mesh(
      i === 28 ? new T.DodecahedronGeometry(1, 1) : type === 1 ? pearl : type === 2 ? spiral : stone,
      mat(shellV, shellF, { kind: { value: type }, phase: { value: i } })
    )
    mesh.position.fromArray(pos)
    mesh.scale.set(rx, ry, rz)
    mesh.rotation.set(
      i === 1 ? -0.19 : i === 2 ? 0.13 : type === 2 ? 0.18 : 0.08 * Math.sin(i),
      yaw,
      i === 1 ? 0.22 : i === 2 ? -0.21 : type === 2 ? -0.04 : 0.1 * Math.sin(i * 2.8)
    )
    world.add(mesh)
  }
  return (t, line, hit) => plants.forEach((fn) => fn(t, line, hit))
}
