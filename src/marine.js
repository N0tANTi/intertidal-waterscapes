import * as T from 'three'

// Parametric surfaces retain continuous UVs for growth bands, skin and shell ridges.
export function patch(n, m, point) {
  const v = [],
    uv = [],
    index = []
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= m; j++) {
      const k = v.length / 3
      v.push(...point(i / n, j / m))
      uv.push(i / n, j / m)
      if (i && j) index.push(k, k - 1, k - 1 - m, k - 1, k - 2 - m, k - 1 - m)
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
export const marineV = `
varying vec3 P,N,A;varying vec2 st;
void main(){
  P=(modelMatrix*vec4(position,1)).xyz;
  N=transpose(mat3(viewMatrix))*normalMatrix*normal;A=position;st=uv;
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`
export const marineF = `
uniform float finishKind;
varying vec3 P,N,A;varying vec2 st;
float dotrow(vec2 p){
 p.x+=mod(floor(p.y),2.)*.5;
 vec2 ctr=texture2D(noiseMap,(floor(p)+.5)/256.).gb*.32+.34;
 return length(fract(p)-ctr);
}
void main(){
 vec3 v=normalize(cameraPosition-P),norm=normalize(N);
 if(dot(norm,v)<0.)norm=-norm;
 vec3 reflection=reflect(-v,norm),key=normalize(vec3(.16,.95,.48));
 float diff=max(0.,dot(norm,sun())),fill=max(0.,dot(norm,key));
 float fres=pow(1.-abs(dot(norm,v)),2.);
 float gloss=pow(max(0.,dot(reflection,key)),28.);
 float k=finishKind;
 vec3 col=vec3(.42,.22,.15),emission=vec3(0.);
 float grain=n(st*417.);
 if(k==0.){
   // Turbo shell. Periostracum breaks into russet chevrons over green nacre.
   vec2 q=st*vec2(3.8,1.);
   float grooves=cos(TAU*(st.y*28.+.044*sin(st.x*177.)));
   float stria=sin(q.x*785.+q.y*18.+fb(q*24.)*2.);
   float stripe=sin(st.y*TAU*4.+.4*sin(st.x*83.));
   float cloud=fb(q*28.);
   float pat=sin(q.x*115.+9.*abs(fract(q.y*4.+.45)-.5)+5.8*cloud);
   float bronze=smoothstep(.14,.55,pat+.44*stripe);
   vec3 turquoise=mix(vec3(.056,.245,.249),vec3(.27,.685,.59),cloud+.176*stripe);
   vec3 porcelain=mix(vec3(.958,.83,.641),turquoise,smoothstep(.13,.69,.5+.5*stripe));
   vec3 copper=mix(vec3(.21,.055,.029),vec3(.69,.344,.096),cloud);
   col=mix(porcelain,copper,bronze*(.38+.49*smoothstep(-.95,.75,-stripe)));
   col*=.87+.116*grooves+.069*stria+.134*grain;
   float irid=acos(clamp(dot(norm,v),0.,1.));
   emission+=.073*(1.+cos(vec3(.0,1.67,3.64)+irid*9.+.44*grooves));
   col=mix(col,vec3(.92,.78,.54),smoothstep(.993,.999,st.x));
   emission+=vec3(1.,.88,.63)*gloss*.49;
 }else if(k==1.)col=mix(vec3(.069,.016,.018),vec3(.94,.71,.41),pow(st.x,4.));
 else if(k==2.||k==3.||k==4.){
   float bump=1.-smoothstep(.097,.195,dotrow(st*vec2(k==2.?14.:11.,13.)));
   col=mix(vec3(.438,.042,.016),vec3(1.,.373,.144),.22+.62*fb(st*10.)+.085*grain);
   col=mix(col,vec3(.99,.827,.6),bump*.74);
   if(k==3.)col=mix(col,vec3(.976,.748,.46),.57*band(st.x-.91,.0,.085));
   if(k==3.)col*=1.-.184*band(st.x-.78,.036,.09);
   if(k==4.)col=mix(col,vec3(.28,.038,.018),smoothstep(.44,1.,st.x)*.86);
   col*=.82+.283*grain;
   float pores=dotrow(st*vec2(63.,43.));
   float fleck=band(pores,.085,.264);
   col+=.054*fleck;
   vec3 lift=vec3(.21,.078,.02)*(.13+.86*fill);
   emission+=lift+gloss*.416+.105*fleck*fill;
 }else if(k==5.){
   col=vec3(.038,.015,.011);
   emission+=vec3(.24,.465,.492)*fres+.8*gloss+vec3(1.,.99,.8)*pow(max(0.,dot(reflection,normalize(vec3(.95,.32,.2)))),24.);
 }else if(k==6.)col=vec3(.85,.35,.13);
 else if(k==7.)col=vec3(.98,.877,.596);
 else if(k==10.||k==11.){
   float bead=dotrow(A.xz*110.);
   col=mix(k==10.?vec3(.88,.204,.063):vec3(.91,.476,.128),vec3(.753,.055,.041),fb(A.xz*41.)*.53);
   float d=abs(fract(st.x*5.+.5)-.5);
   float keel=exp(-127.*d*d)*(.45+.55*pow(abs(cos(st.y*39.)),3.));
   col+=vec3(.33,.351,.18)*keel+vec3(.26,.222,.131)*band(bead,.074,.273)-.13*band(bead-.31,.011,.094);
   emission+=gloss*.083+vec3(.123,.035,.012);
 }else if(k==12.||k==13.){
   float s=.5+.5*cos(TAU*st.x*20.);
   vec3 color=k==12.?vec3(.74,.215,.15):vec3(.51,.229,.387);
   float bands=.5+.5*cos(TAU*st.y*2.1+1.7*fb(st*5.));
   col=mix(color,vec3(.995,.877,.602),.34*bands+.27*s+.23*pow(st.y,4.));
   col*=.88+.067*sin(st.y*292.+s)+.118*fb(st*21.);
   emission+=.2*gloss;
 }
 float shade=.296+.39*diff+.429*fill+.28*day;
 shade+=.18*pow(max(0.,dot(norm,-sun())),3.)*fres;
 vec3 painted=col*(shade+.242*glow(P))*(.63+.37*visible(P))+emission+.045*fres;
 gl_FragColor=vec4(mix(painted,ink(st),line),1.);
}`
export function materials(mat) {
  const cache = new Map()
  return (k) => {
    if (!cache.has(k)) cache.set(k, mat(marineV, marineF, { finishKind: { value: k } }))
    return cache.get(k)
  }
}
