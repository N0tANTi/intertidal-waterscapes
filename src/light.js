export const common = `
uniform float t,day,dusk,twilight,line,low;
uniform sampler2D land,noiseMap,photons;
#define TAU 6.2831853
float n(vec2 p){return texture2D(noiseMap,(p+.5)/256.).r;}
float fb(vec2 p){return .52*n(p)+.29*n(p*2.38)+.19*n(p*5.14);}
vec4 bed(vec2 p){return texture2D(land,p/vec2(14,10)+.5);}
uniform vec4 hits[6];
vec2 swell(vec2 p){
 vec2 s=vec2(0);
 for(int i=0;i<11;i++){
  float f=float(i),a=f*2.399+sin(f*79.)*.6;
  vec2 d=vec2(sin(a),cos(a));
  float k=3.3*pow(1.14,f);
  s+=d*(.082*pow(.861,f)*cos(dot(p,d)*k+t*(1.48+.16*f)+f*119.));
 }
 for(int j=0;j<6;j++){
  vec4 h=hits[j];float dt=t-h.z;
  if(dt>0.&&dt<1.55){
    vec2 delta=p-h.xy;float len=max(.0001,length(delta)),w=len-3.61*dt;
    s+=delta/len*sin(w*14.)*exp(-w*w*6.2-2.*dt)*h.w*.12;
  }
 }
 return s;
}
vec3 sun(){return normalize(mix(mix(vec3(-.65,.68,-.39),vec3(.54,.76,-.4),day),vec3(.78,.36,.24),twilight*.65));}
vec3 warm(){return mix(mix(mix(vec3(1,.669,.29),vec3(1,.621,.307),dusk),vec3(.91,.94,1),day),vec3(.96,.62,.42),twilight*.6);}
float canopy(vec3 p){
 #ifdef CREEK30
 vec2 wind=vec2(sin(t*.52)*.22+t*.04,cos(t*.39)*.16);
 vec2 q=p.xz*.55+p.y*vec2(-.24,.18)+wind;
 float l1=fb(q*1.4+vec2(fb(q*.65),fb(q*.65+11.))*.7);
 float l2=n(q*3.4-wind*1.25);
 float gap=smoothstep(.33,.73,l1*.72+l2*.28);
 float str=(.30+.18*day+.14*dusk)*(1.-twilight*.74);
 return mix(1.,mix(.52,1.22,gap),str);
 #else
 return 1.;
 #endif
}
vec3 glow(vec3 p){
 vec2 uv=(p.xz+p.y*vec2(-.32,.22))/11.+.5;
 vec2 off=.00129*vec2(.68,.94);
 vec3 energy=vec3(texture2D(photons,uv+off).r,texture2D(photons,uv).r,texture2D(photons,uv-off).r);
 float cone=exp(-.5*pow(length((p.xz-vec2(.68,1.3))*vec2(.49,1.22)),2.));
 cone+=.29*exp(-dot(p.xz-vec2(-.59,1.34),p.xz-vec2(-.59,1.34))*1.54);
 return (.065+cone)*clamp(pow(energy,vec3(.56))-.50,0.,2.35)*mix(1.06,.46,dusk+day*.66)*warm()*canopy(p);
}
vec3 cool(){return vec3(.012,.053,.095);}
float grid(float s,float width){
 float f=max(fwidth(s),.0001);
 return clamp((width+.5)-abs(fract(s+.5)-.5)/f,0.,1.);
}
float band(float x,float a,float b){return 1.-smoothstep(a,b,abs(x));}
uniform sampler2D occlusion;
uniform mat4 lightVP;
float visible(vec3 p){
 vec3 uv=.5+.5*(lightVP*vec4(p,1.)).xyz;
 if(max(abs(uv.x-.5),abs(uv.y-.5))>.496)return 1.;
 float total=0.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
  float d=texture2D(occlusion,uv.xy+.00072*vec2(x,y)).x;
  total+=1.-smoothstep(.0011,.0025,uv.z-d);
 }
 return total/9.;
}
vec3 ink(vec2 uv){
 return vec3(.67,.74,.79)*(.21+.63*max(grid(uv.x*39.,.36),grid(uv.y*27.,.32))+.22*grid(uv.x*39.+uv.y*27.,.25));
}
`
export const photonV = `
varying vec2 before,after;
void main(){
 before=position.xy*11.;
 after=before+1.34*swell(before);
 gl_Position=vec4(after/5.5,0.,1.);
}`
export const photonF = `
varying vec2 before,after;
void main(){
 vec2 x=dFdx(before),y=dFdy(before);
 float dens=abs(x.x*y.y-x.y*y.x)/(dFdx(after.x)*dFdy(after.y));
 gl_FragColor=vec4(min(dens,9.),0.,0.,1.);
}`
// Vertex programs cannot contain screen-space derivatives.
export const vertex = common.slice(0, common.indexOf('float grid'))
export const groundV = `
varying vec3 P,N;varying vec4 field;
float level(vec2 p,vec4 b){
 #ifdef STATIC_BED
 return b.x;
 #else
 vec2 z=p-vec2(.70,.91);
 float cycle=smoothstep(5.64,6.91,t)*(1.-smoothstep(11.6,12.,t));
 cycle*=1.-smoothstep(10.2,10.74,t)*(1.-smoothstep(11.71,12.12,t));
 float mound=exp(-dot(z*z,vec2(.75,2.3)))*smoothstep(-.85,-.58,z.x);
 vec2 a=p-vec2(.62,.85);
 vec2 c=p-vec2(1.129,1.511);
 float r=length(c*vec2(1.,1.08))+.026*sin(p.y*8.+t);
 float basin=.207-.446*exp(-dot(a*a,vec2(6.1,8.4)));
 float funnel=.155-.32*exp(-7.42*r*r)+.078*exp(-50.*(r-.46)*(r-.46));
 float y=.159*exp(-dot(p-vec2(.94,1.07),p-vec2(.94,1.07))*16.)+min(basin,funnel)+.044*sin(11.*p.x+8.*p.y-.85*t);
 y=mix(y,b.x,smoothstep(1.04,1.45,p.x)*(1.-smoothstep(1.14,1.42,p.y)));
 float zone=smoothstep(.0,.41,p.x)*(1.-smoothstep(1.62,2.0,p.x))*smoothstep(.13,.64,p.y)*(1.-smoothstep(1.75,2.03,p.y));
 float smallHollow=.19*exp(-dot(c,c)*22.)+.287*exp(-dot(p-vec2(.52,.77),p-vec2(.52,.77))*24.);
 vec2 pebble=p-vec2(.00,.58);
 float veil=smoothstep(5.86,6.45,t)*.179*exp(-dot(pebble,pebble)*20.);
 return mix(b.x+b.y*(veil+smallHollow*(1.-cycle)+cycle*mound*(.07+.095*sin(8.*z.y+1.94*sin(4.*z.x)-t))),y,zone*cycle*b.y);
 #endif
}
void main(){
 vec2 p=vec2(position.x,-position.y);
 field=bed(p);
 vec2 x=vec2(.025,0),z=x.yx;
 N=normalize(vec3(level(p-x,bed(p-x))-level(p+x,bed(p+x)),.05,level(p-z,bed(p-z))-level(p+z,bed(p+z))));
 P=vec3(p.x,level(p,field),p.y);
 if(line>0.){
   #ifdef STATIC_BED
   field.a=.62*field.a+.092*field.x;
   #else
   vec2 w=p+.073*(vec2(n(2.*p),n(2.*p-17.))-.5);
   float a=length((w-vec2(.2,-.07))/vec2(4.85,3.09))-1.;
   float b=(1.-length((w+vec2(.22,2.39))/vec2(1.49,1.38)))*.59;
   float c=(1.-length((w-vec2(-2.24,3.34))/vec2(1.53,1.0)))*.42;
   float h=log(exp(12.*a)+exp(12.*b)+exp(12.*c))/12.;
   float height=-.59+1.426*smoothstep(-.42,.0,h)+1.02*smoothstep(0.,.3,h);
   field.a=h+.11*(field.g-.5)*smoothstep(.9,2.43,p.y)+.019*(n(5.*p)-.5)*smoothstep(.23,2.,abs(p.y));
   P.y=mix(P.y,height,line*.97);
   #endif
 }
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1);
}`
export const groundF = `
varying vec3 P,N;varying vec4 field;
void main(){
 vec2 p=P.xz+P.y*vec2(.56,.81);
 float s=smoothstep(.32,.65,field.g+.27*(n(65.*p)-.5));
 float f=fb(10.*p),r=n(p*305.),fine=n(p*598.);
 vec3 L=sun(),V=normalize(cameraPosition-P);
 vec2 st=p*27.+3.*vec2(fb(9.*p),fb(8.*p+13.));
 float cr=pow(1.-abs(2.*n(st*.28)-1.),13.);
 vec2 bump=(texture2D(noiseMap,st/256.).gb-.5)*.85+(texture2D(noiseMap,st*3.1/256.).gb-.5)*.34;
 bump*=1.-s*.85;
 vec3 norm=normalize(N+vec3(bump.x,.03,bump.y));
 vec3 dp1=dFdx(P),dp2=dFdy(P);
 vec3 rx=cross(dp2,norm),ry=cross(norm,dp1);
 float det=dot(dp1,rx);
 vec2 warped=p+vec2(.05*n(p*9.),.079*n(p*6.));
 float relief=(.022*fb(warped*12.)+.016*fb(P.xy*13.+P.z*vec2(7.,-9.)))-.008*cr+.004*n(p*66.);
 vec3 pert=(dFdx(relief)*rx+dFdy(relief)*ry)/max(abs(det),.00000001)*sign(det);
 norm=normalize(norm-clamp(pert,-1.25,1.25)*(1.-s*.93));
 float sh=visible(P),light=max(0.,dot(norm,L))*(.21+.79*sh)*canopy(P),ao=pow(field.b,.68);
 float above=smoothstep(.77,.91,P.y);
 float dark=mix(.36,1.,smoothstep(-.63,.07,P.y));
 vec3 caustic=glow(P)*(.32+.68*sh);
 #ifndef STATIC_BED
 vec2 cp=P.xz-vec2(1.13,1.5);
 float rim=length(cp*vec2(1,1.08))+.033*sin(9.*cp.x+t*4.);
 float rimLight=band(rim-.442,.00,.121)*smoothstep(8.,8.7,t)*(1.-smoothstep(10.2,10.83,t));
 caustic=mix(caustic,vec3(1.55,1.06,.38),rimLight*(.36+.35*light));
 #endif
 float exposure=exp(-dot(pow(abs(P.xz-vec2(.71,1.38)),vec2(2)),vec2(.15,.9)));
 float grain=.30+.67*r+.39*fine+.27*n(137.*p)+.36*(f-.5);
 vec3 sand=vec3(.162,.167,.148)+vec3(.221,.202,.156)*light;
 sand+=light*warm()*(.431*exposure+.29*day)+caustic*(.115+light*.53);
 sand+=warm()*.115*exp(-dot(P.xz-vec2(-.52,1.41),P.xz-vec2(-.52,1.41))*4.)*sh;
 sand*=grain*(.85+.15*dark);
 sand*=mix(vec3(1.02,.979,.95),vec3(1.25,1.03,.68),day);
 sand+=vec3(.46,.48,.44)*smoothstep(.879,.97,fine);
 float ridge=abs(P.y*31.+5.*fb(p*7.));
 float vein=band(sin(ridge*.4+7.*n(3.*p)),.0,.056);
 float algae=smoothstep(.59,.83,fb(p*3.)+.16*r)*smoothstep(.72,1.6,P.y);
 float wet=1.-smoothstep(.9,1.27,P.y);
 vec3 stone=mix(vec3(.14,.133,.105),vec3(.15,.143,.144),above)+algae*vec3(.105,.083,-.018);
 stone+=vein*.077+vec3(.085,.035,.005)*band(P.y-.91,.06,.14);
 stone*=.20+1.17*f+.36*r-.41*cr;
 stone*=vec3(.41,.54,.72)+(1.34+.36*above)*light*warm()+day*.64+1.2*caustic;
 float spec=pow(max(0.,dot(norm,normalize(L+V))),46.);
 stone+=warm()*spec*(.16+.84*sh)*(.103+1.26*wet)*(.23+.98*fine)*smoothstep(-.39,.4,P.y);
 stone+=vec3(.17,.22,.29)*pow(1.-abs(dot(norm,V)),4.)*wet;
 float slate=abs(fb(P.xz*5.6+P.y*vec2(7.,-3.))-.51);
 stone*=.51+.58*smoothstep(.008,.06,slate);
 stone+=.185*vec3(.74,.86,1.)*band(slate-.046,.0,.007)*wet*(.16+.84*light);
 float shelf=band(P.y-.91-.065*fb(P.xz*6.),.052,.14);
 stone*=1.-.38*shelf;
 float rimVein=band(P.y-1.13-.14*n(P.xz*5.7)-.05*n(P.xz*23.),.003,.011);
 float shallow=wet*smoothstep(-.0,.46,P.y);
 vec3 secondary=normalize(vec3(.89,.32,-.33));
 float glitter=pow(max(dot(norm,normalize(V+secondary)),.0),43.);
 stone+=shallow*vec3(1.,.93,.74)*glitter*(.54+1.2*low)*smoothstep(.1,2.7,P.x);
 stone+=rimVein*vec3(.245,.17,.127);
 float seam=sin(18.*P.y+2.07*fb(P.xy*4.+P.z)+3.16*fb(P.xz*4.));
 stone+=.188*band(seam,.002,.051)*(.28+light)*vec3(.84,.82,.79);
 // The damp, stained band follows the actual water line around the headland.
 float crestBand=band(P.y-.899-.014*n(p*29.),.036,.144);
 stone=mix(stone,vec3(.144,.077,.039)*(.32+f+.5*r)*(.68+.63*sh),crestBand*.8);
 float blueBand=band(P.y-.64,.07,.219)*smoothstep(.26,.91,-P.z);
 stone=mix(stone,vec3(.008,.027,.054),blueBand*.68);
 float deep=exp(-dot(pow(abs(P.xz-vec2(-.52,-.51)),vec2(2)),vec2(.56,2.1)));
 stone*=1.-.58*deep*wet;
 stone*=1.-.54*exp(-dot(P.xz-vec2(-1.41,1.89),P.xz-vec2(-1.41,1.89))*4.);
 stone=mix(stone,vec3(.022,.07,.121)+.16*stone,low*(1.-day)*smoothstep(.78,1.25,P.y)*(1.-smoothstep(-1.2,1.5,P.x))*.88);
 vec3 col=mix(stone*dark,sand,s)*ao+cool()*(1.-s*.57);
 #ifdef CREEK
 float cover=smoothstep(.28,.58,fb(p*4.)+.096*r+.252*norm.y-.122);
 float exposed=smoothstep(-.34,.39,P.y);
 vec3 verdure=mix(vec3(.031,.149,.093),vec3(.53,.647,.181),smoothstep(.25,.86,.58*f+.45*r+.19*fine));
 verdure*=.29+.89*light+.32*day+.48*caustic;
 col=mix(col,verdure*ao+cool()*.38,cover*(.197+.8*exposed)*(1.-s));
 #endif
 #ifdef PEARL
 col+=s*vec3(.037,.061,.073)*grain;
 float crust=smoothstep(.56,.74,fb(p*17.)+.052*r);
 col+=crust*vec3(.181,.024,.06)*(1.-s)*smoothstep(-.5,.27,P.y)*(1.-above)*ao;
 #endif
 if(line>0.){
  float b=field.a;
  float contour=grid(b*20.,.91);
  float shore=1.-smoothstep(.55,1.85,abs(b)/max(fwidth(b),.0001));
  vec3 graph=vec3(.088,.093,.104)+.21*max(grid(P.x*2.,.56),grid(P.z*2.,.56));
  graph+=mix(vec3(.36,.335,.302),vec3(.53,.55,.57),smoothstep(-.4,-.09,b))*contour;
  graph+=vec3(.09,.32,.38)*shore+.43*grid(field.g-.51,.52)+.18*grid(b*5.,1.04);
  col=mix(col,graph,line);
 }
 gl_FragColor=vec4(col,1);
}`
