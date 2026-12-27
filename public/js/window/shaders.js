// Everything that draws the hall. One picture of the window (uWin) lights all of it: glass, beams, stone and water.
import { HEAD, NOISE } from "./gl.js?v=22";
import { DEEP } from "./carving.js?v=22";
import { WAVES } from "./waves.js?v=22";
import { RINGS as CIRCLES } from "./sparks.js?v=22";
import { HALL, STONE, hallField } from "./hall.js?v=22";
import { DESK, stuffs } from "./desk.js?v=22";
import { SPAN, WHEEL } from "./glass.js?v=22";
import { RINGS } from "./design.js?v=22";

const n = (x) => x.toFixed(4);
/** The iron stands this far in front of the glass at most, in window radii, and its face lies at this z. */
const RELIEF = 0.0205, FACE = 0.34;
/** The picture of what the sun sees reaches from the floor to just above the wheel. */
const SEEN = n(HALL.glass * 1.04);

const BEAM = WHEEL + `
uniform sampler2D uWin,uLamp;uniform vec3 uCam,uSun;uniform vec2 uTurn;uniform float uWinSize;const float LAMP=512.;
vec2 toWindow(vec3 P){return (P-uSun*(P.z/uSun.z)).xy/WR;}                        // back up the sunbeam to the glass, in window radii
vec2 wheel(vec2 w){return vec2(w.x*uTurn.x-w.y*uTurn.y,w.x*uTurn.y+w.y*uTurn.x);} // into the turned wheel's own axes
// Sunlight the glass colors. Only the half above the floor lets any in.
vec3 through(vec2 w,float lod){float e=.004*exp2(lod);return textureLod(uLamp,wheel(w)/SPAN*.5+.5,lod).rgb*smoothstep(1.02+e,1.-e,length(w))*smoothstep(-e,e+.01,w.y);}
// The sun comes through gaps in the cloud outside. Each gap makes a beam of its own, the color of the glass it falls on.
const vec4 GAPS[11]=vec4[11](vec4(0,.10,60,2.6),vec4(-.25,.20,60,1.6),vec4(.24,.22,60,1.6),vec4(0,.36,60,1.6),vec4(-.50,.12,60,1.6),vec4(.50,.14,60,1.6),vec4(-.38,.46,60,1.6),vec4(.38,.48,60,1.6),vec4(0,.70,60,1.6),vec4(-.70,.40,60,1.6),vec4(.70,.42,60,1.6));
float gaps(vec2 w){float s=0.;for(int i=0;i<11;i++){vec2 d=w-GAPS[i].xy;s+=GAPS[i].w*exp(-dot(d,d)*GAPS[i].z);}return s;}
uniform vec3 uSky,uSkyRaw;
// How bright a point of the wheel is: daylight through glass, or bare sky where a seat is still empty.
vec3 bright(vec2 w,float lod){vec4 g=textureLod(uWin,wheel(w)/SPAN*.5+.5,lod);return mix(g.rgb/.46*uSkyRaw,g.rgb*uSky*6.2,g.a);}
vec3 seen(vec2 w,float lod){return bright(w,lod)*step(length(w),1.)*step(0.,w.y);}
`;
const VIEW = `
uniform vec3 uRight,uUp,uForward;uniform vec4 uLens;                  // half-width, half-height, shift x, shift y (at distance 1)
vec3 ray(vec2 uv){vec2 s=uv*2.-1.;return normalize(uForward+uRight*(s.x*uLens.x+uLens.z)+uUp*(s.y*uLens.y+uLens.w));}
`;
const PROJECT = `
uniform vec3 uCam,uRight,uUp,uForward;uniform vec4 uLens;
vec4 project(vec3 P){vec3 d=P-uCam;float z=dot(d,uForward);return vec4((dot(d,uRight)-uLens.z*z)/uLens.x,(dot(d,uUp)-uLens.w*z)/uLens.y,z*1.0020-.2002,z);}
`;

// ---- The light the window throws. Pale glass passes a dozen times more light than blue and would bleach
// every beam, so white is held back and the deep colors are lifted toward it.
const LAMP = HEAD + `out vec4 o;uniform sampler2D uWin;uniform vec2 uR;uniform float uWinSize;
void main(){vec4 t=textureLod(uWin,gl_FragCoord.xy/uR,log2(uWinSize/uR.x));vec3 c=t.rgb/max(t.a,.05);float lo=min(c.r,min(c.g,c.b));vec3 d=c-.55*lo;float m=max(d.r,max(d.g,d.b));
 vec3 lit=d/max(m,1e-4)*pow(m,.60)*1.05;o=vec4(mix(t.rgb*vec3(.50,.45,.38),lit*t.a,t.a),1);}`;

// ---- Averages of the window picture that light the hall: four parts of the half wheel, clockwise, three stretches of floor, the whole.
const AVERAGES = HEAD + `out vec4 o;` + BEAM + `uniform vec4 uZones;
void main(){int i=int(gl_FragCoord.x);float top=log2(LAMP);vec3 c=vec3(0);
 if(i<4){float a=(float(i)+.5)*.78539816;vec2 d=vec2(-cos(a),sin(a));c=(through(d*.35,top-3.)+through(d*.62,top-3.)*1.5+through(d*.84,top-3.)*2.)/4.5;}
 else if(i<7){float z0=i==4?0.:i==5?uZones.x:uZones.y,z1=i==4?uZones.x:i==5?uZones.y:uZones.z;
  for(int k=0;k<9;k++){vec3 P=vec3(float(k%3)*2.6-2.6,0.,mix(z0,z1,(float(k/3)+.5)/3.));c+=through(toWindow(P),top-3.)/9.;}}
 else c=textureLod(uLamp,vec2(.5),top).rgb*1.27;
 o=vec4(c,1);}`;

// ---- Beams without noise: along any line of sight the light is a straight cut through the window picture,
// so sum those cuts once per frame (by angle and distance from one point) and read the sums back.
const TABLE = HEAD + `out vec4 o;` + BEAM + `
uniform vec2 uR,uWedge,uReach;uniform sampler2D uSums;uniform int uPass;
void main(){vec2 uv=gl_FragCoord.xy/uR;
 if(uPass==0){float a=uWedge.x+(uv.x*2.-1.)*uWedge.y,step_=(uReach.y-uReach.x)/uR.y,d=uReach.x+uv.y*(uReach.y-uReach.x);vec2 w=toWindow(uCam)+d*vec2(cos(a),sin(a));
  o=vec4(through(w,log2(LAMP/256.)+.6)*step_*(.10+gaps(w))*smoothstep(1.,.8,length(w)),1);return;}
 ivec2 i=ivec2(gl_FragCoord.xy);int s=1<<(uPass-1);vec3 c=texelFetch(uSums,i,0).rgb;if(i.y>=s)c+=texelFetch(uSums,i-ivec2(0,s),0).rgb;o=vec4(c,1);}`;
const SHAFTS = HEAD + NOISE + VIEW + `out vec4 o;` + BEAM + `
uniform vec2 uR,uWedge,uReach;uniform sampler2D uSums,uScene;uniform float uTime,uVeil,uBeam;uniform vec3 uSunLight;
vec3 sum(float a,float d){float x=(a-uWedge.x)/uWedge.y,y=(d-uReach.x)/(uReach.y-uReach.x);if(abs(x)>1.||y<=0.)return vec3(0);return textureLod(uSums,vec2(x*.5+.5,min(y,1.)-.5/float(textureSize(uSums,0).y)),0.).rgb;}
float haze(vec3 P){float body=.62+.55*vn(P.xy*.42+vec2(P.z*.33,-uTime*.05))+.35*vn(P.zy*.7+vec2(uTime*.04,7.));
 return body*smoothstep(.8,4.5,P.z)*smoothstep(-.6,3.2,P.y);}
void main(){vec2 uv=gl_FragCoord.xy/uR;vec3 rd=ray(uv);float far=textureLod(uScene,uv,0.).a;
 vec2 w0=toWindow(uCam),wr=(rd.xy-uSun.xy*rd.z/uSun.z)/WR;float L=max(length(wr),1e-4),a=atan(wr.y,wr.x);a=uWedge.x+mod(a-uWedge.x+3.14159265,6.2831853)-3.14159265;
 float s0=uReach.x/L,s1=min(far,uReach.y/L);vec3 c=vec3(0);
 if(s1>s0){vec3 before=sum(a,s0*L);for(int i=1;i<=7;i++){float s=mix(s0,s1,float(i)/7.);vec3 now=sum(a,s*L);c+=max(now-before,0.)*haze(uCam+rd*(s-.5*(s1-s0)/7.));before=now;}c/=L;}
 float g=.42,ct=dot(rd,uSun),phase=(1.-g*g)/pow(1.+g*g+2.*g*ct,1.5);
 vec3 P=uCam+rd*((uCam.z-${n(FACE)})/max(-rd.z,1e-3));float r=rd.z<0.?length(P.xy)/WR:9.;c*=mix(uVeil,1.,smoothstep(.92,1.6,r));
 o=vec4(c*uSunLight*phase*.0260*uBeam,1);}`;

// ---- One repeating tile of stone surface: slope (rg), blotches (b), grain (a).
const TILE = HEAD + `out vec4 o;uniform vec2 uR;
float h(vec2 p,float n){p=mod(p,n);vec3 q=fract(vec3(p.xyx)*.1031+n*.013);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float v(vec2 p,float n){p*=n;vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i,n),h(i+vec2(1,0),n),f.x),mix(h(i+vec2(0,1),n),h(i+vec2(1,1),n),f.x),f.y);}
float f(vec2 p,float n){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*v(p,n);n*=2.;a*=.5;}return s;}
float height(vec2 p){float b=f(p,5.),pit=smoothstep(.68,.80,v(p,150.))*smoothstep(.45,.6,v(p,11.));return b*.9+.25*v(p,64.)+.12*v(p,128.)-pit*.35;}
void main(){vec2 p=gl_FragCoord.xy/uR,e=vec2(1./uR.x,0);float a=height(p);vec2 g=vec2(height(p+e)-a,height(p+e.yx)-a)*uR.x/40.;
 o=vec4(g*.5+.5,f(p+.37,4.),.5*v(p,90.)+.5*v(p,180.));}`;

// ---- Once at load: how much of each part of the half wheel, and of three stretches of floor, every vertex can see.
const BAKE_VERTEX = (w, h) => HEAD + `in vec3 aPos;in vec3 aNormal;in vec3 aSurface;flat out vec3 vP,vN;flat out float vStone;
void main(){vP=aPos;vN=normalize(aNormal);vStone=aSurface.z;int i=gl_VertexID;gl_Position=vec4((vec2(i%${w},i/${w})+.5)/vec2(${w},${h})*2.-1.,0,1);gl_PointSize=1.;}`;
const BAKE_FRAGMENT = HEAD + hallField(HALL) + `flat in vec3 vP,vN;flat in float vStone;layout(location=0)out vec4 oWindow;layout(location=1)out vec4 oRest;
float all_(vec3 p){float d=field(p);return vStone<${STONE.oak}.?d:min(d,desk(p));}      // the desk may go elsewhere, so only the desk itself reckons with it
vec3 slope(vec3 p){vec2 e=vec2(.03,-.03);return e.xyy*all_(p+e.xyy)+e.yyx*all_(p+e.yyx)+e.yxy*all_(p+e.yxy)+e.xxx*all_(p+e.xxx);}
float free(vec3 o,vec3 d,float L){float s=.06,v=1.;for(int k=0;k<44;k++){float h=all_(o+d*s);if(h<.004)return 0.;v=min(v,.5+.5*h/(.014*s+.002));s+=clamp(h,.05,2.5);if(s>L-.3)break;}return v;}
void main(){vec3 N=vN;if(vStone<${STONE.fleece}.&&dot(slope(vP),N)<0.)N=-N;vec3 o=vP+N*.06;for(int k=0;k<5;k++){float m=all_(o);if(m>.04)break;o+=normalize(slope(o)+1e-6)*(.06-m);}
 vec3 t=normalize(abs(N.y)<.9?cross(N,vec3(0,1,0)):cross(N,vec3(1,0,0))),b=cross(N,t);
 float open=0.;for(int i=0;i<48;i++){float u=(float(i)+.5)/48.,f=float(i)*2.3999632;vec3 d=t*cos(f)*sqrt(u)+b*sin(f)*sqrt(u)+N*sqrt(1.-u);
  float s=.07,v=1.;for(int k=0;k<14;k++){float h=all_(o+d*s);if(h<.005){v=min(1.,s/3.);break;}s+=max(h,.04);if(s>3.)break;}open+=v*v;}open/=48.;
 vec4 q=vec4(0);for(int i=0;i<32;i++){float r=sqrt((float(i)+.5)/32.)*WR*.97,f=fract(float(i)*.61803399);vec3 d=vec3(-r*cos(f*3.14159265),r*sin(f*3.14159265),.45)-o;float L=length(d);d/=L;
  float g=max(dot(N,d),0.)*max(-d.z,0.)/(L*L);if(g>0.)q[int(f*4.)]+=g*free(o,d,L);}q*=WR*WR/16.;
 vec3 floors=vec3(0);for(int j=0;j<3;j++){float z0=j==0?1.6:j==1?7.:14.,z1=j==0?7.:j==1?14.:24.;
  for(int i=0;i<15;i++){vec3 d=vec3(float(i%3)*2.8-2.8,.05,mix(z0,z1,(float(i/3)+.5)/5.))-o;float L=length(d);d/=L;float g=max(dot(N,d),0.)*max(-d.y,0.)/(L*L+.4);if(g>0.)floors[j]+=g*free(o,d,L)*(z1-z0)*8.4/15./3.14159;}}
 oWindow=sqrt(clamp(q*3.,0.,1.));oRest=vec4(open,sqrt(clamp(floors*2.,0.,1.)));}`;

// ---- What the sunbeam meets first, seen along the sun through the window.
const ALONG = `float t=P.z/uSun.z;vec2 w=(P-uSun*t).xy/${SEEN};gl_Position=vec4(w.x,w.y*2.-1.,t/40.-1.,1);`;
const SHADOW_VERTEX = HEAD + `in vec3 aPos;uniform vec3 uSun,uMove;void main(){vec3 P=aPos+uMove;${ALONG}if(P.z<.2)gl_Position.z=2.;}`;
const SHADOW_FRAGMENT = HEAD + `out vec4 o;void main(){o=vec4(1);}`;

const LIGHT = `
uniform sampler2D uAverages,uTile;uniform highp sampler2DShadow uShadow;
uniform vec3 uSunLight;uniform vec4 uCandles[4];uniform float uTime;
const vec3 FLAME=vec3(1.,.40,.11);
// Sunlight that came through the glass, softened by the sun's width the further it has traveled.
vec3 sunlit(vec3 P,vec3 N){float d=(dot(N,-uSun)-.12)/.88;vec2 w=toWindow(P);if(d<=0.||dot(w,w)>1.06||w.y<-.03)return vec3(0);
 float t=P.z/uSun.z,blur=max(t*.0093*1.4,.07)/WR,lod=log2(blur/(2.*SPAN)*LAMP)-.4,lit=0.,first=6.2831853*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.0671106,.00583715))));vec3 c=vec3(0);
 for(int i=0;i<8;i++){float a=float(i)*2.3999632+first;vec2 o=sqrt((float(i)+.5)/8.)*vec2(cos(a),sin(a));c+=through(w+o*blur*.5,max(lod,0.));lit+=textureLod(uShadow,vec3(w/1.04*vec2(.5,1.)+vec2(.5,0)+o*.0024*vec2(1,2),(t-.12)/80.),0.)*.125;}
 // The arch's own shadow, as wide as the sun makes it. Away from the wall its outermost roll cuts the light first.
 float gap=(P.z-${n(HALL.face)})/uSun.z,soft=max(gap*.0195,.004),edge=${n(HALL.reveal)}-.13*smoothstep(.5,2.,gap);lit*=smoothstep(edge,edge-2.*soft,length((P-uSun*gap).xy));
 return c*.125*(.84+.34*min(gaps(w),1.6))*d*lit*uSunLight;}
vec3 candlelight(vec3 P,vec3 N,vec3 V,float rough,out vec3 shine){vec3 c=vec3(0);shine=vec3(0);
 for(int i=0;i<4;i++){vec4 k=uCandles[i];if(k.w<=0.)continue;vec3 l=k.xyz-P;float d2=dot(l,l);l/=sqrt(d2);float at=k.w/(d2+.06);c+=FLAME*max(dot(N,l)*.86+.14,0.)*at;
  vec3 h=normalize(l+V);shine+=FLAME*pow(max(dot(N,h),0.),mix(90.,8.,rough))*at*(1.-rough)*.4;}return c;}
// Leans a surface by the slope \`g\` that something on it has along the two directions q runs in.
vec3 leaned(vec3 P,vec3 N,vec2 q,vec2 g){vec3 dx=dFdx(P),dy=dFdy(P);vec2 ux=dFdx(q),uy=dFdy(q);vec3 a=cross(dy,N),b=cross(N,dx),T=a*ux.x+b*uy.x,B=a*ux.y+b*uy.y;float big=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));return normalize(N-(T*g.x+B*g.y)*big);}
`;

// Where the light from high up comes from, and how steeply it falls on the wall: meters toward the viewer for each one along the wall.
const HIGH_ = [-0.52, 0.72, 0.46], HIGH = HIGH_.map((v) => n(v / Math.hypot(...HIGH_))).join(), RISE = HIGH_[2] / Math.hypot(HIGH_[0], HIGH_[1]);
const HALL_VERTEX = HEAD + PROJECT + `in vec3 aPos;in vec3 aNormal;in vec3 aSurface;in vec4 aWindow,aRest;uniform sampler2D uAverages;uniform vec3 uSky,uSunLight,uMove;uniform float uRise;
out vec3 vP;centroid out vec3 vN,vGlow;out vec2 vUV;centroid out float vOpen,vSees;flat out int vStone;flat out float vOwn;
vec3 mean(int i){return texelFetch(uAverages,ivec2(i,0),0).rgb;}
void main(){vP=aPos+uMove;vN=aNormal;vUV=aSurface.xy;vStone=int(aSurface.z);vOwn=fract(aSurface.z);vOpen=aRest.x;vec4 q=aWindow*aWindow/3.;vec3 f=aRest.yzw*aRest.yzw/2.;
 // Stepping stones slide under the window with the page, so what they see of it is worked out here. They come up out of the water one after another.
 if(vStone==${STONE.step}){vP.y-=.35*(1.-smoothstep(0.,1.,uRise*1.6-vOwn*.6));vOpen=1.;q=vec4(0);f=vec3(0);
  for(int i=0;i<16;i++){float r=sqrt((float(i)+.5)/16.)*${n(HALL.glass * 0.97)},a=fract(float(i)*.61803399);vec3 d=vec3(-r*cos(a*3.14159265),r*sin(a*3.14159265),.45)-vP;float l=dot(d,d);q[int(a*4.)]+=max(dot(vN,d),0.)*max(-d.z,0.)/(l*l)*${n(HALL.glass ** 2 / 8)};}}
 vSees=dot(q,vec4(1));
 vec3 bounce=(f.x*mean(4)+f.y*mean(5)+f.z*mean(6))*uSunLight*.62;vGlow=(q.x*mean(0)+q.y*mean(1)+q.z*mean(2)+q.w*mean(3))*uSky*1.5;
 vGlow=mix(vec3(1.,.98,.95)*dot(vGlow,vec3(.4,.4,.2)),vGlow,.42)+mix(vec3(1.,.95,.88)*dot(bounce,vec3(.4,.4,.2)),bounce,.57)*.55;
 gl_Position=project(vP);}`;
const STONE_IN = `in vec3 vP;centroid in vec3 vN,vGlow;in vec2 vUV;centroid in float vOpen,vSees;flat in int vStone;flat in float vOwn;out vec4 o;uniform vec3 uFill;`;
const HALL_FRAGMENT = HEAD + NOISE + BEAM + LIGHT + STONE_IN + `uniform float uAbove;uniform sampler2D uCut;uniform vec4 uCutBox,uJoints[2];uniform vec3 uCourse,uHigh,uMove;uniform vec2 uCutAt;uniform sampler2D uWords;uniform vec4 uWordsAt,uLens0;uniform vec3 uCam0,uRight0,uUp0,uForward0;uniform vec2 uR;uniform float uSlid,uSmear;
// A joint w meters wide, at distance d from its middle: it thins out where it is finer than a pixel.
float gap(float d,float w,float px){return (1.-smoothstep(w*.5,w*.5+px*1.2,d))*min(1.,w*1.3/px);}
void main(){vec3 N=normalize(vN),V=normalize(uCam-vP);float far=length(uCam-vP);if(dot(N,V)<0.)N=-N;
 bool wedge=vStone==${STONE.wedge},shaft=vStone==${STONE.shaft},step_=vStone==${STONE.step};vec2 q=vUV,id=vec2(0),lift=vec2(0);vec3 alb=vec3(.082,.082,.092);float joint=0.;
 if(vStone==${STONE.pier}||shaft)q=abs(N.y)>.9?vP.xz:vec2(vUV.x,vP.y);
 if(wedge)q=vUV.yx;
 // The name over the window. It is cut into courses of their own: taller, dressed smooth, no joint in the way of a letter, and a roll above and below them. All this is measured in heights of a capital.
 bool front=vStone==${STONE.wall}&&vP.z<1.6&&abs(vP.x)<8.4;float T=uCutAt.x;vec2 on=vec2(vP.x,q.y-uCutAt.y)/T,at=(on-uCutBox.xy)/uCutBox.zw,ax=dFdx(at),ay=dFdy(at),deep=vec2(0);vec4 cut=front?textureGrad(uCut,at,ax,ay):vec4(.502,.502,0,1);
 float below=on.y-uCourse.x,over=below-uCourse.y*uCourse.z;bool dressed=front&&below>0.&&over<0.;
 vec2 foot=max(abs(dFdx(q)),abs(dFdy(q)))+1e-5,sharp=smoothstep(.02,.002,foot);float px=max(foot.x,foot.y); // how much stone a pixel covers, each way
 if(wedge){ // stones cut to the curve: every joint points at the middle of the arch, and steps half a stone from one molding to the next
  float m=floor(q.x/.64),t=q.y/.54+.5*mod(m,2.),f=fract(t),e=min(f,1.-f)*.54;id=vec2(floor(t),m);joint=gap(e,.006,foot.y);lift=vec2(0,f<.5?-1.:1.)*(1.-smoothstep(.003,.014,e))*.35;}
 else if(shaft){ // slender shafts are turned in drums as tall as a child, with no upright joints
  float t=q.y/1.5+vOwn*7.,f=fract(t),e=min(f,1.-f)*1.5;id=vec2(floor(t),vOwn*91.);joint=gap(e,.007,foot.y);lift=vec2(0,f<.5?-1.:1.)*(1.-smoothstep(.003,.014,e))*.35;}
 else if(step_){id=vec2(floor(vOwn*97.),3.);alb=vec3(.60,.55,.47);}                         // stepping stones, each a slab from a paler quarry
 else if(vStone>=${STONE.fleece}){id=vec2(5.,2.);alb=vec3(1.10,1.,.84);}                      // one small block of pale stone, with no joints
 else{vec2 m,side;                                                                          // how far off the nearest joints are, and on which side
  if(dressed){alb=vec3(.128,.123,.119);vec4 j=on.x-uJoints[int(below/uCourse.y)];int k=int(dot(step(0.,j),vec4(1)));vec2 to=vec2(k>0?j[k-1]:9.,k<4?-j[k]:9.);float row=floor(below/uCourse.y),up=below-row*uCourse.y;
   id=vec2(k+40,row+60.);m=vec2(min(to.x,to.y),min(up,uCourse.y-up))*T;side=vec2(to.x<to.y?-1.:1.,up*2.<uCourse.y?-1.:1.);}
  else{float ch=vStone==${STONE.vault}?.38:.627,y=(q.y+.055*sin(q.y*2.3+1.)+.03*sin(q.y*5.1))/ch+vOwn*3.,cy=floor(y),fy=y-cy,wide=vStone==${STONE.pier}?1.71:mix(1.045,1.995,h21(vec2(cy,9.))),x=q.x/wide+h21(vec2(cy,5.+vOwn))*7.,cx=floor(x),fx=x-cx;
   id=vec2(cx,cy);m=vec2(min(fx,1.-fx)*wide,min(fy,1.-fy)*ch);side=vec2(fx<.5?-1.:1.,fy<.5?-1.:1.);}
  float chip=.012*smoothstep(.70,.86,vn(q*13.)),worn=(.004*vn(q*9.)-.003*vn(q*26.)+chip)*(dressed?.4:1.),w=dressed?.004:.007;joint=max(gap(m.x-worn,w,foot.x),gap(m.y-worn,w,foot.y));
  lift=(m.x<m.y?vec2(side.x,0):vec2(0,side.y))*(1.-smoothstep(.004,.022,min(m.x,m.y)))*.42;}
 // What is written on the stepping stones is cut into them as well.
 vec2 size=uWordsAt.zw-uWordsAt.xy,spot=(vP.xz-uMove.xz-uWordsAt.xy)/size,sx=dFdx(spot),sy=dFdy(spot);float ink=0.;
 if(step_){vec2 by=max(foot,.004),e=by/size;
  // While the viewer flies, they run together along the way they went, as on film: line after line of dark words would flicker on the bright stone. What a pixel covers of them is drawn out by that.
  if(uSmear>0.){vec2 a=(gl_FragCoord.xy/uR*2.-1.)*uLens0.xy+uLens0.zw;vec3 r=uForward0+uRight0*a.x+uUp0*a.y;vec2 run=(vP.xz-(uCam0+r*(vP.y-uCam0.y)/r.y).xz+vec2(0,uSlid))*uSmear,gx=sx*size,gy=sy*size;
   vec3 c=vec3(gx.x*gx.x+gy.x*gy.x+run.x*run.x,gx.y*gx.y+gy.y*gy.y+run.y*run.y,gx.x*gx.y+gy.x*gy.y+run.x*run.y);float mid=.5*(c.x+c.y),off=length(vec2(.5*(c.x-c.y),c.z));vec2 way=normalize((c.x>c.y?vec2(mid+off-c.y,c.z):vec2(c.z,mid+off-c.x))+1e-12);
   sx=way*sqrt(mid+off)/size;sy=vec2(-way.y,way.x)*sqrt(max(mid-off,1e-12))/size;}
  ink=textureGrad(uWords,spot,sx,sy).r;
  deep=.012*vec2(textureGrad(uWords,spot-vec2(e.x,0),sx,sy).r-textureGrad(uWords,spot+vec2(e.x,0),sx,sy).r,textureGrad(uWords,spot-vec2(0,e.y),sx,sy).r-textureGrad(uWords,spot+vec2(0,e.y),sx,sy).r)/by;}
 if(vStone==${STONE.pier}&&abs(N.y)>.9&&vP.y>.36)joint=0.;                                // the narrow ledges of the base are too thin to show one
 vec4 fine=texture(uTile,q*.55+h21(id+float(vStone))*3.),wide_=texture(uTile,q*.09+.31),close=texture(uTile,q*3.1+h21(id+7.)*3.);
 fine=mix(fine,vec4((fine.rg-.5)*.55+(close.rg-.5)*1.1+.5,mix(fine.b,close.b,.45),mix(fine.a,close.a,.6)),smoothstep(.007,.0015,px)); // the grain, seen from close by
 // Stone from one quarry: neighbors differ a little, and what variety there is comes from soot and damp, meters across.
 float r1=h21(id+.5+float(vStone)*7.),r2=h21(id+17.3),stain=fbm(step_?q*.31+4.:vec2(q.x*.37,vP.y*.23)+vOwn*9.);
 alb*=r1<.03?.88:1.+(r1-.5)*.09;alb=mix(alb,alb*(r2<.2?vec3(1.10,.95,.78):vec3(.92,.98,1.06)),.14);alb*=mix(.74,1.10,smoothstep(.28,.66,stain))*mix(.78,1.13,wide_.b)*mix(.82,1.12,fine.b)*mix(.93,1.05,fine.a);
 if(!step_){alb*=mix(1.,.62,smoothstep(7.,17.,vP.y)*.7+.3*smoothstep(.55,0.,vOpen));alb*=1.-(vStone==${STONE.wall}?.22:.08)*smoothstep(.55,.8,texture(uTile,vec2(q.x*.35,vP.y*.03)).b);
  float run=texture(uTile,vec2(vP.x*.45,vP.y*.035)).b;if(vStone==${STONE.wall}&&vP.z<1.6)alb*=1.-.45*smoothstep(.45,.75,run)*smoothstep(3.,.0,vP.y);}
 alb=mix(alb,wedge||shaft?alb*.55:vec3(.40,.37,.32)*mix(.55,1.1,fine.b),joint*(dressed?0.:.25))*(dressed?1.-.45*joint:1.);
 if(front)alb*=1.-.68*smoothstep(.0,.30,cut.b);                                          // soot has settled in the depth of the strokes
 float wet=step_?smoothstep(.034,.016,vP.y+.012*(vn(q*9.)-.5)):smoothstep(.35,0.,vP.y);alb*=1.-.55*wet;   // where the water reaches, stone is dark
 if(!step_&&vStone<${STONE.face}){ // the slanting strokes of the chisel, seen only from close by: short, uneven, and no two equally deep
  float near=smoothstep(.0032,.0012,px),lean=.68+.16*(h21(id+3.3)-.5);vec2 to=vec2(sin(lean),cos(lean)),k=vec2(dot(q,vec2(to.y,-to.x)),dot(q,to));
  float t=k.y/.0125+1.6*vn(k*vec2(9.,26.)+id),u=k.x/.085+h21(vec2(floor(t),id.x+id.y*3.))*7.,deep=h21(vec2(floor(t),floor(u))+id*1.7),end=1.-pow(abs(fract(u)*2.-1.),6.);
  lift+=to*cos(fract(t)*6.2832+1.57)*.17*deep*deep*deep*end*near*smoothstep(.2,.6,vn(q*5.+id));}
 alb*=exp(-ink*vec3(4.6,5.,5.6));
 // How the grain of the stone breaks up light that rakes over it.
 float grit=1.+.22*(vn(q*1.8+3.)-.5)+.20*(vn(q*7.1)-.5)+.24*(vn(q*25.)-.5)*smoothstep(.030,.012,px)+.26*(vn(q*96.)-.5)*smoothstep(.009,.003,px);
 float ao=vOpen/(1.-.32*(1.-vOpen));ao*=ao*(1.-.5*ink);
 if(front){float e=(abs(below)<abs(over)?below:over)*T,r=.065,roll=sqrt(max(r*r-e*e,1e-4));if(abs(e)<r)deep.y=-e/roll*.8;else ao*=mix(.62,1.,smoothstep(r,r*2.2,abs(e)));
  deep-=(cut.rg*2.-1.004)*1.15;ao*=1.-.7*smoothstep(0.,.45,cut.b);}
 vec3 M=leaned(vP,N,q,((fine.rg-.5)*.34+lift)*sharp+deep),shine;
 // Most of the hall's light arrives from the window end, so let the relief lean on that.
 vec3 toWin=normalize(vec3(0,1.6,.5)-vP);float rel=clamp(1.+1.5*(dot(M,toWin)-dot(N,toWin)),.25,2.);
 vec3 E=vGlow*rel*mix(1.,grit,.6)+candlelight(vP,M,V,.88,shine)*mix(ao,1.,.25)+ao*(uSky*vec3(.0016,.0018,.0024)+vec3(.0005,.0005,.0006)+uFill*(1.36+.60*M.y+.68*max(dot(M,vec3(0,.567,.824)),0.)));
 E+=ao*dot(texelFetch(uAverages,ivec2(7,0),0).rgb,vec3(.4,.4,.2))*vec3(1.,.97,.92)*uSunLight*.0035;
 // By day light also falls in high up in the nave, out of sight. It rakes down over the whole of this wall from the left, so whatever is cut into it stands out: one side of a stroke is lit, the other lies in its own shade.
 if(vP.z<2.4){const vec3 l=vec3(${HIGH});float lit=dressed?smoothstep(.07,.13,.03*vn(q*3.)-over*T):1.;
  if(cut.b>0.)for(int i=1;i<=8;i++){float far_=float(i)*.02;lit=min(lit,smoothstep(-.015,.005,far_*${n(RISE)}+(textureGrad(uCut,at+normalize(l.xy)*far_/uCutBox.zw,ax,ay).b-cut.b)*${n(DEEP)}));}
  float falls=mix(1.2,.6,smoothstep(-8.,8.,vP.x))*smoothstep(1.5,11.,vP.y)*smoothstep(8.6,7.2,abs(vP.x));E+=uHigh*falls*max(dot(M,l),0.)*lit*(dressed?mix(1.,grit,.5):grit)*mix(ao,1.,.5)*(wedge?.5:1.);}
 vec3 sun=sunlit(vP+N*.05,normalize(mix(N,M,.35)))*grit;E+=max(mix(vec3(dot(sun,vec3(.35,.45,.2))),sun,1.12),0.)*step(1.7,vP.z)*(step_?1.35:.75);
 // Pale daylight falls on the stepping stones as well, from above and from the window's end, so that what is written on them can always be read.
 if(step_)E+=uAbove*vec3(1.,.97,.92)*mix(1.,.62,smoothstep(1.5,7.,abs(vP.x)))*(.30*M.y*M.y+.86*max(dot(M,vec3(-.23,.52,-.82)),0.))*mix(1.,grit,.9);
 // The glass itself lights the stone round it: strongest on the inner lip, fading with every step outwards.
 if(vP.z<2.2){float r=length(vP.xy),off=max(r-WR,0.);vec2 in_=-vP.xy/max(r,.01);vec3 near=vec3(0);for(int i=0;i<5;i++){float k=float(i)*.45;near+=bright(vP.xy/WR+in_*(off+.12+k)/WR,log2(uWinSize)-5.6+float(i)*.6)*(.34-.05*float(i));}
  E+=near*exp(-off*1.05)*(r<WR?.5*max(M.y,0.):.25+.75*max(dot(M,normalize(vec3(in_,.75))),0.));}
 if(step_)E*=1.+.55*clamp(deep.x*.4+deep.y,-1.,1.);                                       // the far edge of a stroke lies in shade, and the near one catches the light
 vec3 c=alb*E+shine*ao*.6;if(vStone==${STONE.bead})c*=.05;
 if(vP.z>1.6&&vStone<${STONE.fleece}){ // the window's sheen on stone that stands: broad on dressed blocks, narrower on the polished shafts
  float r=shaft?.34:.60;vec3 R=reflect(-V,M);if(R.z<-.02){float k=(vP.z-.1)/-R.z,b=r*k/WR;vec2 w=(vP+R*k).xy/WR;
   c+=textureLod(uLamp,vec2(.5)+wheel(w)/max(1.,length(w))*.3/(1.+b),log2(LAMP)-2.).rgb*uSky*6.2*smoothstep(1.+b,1.-min(b,.9),length(w))*smoothstep(-min(b,.9),min(b,.9),w.y)/(1.+b*b*4.)*(.04+.96*pow(1.-clamp(dot(V,M),0.,1.),5.))*(1.-r)*smoothstep(0.,.03,vSees)*ao*(1.-joint)*1.3;}}
 o=vec4(c,far);}`;

/** The picture of the one who is interviewed: its size in meters, where its middle is, and how far it reaches below the top of the desk. */
const PLATE = { w: 0.884, h: 0.655, x: 0.44, foot: 0.032 };

// ---- The desk, and the lamp on it. By day it is little more than an outline before the window; for the interview a soft light from the upper left finds it.
const KEYED = `
uniform vec3 uKeyFrom,uKeyRight,uKeyUp;uniform vec4 uKeyAt;                  // where it comes from, and the middle and half the width of what it sees
vec3 byKey(vec3 P){vec3 d=P-uKeyAt.xyz;return vec3(dot(d,uKeyRight),dot(d,uKeyUp),-dot(d,uKeyFrom)*.33)/uKeyAt.w;}
`;
const DESK_FRAGMENT = HEAD + NOISE + BEAM + LIGHT + STONE_IN + KEYED + stuffs(STONE) + `uniform vec3 uKey,uLampAt,uDesk,uSeat;uniform float uLit,uThere;uniform sampler2D uQuiet;uniform highp sampler2DShadow uKeyShadow;
// How much of the view from the desk toward X, blurred over so many meters, is taken up by the one who sits there.
float sitting(vec3 X,float wide){float lod=clamp(log2(wide*.45/${n(PLATE.w)}*float(textureSize(uQuiet,0).x)*.5),0.,5.),a=0.;
 for(int i=-2;i<=2;i++){vec2 p=vec2((X.x-uSeat.x+float(i)*wide*.45)/${n(PLATE.w)}+${n(PLATE.x)},(${n(PLATE.h - PLATE.foot)}-max(X.y-uSeat.y,0.))/${n(PLATE.h)});a+=textureLod(uQuiet,vec2(clamp(p.x,.03,.97)*.5+.5,clamp(p.y,.003,.996)),lod).g*(i==0?.30:abs(i)==1?.23:.12);}return a*uThere;}
float keyed(vec3 P,float soft){vec3 p=byKey(P)*.5+.5;float lit=0.,first=6.2831853*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.0671106,.00583715))));for(int i=0;i<8;i++){float a=float(i)*2.3999632+first;lit+=textureLod(uKeyShadow,vec3(p.xy+sqrt((float(i)+.5)/8.)*soft*vec2(cos(a),sin(a)),p.z-.0012),0.)*.125;}return lit;}
float shiny(vec3 M,vec3 V,vec3 l,float rough){vec3 h=normalize(l+V);float a=rough*rough,nl=max(dot(M,l),0.),nh=max(dot(M,h),0.),nv=max(dot(M,V),.02),k=a*.5;return min(a*a/(3.14159*pow(nh*nh*(a*a-1.)+1.,2.))/((nl*(1.-k)+k)*(nv*(1.-k)+k)*4.),40.)*nl;}
// Whether a ray gets past the desk's own body, which is solid all through as far as light is concerned.
float past(vec3 P,vec3 r){vec3 b=vec3(${n(DESK.long - 0.03)},${n(DESK.high / 2 - 0.006)},${n(DESK.deep - 0.03)}),m=1./(r+vec3(equal(r,vec3(0)))*1e-5),a=(uDesk-P)*m,k=abs(m)*b,t0=a-k,t1=a+k;return max(t0.x,max(t0.y,t0.z))<min(t1.x,min(t1.y,t1.z))&&min(t1.x,min(t1.y,t1.z))>0.?0.:1.;}
void main(){vec3 V=uCam-vP;float far=length(V);V/=far;vec3 N=normalize(vN);if(dot(N,V)<0.)N=-N;vec2 q=vUV,foot=(max(abs(dFdx(q)),abs(dFdy(q)))+1e-6)*(vStone==${STONE.rose}?.0212:1.);
 Made m=Made(vec3(.002),vec3(.01),.5,1.,vec2(0),vec3(0));if(vStone!=${STONE.bead})m=made(vStone,vOwn,q,foot);vec3 M=leaned(vP,N,q,m.lift),shine;float ao=vOpen*vOpen*m.dim,see=clamp(dot(M,V),0.,1.);vec3 F=m.f0+(1.-m.f0)*m.f0/max(m.f0.r,max(m.f0.g,m.f0.b))*pow(1.-see,5.)*pow(1.-m.rough,2.)*.8;
 vec3 E=vGlow+candlelight(vP,M,V,m.rough,shine)*mix(ao,1.,.25)+ao*(uSky*vec3(.0022,.0024,.0032)+uFill*(1.6+.9*M.y)),c=shine*ao;
 float key=keyed(vP+N*.004,.006)*mix(.34,1.,smoothstep(.15,.80,vP.y));E+=uKey*key*max(dot(M,uKeyFrom),0.)*m.dim+uKey*.05*ao*(.6+.4*M.y);c+=uKey*key*F*shiny(M,V,uKeyFrom,m.rough)*mix(m.dim,1.,.3);
 // The lamp throws its light down and lets a little out above.
 vec3 l=uLampAt-vP;float d2=dot(l,l);l/=sqrt(d2);float spread=smoothstep(.06,.55,l.y)+.12*smoothstep(-.2,-.8,l.y),lamp=uLit*spread/(d2+.006);
 if(vP.y<${n(DESK.high)}-.012){vec2 h=abs(vP.xz+l.xz*(${n(DESK.high)}-.012-vP.y)/max(l.y,.001)-uDesk.xz);if(h.x<${n(DESK.long + 0.02)}&&h.y<${n(DESK.deep + 0.02)})lamp=0.;}                          // but not through the top of the desk it stands on
 const vec3 WARM=vec3(1.,.60,.24);
 E+=WARM*lamp*max(dot(M,l),0.)*mix(m.dim,1.,.3);c+=WARM*lamp*F*shiny(M,V,l,max(m.rough,.3));E+=WARM*uLit*ao*.10/(d2+.35);
 E+=sunlit(vP+N*.03,M)*.75;c+=m.alb*E*.318;
 // Wax, leather and bronze mirror the window behind them, and whoever sits before it.
 vec3 R=reflect(-V,M);if(R.z<-.01&&past(vP,R)>.5){float k=(vP.z-.2)/-R.z,b=m.rough*m.rough*k*.9/WR+.002;vec2 w=(vP+R*k).xy/WR;float r=length(w);
  c+=bright(w/max(1.,r),clamp(log2(b/(2.*SPAN)*uWinSize),0.,8.))*smoothstep(1.+b,1.-min(b,.9),r)*smoothstep(-b,b,w.y)*F*mix(ao,1.,.4)*(1.-sitting(vP+R*((vP.z-uSeat.z)/-R.z),m.rough*m.rough*(vP.z-uSeat.z)/-R.z));}
 c+=F*ao*(uSky*.004+uKey*.03*smoothstep(-.2,1.,R.y));
 if(vStone==${STONE.amber})c+=m.glow*uLit*(.45+.95*exp(-d2*45.));
 o=vec4(c,far);}`;
/** What the key light sees: the desk, and whoever sits at it. */
const KEY_VERTEX = HEAD + KEYED + `in vec3 aPos;uniform vec3 uMove;void main(){gl_Position=vec4(byKey(aPos+uMove),1);}`;

// ---- The water: black stone under a hand's depth of it. It mirrors the hall, which is drawn a second time for it as the hall would look from below.
const WATER_VERTEX = HEAD + PROJECT + `out vec3 vP;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);vP=vec3((q.x*2.-1.)*${n(HALL.aisle)},0,q.y*${n(HALL.bays * HALL.bay + 8)});gl_Position=project(vP);}`;
const WATER_FRAGMENT = HEAD + NOISE + BEAM + LIGHT + VIEW + `in vec3 vP;out vec4 o;uniform sampler2D uMirror;uniform vec2 uR;uniform float uWalked,uCalm,uAbove,uLensed;uniform vec4 uRings[${CIRCLES}],uWaves[${WAVES}];
// How far the water leans under the waves that run over it. One too short to be told apart from here only spreads what the water mirrors: rough says how much, squared.
vec2 waves(vec2 q,vec2 foot,out float rough){vec2 s=vec2(0);rough=0.;for(int i=0;i<${WAVES};i++){vec4 w=uWaves[i];vec2 k=w.xy*foot,a=w.xy*w.w;float seen=exp(-.125*dot(k,k));s+=a*seen*cos(dot(w.xy,q)-w.z);rough+=.5*a.y*a.y*(1.-seen*seen);}return s;}
// How far the water leans where rings run over it.
vec2 rings(vec2 p){vec2 s=vec2(0);for(int i=0;i<${CIRCLES};i++){vec4 r=uRings[i];if(r.w<=.0002)continue;vec2 d=p-r.xy;float l=length(d),at=(l-r.z)/(1.+.3*r.z);s+=d/max(l,.02)*sin(at*13.)*exp(-at*at*5.)*r.w/(.35+l);}return s;}
// Light on the bed of shallow water gathers in bright threads.
float threads(vec2 p){float t=uTime*.16;p+=.45*vec2(vn(p*1.3+t),vn(p*1.3+vec2(9.,-t)));float a=abs(vn(p*2.1+t*.9)-.5),b=abs(vn(p*2.7+vec2(4.-t,7.))-.5);return .35+1.9*pow(1.-min(a+b,1.),7.);}
void main(){vec3 V=uCam-vP;float far=length(V);V/=far;vec2 uv=gl_FragCoord.xy/uR,q=vec2(vP.x,vP.z+uWalked);
 // The smallest ripples draw every mirrored thing out upright.
 float s=0.,rough;vec3 c=vec3(0);vec2 lean=waves(q,vec2(dFdx(q.x),dFdy(q.y)),rough)+rings(vP.xz);float wide=2.3*sqrt(1.4e-6+rough);
 if(uCalm>0.){s=max(textureLod(uMirror,uv,0.).a-far,.01);float all_=0.;vec3 sum=vec3(0);
  for(int i=-6;i<=6;i++){float f=float(i)/6.,g=exp(-2.6*f*f);vec3 r=reflect(-V,normalize(vec3(lean.x,1.,lean.y+f*wide)));vec3 H=vP+r*s,d=vec3(H.x,-H.y,H.z)-uCam;float z=dot(d,uForward);
   vec2 at=(vec2(dot(d,uRight),dot(d,uUp))/z-uLens.zw)/uLens.xy*.5+.5;sum+=min(textureLod(uMirror,clamp(at,.0005,.9995),0.).rgb,vec3(12.))*g;all_+=g;}
  c=sum/all_*mix(mix(.52,.06,smoothstep(.30,.85,V.y)),1.,pow(1.-clamp(V.y,0.,1.),3.))*uCalm;}
 // What the sun, once through the glass, finds on the black bed.
 vec3 bed=sunlit(vP+vec3(0,.02,0),normalize(vec3(lean.x*6.,1.,lean.y*6.)));c+=mix(vec3(.010,.011,.013),vec3(.030),smoothstep(.45,.75,fbm(q*.9)))*(bed*threads(q)*.75+uAbove*.10);
 o=vec4(c,far+s*uLensed);}`;

// ---- The wheel itself: iron bars with real depth, and the glass set back behind them.
const WHEEL_VERTEX = HEAD + PROJECT + `out vec3 vP;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);vP=vec3((q.x*2.-1.)*${n(HALL.lip + 0.05)},q.y*${n(HALL.lip + 0.05)},${n(FACE)});gl_Position=project(vP);}`;
const SKY = NOISE + `
uniform float uStars;
// Open sky, seen before the glass is in: a moon among clouds, and first light low down on the side where the sun comes up.
vec3 air(vec2 w){float low=clamp(.5-.42*w.y+.16*w.x,0.,1.),cloud=fbm(w*vec2(1.5,3.4)+3.);
 vec3 c=uSkyRaw*mix(3.3,1.,uStars)*mix(vec3(.26,.40,.82),vec3(2.3,1.45,.92),low*low*low)*mix(.42+1.15*cloud,.16+3.*cloud*cloud*cloud+.5*low*low,uStars); // at night the clouds stand out against the dark
 vec2 g=mat2(.82,.57,-.57,.82)*w*11.,i=floor(g),f=fract(g)-.5-.8*(vec2(h21(i+3.1),h21(i+8.7))-.5);float s=max(h21(i+21.)-.68,0.)/.32;
 float far=length(w-vec2(-.37,.43)),veil=smoothstep(.30,.72,cloud),disc=smoothstep(.078,.073,far)*(.42+.75*smoothstep(.25,.75,fbm(w*17.+2.)));
 c+=uStars*vec3(.80,.90,1.)*(disc*1.15*(1.-.6*veil)+.24*exp(-far*11.)*(.4+1.1*cloud)+.05*exp(-far*3.2));
 return c+vec3(.8,.9,1.)*uStars*s*s*s*exp(-dot(f,f)*2600.)*(1.-low)*smoothstep(.1,.3,far)*2.;}
vec3 sky(vec2 w,vec2 sunAt,vec3 light){ // what stands behind the glass, brightest toward the sun
 float up=.74+.30*w.y,glare=exp(-dot(w-sunAt,w-sunAt)*.85);return light*(up+2.1*glare)*2.8;}
`;
const BAND = [RINGS.at(-1).to, HALL.lip / HALL.glass];               // the rim, where the months' names stand
const WHEEL_FRAGMENT = HEAD + BEAM + LIGHT + SKY + `in vec3 vP;out vec4 o;uniform sampler2D uNames;uniform float uGilt,uAnswer,uSwing,uFocus;const float TOP=${n(RELIEF)};
// Height of the iron above the glass, in window radii: a splay, a roll beside every opening, then the flat of the bar.
float rise(vec2 p){float d=-clear(p);if(d<0.)return 0.;return (.082*smoothstep(0.,.030,d)+.034*sqrt(max(0.,1.-(d-.052)*(d-.052)/.00052))*step(.029,d)*step(d,.075)+.030*smoothstep(.085,.115,d))/WR;}
// The glass at a point of the wheel, out of focus by uFocus window radii. While the wheel turns its colors run together along the way they went, as on film with the shutter open: slab by slab they would flicker.
float look(int i){return uSwing*((float(i)+fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.0671106,.00583715)))))/18.-.5);}
vec4 glass(vec2 p,float px){vec4 g=texture(uWin,p/SPAN*.5+.5,log2(1.+2.*uFocus/px));if(uSwing<.002)return g;g=vec4(0);float lod=max(log2(uWinSize*max(uSwing/56.,px/4.)),0.);
 for(int i=0;i<18;i++){float a=look(i),c=cos(a),s=sin(a);g+=textureLod(uWin,mat2(c,s,-s,c)*p/SPAN*.5+.5,lod)/18.;}return g;}
void main(){vec3 V=normalize(uCam-vP);vec2 w=vP.xy/WR,p=wheel(w),v=wheel(-V.xy/V.z);if(length(vP.xy)>${n(HALL.lip + 0.04)})discard;
 float z=TOP,px=length(dFdx(p))+length(dFdy(p)),h=0.,cover=0.,deep_=TOP;vec2 at=p;bool found=false;
 for(int i=0;i<12;i++){h=rise(at);float c=(h-max(z,.0004))/(px*2.0);cover=max(cover,clamp(c+.5,0.,1.));if(c>0.&&!found){found=true;deep_=TOP-z;}z-=TOP/11.;at=p+v*(TOP-z);}
 if(found){float lo=max(deep_-TOP/11.,0.),hi=deep_;for(int i=0;i<5;i++){float m=(lo+hi)*.5;if(rise(p+v*m)>TOP-m)hi=m;else lo=m;}deep_=hi;}vec2 hit=p+v*deep_;
 float far=length(uCam-vP);vec2 sunAt=toWindow(uCam),back=p+v*TOP;vec3 behind=vec3(.0004),front=vec3(0);
 vec4 g=glass(back,px),grain=texture(uTile,(found?hit:back)*2.3);if(cover<1.&&length(back)<1.){vec2 out_=w-V.xy/V.z*TOP;behind=mix(air(out_),g.rgb*sky(out_,sunAt,uSky)*1.15,g.a);}
 if(cover>0.){at=found?hit:back;h=rise(at);float e=.0022;vec2 g=vec2(rise(at+vec2(e,0))-rise(at-vec2(e,0)),rise(at+vec2(0,e))-rise(at-vec2(0,e)))/(2.*e),gw=vec2(g.x*uTurn.x+g.y*uTurn.y,-g.x*uTurn.y+g.y*uTurn.x);vec3 N=normalize(vec3(-gw,1.)),shine;
  vec3 alb=vec3(.10,.09,.085)*mix(.6,1.15,grain.b);N=normalize(N+vec3((grain.rg-.5)*.35,0));float d=-clear(at),deep=smoothstep(.0,.03,h);
  vec2 in_=normalize(g+1e-5);vec3 spill=textureLod(uWin,(at-in_*.022)/SPAN*.5+.5,log2(uWinSize/110.)).rgb*uSky*sky(w,sunAt,vec3(.4))*exp(-max(d,0.)*26.)*1.3;
  vec3 avg=texelFetch(uAverages,ivec2(4,0),0).rgb+texelFetch(uAverages,ivec2(5,0),0).rgb,E=dot(avg,vec3(.4,.4,.2))*uSunLight*.004*(.55-.45*N.y+.35*N.z)+candlelight(vP,N,V,.8,shine)+uSky*vec3(.0009,.0010,.0014)+vec3(.0003)+vec3(.0014)*(.62+.38*N.y)+vec3(.002)*max(dot(N,vec3(-.448,.647,.617)),0.);
  front=alb*(E*mix(.45,1.,deep)+spill);
  // The months stand round the rim in gold leaf, and go round with it. Their letters run together like the glass.
  float r=length(at);if(uGilt>0.&&r>${n(BAND[0] + 0.004)}){const float MID=${n((BAND[0] + BAND[1]) / 2)},TALL=${n(BAND[1] - BAND[0])};float a=atan(at.x,at.y),y=(MID-r)/TALL,lod=max(log2(max(px*32.,uSwing*1.5)/TALL),0.),ink=0.,gold=0.;int looks=uSwing<.002?1:18;
   if(abs(y)<.5)for(int i=0;i<looks;i++){float b=looks>1?a+look(i):a,month=floor(b/.52359878+.5),k=textureLod(uNames,vec2(.5+(b-month*.52359878)*MID/TALL/8.,(mod(month,12.)+.5+y)/12.),lod).r/float(looks);ink+=k;gold+=mod(month,12.)==uAnswer?k*2.6:k;}
   front=mix(front,vec3(1.,.70,.30)*(uGilt*gold/max(ink,.001)*mix(.75,1.15,grain.b)*(.8+.4*N.y)+dot(spill,vec3(.3))),ink);}}
 behind/=1.+max(behind.r,max(behind.g,behind.b));front/=1.+max(front.r,max(front.g,front.b));vec3 c=mix(behind,front,cover);o=vec4(c/(1.-min(max(c.r,max(c.g,c.b)),.98)),far);}`;

// ---- Glass in the air. Each piece is a real slab: its outline comes from its neuron, and rays are walked through it, so it shows its thickness when it turns. What is seen
// through it is bent twice, by the chipped face it goes in at and the one it comes out of. On the way home it takes on the exact look of the field it becomes.
const SURROUND = `
uniform float uStars;
float strip(float x,float w){return .13/w*exp(-x*x/(w*w));}                                             // a strip of light, brightest in its middle
vec3 around_(vec3 P,vec3 dir,float blur){ // what a ray leaving the glass would meet
 vec3 c=uSky*vec3(.0022,.0024,.0036)+vec3(.0012,.0010,.0010);if(dir.y<0.)dir.y=-dir.y;                 // below there is only the water, which mirrors what is above
 if(dir.z<-.02){float k=(P.z-.12)/-dir.z,s=blur*k/WR;vec2 w=(P+dir*k).xy/WR;vec4 g=textureLod(uWin,wheel(w)/SPAN*.5+.5,clamp(log2(s/(2.*SPAN)*uWinSize),0.,9.));
  // The night sky and its moon, as out of focus as everything else in the glass.
  float low=clamp(.5-.42*w.y+.16*w.x,0.,1.),far=length(w-vec2(-.37,.43)),m=.075/(.075+s);
  vec3 air=uSkyRaw*mix(3.3,1.,uStars)*mix(vec3(.26,.40,.82),vec3(2.3,1.45,.92),low*low*low)*mix(1.,.55+.5*low*low,uStars)+uStars*vec3(.80,.90,1.)*(1.7*m*m*smoothstep(.078+s,.073-s*.6,far)+.24*exp(-far*9.)+.05*exp(-far*3.2));
  c+=mix(g.rgb/.46*air,g.rgb*uSky*6.2,g.a)*smoothstep(1.+s,.95-s,length(w));}
 // From both sides a little of the night comes in, or of the day: glass is seen by what it catches.
 float turn_=abs(atan(dir.x,-dir.z)),e=.03+blur*.6;c+=(uStars*vec3(.62,.80,1.25)*.85+uSky*.10)*(strip(turn_-1.18,.055+.7*e)+.7*strip(turn_-2.05,.040+.7*e))*smoothstep(.02,.16,dir.y)*smoothstep(.86,.62,dir.y);
 vec3 sun=through(toWindow(P),2.)*uSunLight*step(.2,P.z);c+=sun*pow(max(dot(dir,-uSun),0.),260.)*5.;
 for(int i=0;i<4;i++){vec4 k=uCandles[i];if(k.w<=0.)continue;vec3 l=k.xyz-P;float d2=dot(l,l);c+=FLAME*k.w*(26.*pow(max(dot(dir,l/sqrt(d2)),0.),420.)+.02)/(d2*.08+1.);}
 return c;}
// The same, but where the last picture shows what lies that way, it is taken from there. So many of its pixels run together as soft says.
uniform sampler2D uBefore;uniform float uSees;uniform vec2 uSeen;
vec3 beyond(vec3 P,vec3 dir,float blur,float soft){float k=60.,in_=0.;if(dir.z<0.)k=min(k,(P.z-.12)/-dir.z);if(dir.y<0.)k=min(k,max(P.y,.01)/-dir.y);k=max(min(k,(6.9-P.x*sign(dir.x))/max(abs(dir.x),1e-3)),0.);
 vec3 d=P+dir*k-uCam;vec2 at=(vec2(dot(d,uRight),dot(d,uUp))/max(dot(d,uForward),.05)-uLens.zw)/uLens.xy*.5+.5,p=at*vec2(textureSize(uBefore,0)),x=dFdx(p),y=dFdy(p),e=min(at-vec2(0,uSeen.x),vec2(1,uSeen.y)-at);
 in_=uSees*smoothstep(0.,.05,min(e.x,e.y))*smoothstep(.10,.25,dot(dir,uForward));vec3 seen_=in_>0.?textureLod(uBefore,at,.5*log2(max(max(dot(x,x),dot(y,y)),max(soft*soft,1.)))).rgb:vec3(0);
 return in_<1.?mix(around_(P,dir,blur),seen_,in_):seen_;}
`;
const PIECE_ATTRIBUTES = ["aAt", "aSpin", "aForm", "aMark", "aRaw", "aLife"];
// The lens has its focus some way off. Nearer than that and beyond it every point becomes a small disc: how wide, in meters, at a distance.
const FOCAL = `uniform vec2 uFocal;float spread(float far){return uFocal.x*abs(1.-far/uFocal.y);}
`;
const CLOSE = 7;                             // so many pieces by so many can be out of focus at a time. Each is drawn in focus first, on a sheet with a square for every one of them
const PIECE_VERTEX = HEAD + PROJECT + FOCAL + `in vec4 aAt,aSpin,aForm,aMark,aRaw,aLife;uniform float uSquare,uPixel;uniform int uFirst;
out vec3 vP;flat out mat3 vM;flat out vec4 vAt,vForm,vMark,vRaw,vLife;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec4 s=aSpin;int nth=gl_InstanceID+uFirst;
 vM=mat3(1.-2.*(s.y*s.y+s.z*s.z),2.*(s.x*s.y+s.w*s.z),2.*(s.x*s.z-s.w*s.y),2.*(s.x*s.y-s.w*s.z),1.-2.*(s.x*s.x+s.z*s.z),2.*(s.y*s.z+s.w*s.x),2.*(s.x*s.z+s.w*s.y),2.*(s.y*s.z-s.w*s.x),1.-2.*(s.x*s.x+s.y*s.y));
 vec3 c=uCam-aAt.xyz;float far=length(c),soft=uSquare>0.?0.:spread(far),wide=aAt.w*${n(HALL.glass)}*1.16+.02+soft*1.2;c/=far;
 vec3 r=normalize(cross(vec3(0,1,0),c)),u=cross(c,r);vP=aAt.xyz+(r*q.x+u*q.y)*wide;
 vAt=aAt;vForm=aForm;vMark=aMark;vRaw=aRaw;vLife=vec4(aLife.xy,soft,uSquare>0.?2.*wide/uSquare:far*uPixel);
 gl_Position=uSquare>0.?vec4((vec2(nth%${CLOSE},nth/${CLOSE})+q*.5+.5)*${n(2 / CLOSE)}-1.,0,1):project(vP);}`;
const PIECE_FRAGMENT = HEAD + NOISE + BEAM + LIGHT + VIEW + `vec3 sky(vec2 w,vec2 sunAt,vec3 light){float up=.74+.30*w.y,glare=exp(-dot(w-sunAt,w-sunAt)*.85);return light*(up+2.1*glare)*2.8;}
in vec3 vP;flat in mat3 vM;flat in vec4 vAt,vForm,vMark,vRaw,vLife;out vec4 o;
uniform sampler2D uOutline,uGlass,uEdge;uniform float uPixel,uHaze;const float LUMP=.125;` + SURROUND + `
float edge(vec2 p){float r=texture(uOutline,vec2(atan(p.x,p.y)/6.2831853,vMark.w)).r*LUMP*1.1;return (r-length(p))*.86;}
// The field a piece becomes: between two rings and two spokes. vForm holds where it begins and ends, how far it lies from the hub, and half its angle.
float home(vec2 p){p.y+=vForm.z;float r=length(p);return min(min(r-vForm.x,vForm.y-r),(vForm.w-abs(atan(p.x,p.y)))*r)-.004;}
// Struck from a thicker slab: the faces are chipped into shallow planes, each leaning its own way. The edges between them are rounded, and at least as wide as a pixel, px.
vec2 chips(vec2 q,float px,out float seam){vec2 c=floor(q),lean=vec2(0),next=lean;float d1=9.,d2=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 n=c+vec2(x,y),v=n+.15+.7*vec2(h21(n+3.7),h21(n+91.3))-q;float l=dot(v,v);
 if(l<d2){vec2 to=vec2(h21(n+5.1),h21(n+47.9))-.5+v*.55;if(l<d1){d2=d1;d1=l;next=lean;lean=to;}else{d2=l;next=to;}}}seam=sqrt(d2)-sqrt(d1);return mix(next,lean,.5+.5*smoothstep(0.,.03+2.*px,seam));}
float inside(vec3 p,float eo,float real,float T,float w,float bite){float e=(real<1.?mix(edge(p.xy),eo,real):eo)-bite;return min(e,(T*sqrt(clamp(e/w,0.,1.))-abs(p.z))*1.3);}
void main(){vec3 rd=normalize(vP-uCam);float g=vRaw.w,real=vMark.z,unit_=WR*g,far=length(vP-uCam),px=vLife.w/unit_,b=vLife.z/unit_,fire=vLife.x,eaten=vLife.y;
 vec3 ro=(uCam-vAt.xyz)*vM/unit_,d=rd*vM;if(abs(d.z)<.004)d.z=d.z<0.?-.004:.004;
 float T=LUMP*mix(.40,.04,real),R=vAt.w/g*1.12+b,m=dot(ro,d),q=m*m-dot(ro,ro)+R*R;if(q<0.)discard;q=sqrt(q);
 float tm=-ro.z/d.z,t0=max(tm-T/abs(d.z),-m-q),t1=min(tm+T/abs(d.z),-m+q);if(t1<=t0)discard;
 vec2 flat_=(ro+d*tm).xy;float eo=real>0.?home(flat_):0.,most=-1.,path=0.,hit=-1.,w=LUMP*mix(.55,.12,real),steps=uHaze>4.?6.:12.,dt=(t1-t0)/steps,bite=0.,top=tm,small=smoothstep(8.,4.,uHaze);   // what the lens blurs afterwards may be drawn more roughly
 // What is dropped is eaten away: holes first, then crumbs, then nothing.
 if(eaten>0.){vec2 s=flat_/LUMP;bite=LUMP*max(.66*eaten+3.6*eaten*(1.-eaten)*(.62*vn(s*3.3+vMark.x)+.38*vn(s*8.+vMark.x)-.5),0.);}
 for(float i=0.;i<=steps;i++){float t=t0+dt*i,m=inside(ro+d*t,eo,real,T,w,bite);if(m>most){most=m;top=t;}if(m>0.&&hit<0.)hit=t;}
 if(most<px+b)for(float h=dt*.5;h>dt*.1;h*=.5){float a=inside(ro+d*(top-h),eo,real,T,w,bite),z=inside(ro+d*(top+h),eo,real,T,w,bite);if(a>most){most=a;top-=h;}else if(z>most){most=z;top+=h;}}
 float cover=smoothstep(-px-b,px*.6+b,most);if(cover<=.004)discard;
 if(hit<0.)hit=top;else if(real<1.){float lo=hit-dt,hi=hit;for(int i=0;i<4;i++){float m=(lo+hi)*.5;if(inside(ro+d*m,eo,real,T,w,bite)>0.)hi=m;else lo=m;}hit=hi;}
 vec3 p=ro+d*hit;if((uCam+rd*hit*unit_).y<0.)discard;float side=d.z<0.?1.:-1.,k=LUMP*.10,seam,seam2,rough=b+1.5*px,fine=1./(1.+rough*rough/(LUMP*LUMP*.016));
 vec2 slope_=vec2(sqrt(clamp(edge(p.xy+vec2(k,0))/w,0.,1.))-sqrt(clamp(edge(p.xy-vec2(k,0))/w,0.,1.)),sqrt(clamp(edge(p.xy+vec2(0,k))/w,0.,1.))-sqrt(clamp(edge(p.xy-vec2(0,k))/w,0.,1.)))*T/(2.*k);
 float rim=smoothstep(.55,.05,edge(p.xy)/(LUMP*.86));vec2 cell=p.xy/LUMP*2.1+vMark.x+side*5.;float pq=px/LUMP*2.1;vec2 chip=chips(cell,pq,seam)*mix(.75,1.15,rim);if(rim*small>0.)chip+=rim*small*.55*chips(cell*2.7,pq*2.7,seam2);chip+=.25*(vec2(vn(cell*3.),vn(cell*3.+9.))-.5);
 vec3 N=normalize(vec3(-slope_*.6*(1.-real)+chip*fine*mix(1.6,.06,real),side));
 // Through the glass to the face behind it, and out there or by the rim. Blue is bent more than red.
 vec3 in_=refract(d,N,.667);float way=min((-side*T*.85-p.z)/in_.z,LUMP*1.5);vec3 p2=p+in_*max(way,0.);vec2 back=chips(p2.xy/LUMP*1.7+vMark.x-side*7.,pq*.8,seam2);
 float brim=smoothstep(w*.5,0.,edge(p2.xy))*(1.-real);vec3 N2=normalize(mix(vec3(back*fine*mix(1.5,.06,real),-side),vec3(normalize(p2.xy+1e-5),-side*.2),brim));
 vec3 red=refract(in_,-N2,1.47),blue=refract(in_,-N2,1.55);if(dot(red,red)<.5)red=reflect(in_,-N2);if(dot(blue,blue)<.5)blue=reflect(in_,-N2);
 float facing=clamp(-dot(N,d),.03,1.),F=.04+.96*pow(1.-facing,5.),s=.05+.25*(1.-fine),disc=vLife.z/(far*uPixel)*.7;vec3 P=uCam+rd*far,Nw=vM*N,shine;
 vec3 deep=max(vRaw.rgb*1.15,1e-4),tint=exp(log(deep)*clamp(length(p2-p)/(LUMP*.55),.42,1.9)*.74);
 vec3 sun=through(toWindow(P),2.)*uSunLight*step(.25,P.z),warm=candlelight(P,Nw,-rd,.45,shine),A=beyond(P,vM*red,s,disc),B=beyond(P,vM*blue,s,disc);
 vec3 c=tint*vec3(A.r,.5*(A.g+B.g),B.b)*(1.-F)+F*around_(P,reflect(rd,Nw),s)+pow(tint,vec3(.85))*sun*.42*(.10+.90*pow(abs(dot(Nw,uSun)),3.))+sqrt(tint)*(warm*.42+uSky*.004)+shine*.5;
 // Its own light is a small lamp behind it, as seen by the viewer. Every facet shows it somewhere else, or not at all.
 vec3 hue=vRaw.rgb/max(vRaw.r,max(vRaw.g,vRaw.b)),lamp=normalize(-ro)*LUMP*1.8-p2;float ahead=dot(lamp,red),off=(dot(lamp,lamp)-ahead*ahead)/(LUMP*LUMP),core=ahead>0.?exp(-off/.16):0.;c+=fire*hue*(.003+.028*exp(-off*1.1)+.20*core+.8*pow(core,5.))*(1.-real);
 if(eaten>0.)c+=hue*exp(-max(most,0.)/(LUMP*.04))*smoothstep(.1,.7,eaten)*.22;
 c*=mix(1.,.90+.10*smoothstep(0.,.08,seam),(1.-real)*fine);
 if(real>0.){vec2 at=flat_+vec2(0,vForm.z),s=vec2(sin(vMark.y),cos(vMark.y)),uv=(at.x*vec2(s.y,-s.x)+at.y*s)/SPAN*.5+.5;float open=smoothstep(-px,px,clear((uv*2.-1.)*SPAN)/WR);
  vec4 e=texture(uEdge,uv);vec3 m=texture(uGlass,uv).rgb*2.*mix(.86,1.,e.z)*open;c=mix(c,m*sky(P.xy/WR,toWindow(uCam),uSky)*1.15*mix(.5,1.,real)+c*.25*(1.-real),real);}
 o=vec4(c*cover,cover);}`;

/** A piece that is out of focus: its square of the sheet, every point of it spread over a disc. */
const CLOSEUP_VERTEX = HEAD + PROJECT + FOCAL + `in vec4 aAt;out vec2 vUV;flat out vec2 vSquare;flat out float vDisc;uniform int uFirst;
void main(){int nth=gl_InstanceID+uFirst;vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec3 c=uCam-aAt.xyz;float far=length(c),soft=spread(far),wide=aAt.w*${n(HALL.glass)}*1.16+.02;c/=far;vec3 r=normalize(cross(vec3(0,1,0),c)),u=cross(c,r);
 vUV=q*(1.+soft*1.05/wide)*.5+.5;vDisc=soft/wide*.5;vSquare=vec2(nth%${CLOSE},nth/${CLOSE});gl_Position=project(aAt.xyz+(r*q.x+u*q.y)*(wide+soft*1.05));}`;
const CLOSEUP_FRAGMENT = HEAD + `in vec2 vUV;flat in vec2 vSquare;flat in float vDisc;out vec4 o;uniform sampler2D uSheet;uniform float uSquare;
void main(){vec4 c=vec4(0);float all_=0.,lod=max(log2(vDisc*uSquare*.42),0.),first=6.2831853*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.0671106,.00583715))));
 for(int i=0;i<32;i++){float r=sqrt((float(i)+.5)/32.),a=float(i)*2.3999632+first,w=.8+.5*r*r;vec2 at=vUV+vDisc*r*vec2(cos(a),sin(a));all_+=w;if(at==clamp(at,.008,.992))c+=w*textureLod(uSheet,(vSquare+at)/${CLOSE}.,lod);}
 o=c/all_;if(o.a<.003)discard;}`;

// ---- The one who is interviewed: a moving picture, upright behind the desk. The left half of each frame holds the colors and the right half how solid each
// point is. The light is the hall's own: the lamp on one side, the day on the other, and the window from behind.
const SITS = `uniform vec3 uSeat;out vec3 vP;out vec2 vUV,vAt;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);vAt=vec2((q.x-${n(PLATE.x)})*${n(PLATE.w)},mix(-.5,${n(PLATE.h - PLATE.foot)},q.y));vP=uSeat+vec3(vAt,0);vUV=vec2(q.x,(${n(PLATE.h - PLATE.foot)}-vAt.y)/${n(PLATE.h)});vec3 P=vP;`;
const GUEST_VERTEX = HEAD + PROJECT + SITS + `gl_Position=project(P);}`;
/** Their shadow: the same picture, seen along the sun, or from the key light. */
const GUEST_SHADOW_VERTEX = HEAD + `uniform vec3 uSun;` + SITS + ALONG + `}`;
const GUEST_KEY_VERTEX = HEAD + KEYED + SITS + `gl_Position=vec4(byKey(P),1);}`;
const GUEST_SHADOW_FRAGMENT = HEAD + `in vec3 vP;in vec2 vUV,vAt;out vec4 o;uniform sampler2D uQuiet;void main(){if(texture(uQuiet,vec2(clamp(vUV.x,.008,.992)*.5+.5,clamp(vUV.y,.003,.996))).g<.5)discard;o=vec4(1);}`;
const GUEST_FRAGMENT = HEAD + BEAM + `in vec3 vP;in vec2 vUV,vAt;out vec4 o;uniform sampler2D uQuiet,uFilm,uScene;uniform float uTalks,uSolid,uThere,uApart;uniform vec3 uSunLight,uFront;
vec2 half_(vec2 q,float k){return vec2(clamp(q.x,.008,.992)*.5+k,clamp(q.y,.003,.996));}
float solid(vec2 q,float lod){vec2 p=half_(q,.5);return mix(textureLod(uQuiet,p,max(lod-1.,0.)).g,textureLod(uFilm,p,lod).g,uTalks);}
void main(){vec2 p=half_(vUV,0.),m=half_(vUV,.5);float far=length(uCam-vP),a=mix(texture(uQuiet,m).g,texture(uFilm,m).g,uTalks)*uThere;
 if(uApart>.5)a*=smoothstep(far-.022,far-.008,texelFetch(uScene,ivec2(gl_FragCoord.xy),0).a);          // the desk and the lamp stand before them
 if(uSolid>.5){if(a<.5)discard;o=vec4(0,0,0,far);return;}
 if(a<.004)discard;
 vec3 c=mix(texture(uQuiet,p).rgb,texture(uFilm,p).rgb,uTalks);c*=c*(c*.305306+.682171)+.012523;                                   // the light it was filmed in
 float near=clamp((.21-vAt.y)/.235,0.,1.),edge=clamp(a-solid(vUV,2.7),0.,1.)*2.,top=clamp(.5+2.*(solid(vUV+vec2(0,.02),3.4)-solid(vUV-vec2(0,.02),3.4)),0.,1.5);
 c*=uFront*mix(vec3(1.22,.90,.60),vec3(.72,.92,1.10),smoothstep(-.34,.34,vAt.x))*mix(1.11,.42,near);
 // What the window and its beams leave on the outline of someone who has their back to them.
 vec3 rd=normalize(vP-uCam);vec2 w=(vP+rd*(vP.z-.12)/max(-rd.z,.05)).xy/WR;float r=length(w);
 c+=edge*top*(seen(w/max(r,1.05),log2(uWinSize)-4.)*exp(-max(r-1.,0.)*2.)*.22+through(toWindow(vP),3.)*uSunLight*.02+.004);
 o=vec4(c*a,a);}`;

// ---- Candles in the water: wax, wick, a flame that never stands quite still and its halo. They come up out of it as they are lit.
const CANDLE_VERTEX = HEAD + PROJECT + `in vec4 aStand,aShape;uniform vec4 uCandles[4],uFlames;out vec2 vQ;flat out vec4 vShape;flat out float vSunk;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);int g=int(aShape.w);vShape=vec4(aShape.xyz,uFlames[g]);vSunk=(1.-smoothstep(0.,.30,uFlames[g]))*(aShape.x+.03);if(uFlames[g]<.004){gl_Position=vec4(2,2,2,1);return;}vec3 at=vec3(uCandles[g].x,-vSunk,uCandles[g].z)+aStand.xyz;float w=.20,h=aShape.x+.36;vQ=vec2((q.x*2.-1.)*w,q.y*h);
 vec3 r=normalize(cross(vec3(0,1,0),uCam-at));gl_Position=project(at+r*vQ.x+vec3(0,vQ.y,0));}`;
const CANDLE_FRAGMENT = HEAD + NOISE + `in vec2 vQ;flat in vec4 vShape;flat in float vSunk;uniform float uTime,uPixel;uniform vec3 uSky;out vec4 o;
void main(){if(vQ.y<vSunk)discard;float H=vShape.x,r=vShape.y,seed=vShape.z,lit=vShape.w,px=max(uPixel*2.,fwidth(vQ.x));vec2 p=vQ;
 float lip=H-.004*vn(vec2(p.x*90.+seed,3.)),body=min(min(r-abs(p.x),lip-p.y),p.y),a=smoothstep(-px,px,body);
 float nx=clamp(p.x/r,-1.,1.),down=H-p.y;vec3 c=vec3(.62,.50,.34)*(.012*uSky*(1.-.5*nx*nx)+vec3(1.,.46,.15)*lit*(.95*exp(-down*20.)+.30*exp(-down*5.))*(1.-.45*nx*nx));
 float gust=vn(vec2(uTime*1.7+seed*9.,seed)),quick=vn(vec2(uTime*7.+seed*5.,seed+4.)),big=.085+.6*r;vec2 f=p-vec2(0,H+.010);f.x-=((gust-.5)*.34+(quick-.5)*.07)*big*clamp(f.y/big,0.,1.);
 float tall=big*(.82+.3*gust)*(.45+.55*lit)*step(.01,lit)+.0001,y=f.y/tall,wide=tall*.205*sqrt(max(0.,y+.12))*pow(max(0.,1.-y),.75)*2.1,e=y>-.12&&y<1.?wide-abs(f.x):-1.,fire=smoothstep(-px*.6,px*.6+.003,e);
 vec3 flame=mix(vec3(5.2,1.5,.25),vec3(15.,11.2,4.9),smoothstep(.0,.010,e)*smoothstep(1.05,.25,y))*smoothstep(-.12,.22,y);
 float wick=smoothstep(px,-px,abs(p.x)-.0016)*step(H-.004,p.y)*step(p.y,H+.016);c=mix(c,vec3(.004),wick*(1.-lit*.6));a=max(a,wick);
 float near=length((f-vec2(0,tall*.42))*vec2(1.,.80)),halo=lit*(.34*exp(-near*44.)+.018*exp(-near*12.))*smoothstep(.20,.02,near);
 c=c*a*(1.-fire)+flame*fire*step(.01,lit)+vec3(1.,.44,.13)*halo*(1.-a*.6);a=max(a,fire);if(a<=.003&&halo<=.0004)discard;o=vec4(c,a);}`;

// ---- Glitter: specks of glass, thrown and then carried by the air. They turn as they fall, and flash when they face the light.
const SPARK_ATTRIBUTES = ["aFrom", "aThrown", "aLook"];
const SPARK_VERTEX = HEAD + PROJECT + FOCAL + `in vec4 aFrom,aThrown,aLook;uniform float uNow,uPixel,uClear;out vec3 vC;flat out float vSoft;
void main(){float age=uNow-aFrom.w,t=age/aThrown.w,i=float(gl_VertexID);gl_PointSize=1.;gl_Position=vec4(2,2,2,1);if(t<0.||t>=1.)return;
 vec3 P=aFrom.xyz+aThrown.xyz*(1.-exp(-1.8*age))/1.8+.09*age*vec3(sin(i*1.7+age*1.9),.7*sin(i*2.9+age*1.5),cos(i*3.1+age*1.7));P.y-=.13*age*age;if(P.y<.004)return;
 float d=length(P-uCam),glint=.22+2.6*pow(.5+.5*sin(i*5.7+age*(5.+6.*fract(i*.618))),14.),own=aLook.w/(d*uPixel),soft=spread(d)/(d*uPixel),wide=max(sqrt(own*own+soft*soft),.8);
 vSoft=soft/wide;gl_PointSize=min(2.4*wide,70.);vC=aLook.rgb*glint*smoothstep(0.,.08,t)*(1.-t)*min(1.,own*own/(wide*wide)*1.6)*smoothstep(uClear+.4,uClear+2.6,d);gl_Position=project(P);}`;
const SPARK_FRAGMENT = HEAD + `in vec3 vC;flat in float vSoft;out vec4 o;void main(){float r=length(gl_PointCoord*2.-1.)*1.2,a=mix(exp(-r*r*3.2),smoothstep(1.08,.92,r)*(.75+.5*r*r),smoothstep(.75,.95,vSoft));o=vec4(vC*a,0);}`;

// ---- Dust: seen only where the light finds it.
const DUST_VERTEX = HEAD + PROJECT + NOISE + BEAM.replace("uniform vec3 uCam,uSun;", "uniform vec3 uSun;") + `uniform float uTime,uPixel,uClear;uniform vec3 uSunLight;out vec3 vC;
void main(){float i=float(gl_VertexID);vec3 r=vec3(h11(i+.5),h11(i+71.3),h11(i+193.7)),v=vec3(h11(i+7.1)-.5,h11(i+17.9)*-.35-.05,h11(i+29.3)-.5);
 vec3 P=vec3(-5.2,.1,1.2)+fract(r+v*uTime*vec3(.012,.018,.012)+.004*sin(uTime*.6+i))*vec3(10.4,7.5,14.);vec3 L=through(toWindow(P),2.5)*uSunLight;
 float d=length(P-uCam),size=mix(.0035,.0085,r.x*r.x)*(d<3.?1.6:1.),px=size/(d*uPixel);gl_PointSize=clamp(px,1.6,9.);vC=L*.085*min(1.,px*px/2.56)*smoothstep(.6,1.6,d)*step(uClear,d);gl_Position=project(P);if(dot(L,L)<1e-5)gl_Position=vec4(2,2,2,1);}`;
const DUST_FRAGMENT = HEAD + `in vec3 vC;out vec4 o;void main(){vec2 q=gl_PointCoord*2.-1.;float a=smoothstep(1.,.2,length(q));o=vec4(vC*a,0);}`;

// ---- The lens, for the interview and for the glass right before the viewer: whatever lies further away than uSoft.x meters is out of focus, by uSoft.y pixels, and nothing nearer bleeds into it.
const BLUR = HEAD + `out vec4 o;uniform sampler2D uScene;uniform vec2 uR,uSoft;uniform float uCoarse;
void main(){vec2 uv=gl_FragCoord.xy/uR,px=1./vec2(textureSize(uScene,0));vec3 c=vec3(0);float t=0.;
 for(int i=0;i<40;i++){float a=float(i)*2.3999632;vec4 k=textureLod(uScene,uv+sqrt((float(i)+.5)/40.)*uSoft.y*vec2(cos(a),sin(a))*px,uCoarse);float w=step(uSoft.x,k.a)*(.7+.3*float(i)/40.);c+=min(k.rgb,vec3(9.))*w;t+=w;}
 o=t>0.?vec4(c/t,1):vec4(textureLod(uScene,uv,0.).rgb,0);}`;
const FOCUS = HEAD + `out vec4 o;uniform sampler2D uScene,uBlurred;uniform vec2 uR,uSoft;
void main(){vec2 uv=gl_FragCoord.xy/uR;o=texelFetch(uScene,ivec2(gl_FragCoord.xy),0);if(o.a>=uSoft.x)o.rgb=mix(o.rgb,texture(uBlurred,uv).rgb,smoothstep(.4,1.6,uSoft.y));}`;

// ---- Light spreading in the eye, then film.
const DOWN = HEAD + `out vec4 o;uniform sampler2D uS;uniform vec2 uR;uniform int uFirst;
vec3 k(vec2 q){vec3 c=min(textureLod(uS,q,0.).rgb,vec3(40.));return uFirst==1?c/(1.+max(c.r,max(c.g,c.b))*.12):c;}
void main(){vec2 uv=gl_FragCoord.xy/uR,h=.5/uR;vec3 c=k(uv)*4.+k(uv+h)+k(uv-h)+k(uv+vec2(h.x,-h.y))+k(uv+vec2(-h.x,h.y));o=vec4(c/8.,1);}`;
const UP = HEAD + `out vec4 o;uniform sampler2D uS;uniform vec2 uR;void main(){vec2 uv=gl_FragCoord.xy/uR,h=.5/vec2(textureSize(uS,0));vec3 c=texture(uS,uv+vec2(-h.x*2.,0)).rgb+texture(uS,uv+vec2(h.x*2.,0)).rgb+texture(uS,uv+vec2(0,h.y*2.)).rgb+texture(uS,uv-vec2(0,h.y*2.)).rgb;
 c+=2.*(texture(uS,uv+h).rgb+texture(uS,uv-h).rgb+texture(uS,uv+vec2(h.x,-h.y)).rgb+texture(uS,uv+vec2(-h.x,h.y)).rgb);o=vec4(c/12.,1);}`;
const FINISH = HEAD + NOISE + VIEW + `out vec4 o;uniform sampler2D uScene,uShafts,uBloom,uNear,uFar;uniform vec2 uR;uniform float uExposure,uShutter,uSlid;uniform vec3 uCam,uCam0,uRight0,uUp0,uForward0;uniform vec4 uLens0;
// How far a point of the picture has moved since the last one while the viewer flies, drawn out along its way as a film camera would. The floor slides as well, by uSlid.
vec3 swept(vec2 uv){vec4 here=texture(uScene,uv);vec3 P=uCam+ray(uv)*here.a,d=P+vec3(0,0,uSlid*smoothstep(.5,2.,P.z))-uCam0;float z=dot(d,uForward0);if(z<.1)return here.rgb+texture(uShafts,uv).rgb;
 vec2 by=(uv-((vec2(dot(d,uRight0),dot(d,uUp0))/z-uLens0.zw)/uLens0.xy*.5+.5))*uShutter;by*=min(1.,.04/max(length(by),1e-5));
 float jit=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.0671106,.00583715))))-.5;vec3 c=vec3(0);for(int i=0;i<9;i++){vec2 q=uv+by*((float(i)+.5+jit)/9.-.5);c+=min(textureLod(uScene,q,0.).rgb,vec3(12.))+textureLod(uShafts,q,0.).rgb;}return c/9.;}
void main(){vec2 uv=gl_FragCoord.xy/uR;vec3 c=uShutter>0.?swept(uv):texture(uScene,uv).rgb+texture(uShafts,uv).rgb,near_=texture(uNear,uv).rgb;
 c=(c*.945+near_*.11+texture(uBloom,uv).rgb*.02+texture(uFar,uv).rgb*.006)*uExposure;
 c*=1.-.3*smoothstep(.35,1.25,length((uv-.5)*vec2(uR.x/uR.y,1.)));c=max(mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.1),0.);
 // Half of it keeps the color as light grows too bright for the paper, half lets it run to white.
 float m=max(c.r,max(c.g,c.b))+1e-6;c=mix(c*((1.-exp(-m*1.18))/m),1.-exp(-c*1.18),.5);c=mix(12.92*c,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));
 vec2 p=gl_FragCoord.xy;vec3 a=vec3(h21(p+.5),h21(p+91.7),h21(p+37.3)),b=vec3(h21(p+171.1),h21(p+211.9),h21(p+13.7));o=vec4(c+(a+b-1.)/255.,1);}`;

export const SHADERS = { LAMP, AVERAGES, TABLE, SHAFTS, TILE, BAKE_VERTEX, BAKE_FRAGMENT, SHADOW_VERTEX, SHADOW_FRAGMENT, KEY_VERTEX, HALL_VERTEX, HALL_FRAGMENT, DESK_FRAGMENT, WATER_VERTEX, WATER_FRAGMENT, WHEEL_VERTEX, WHEEL_FRAGMENT, PIECE_ATTRIBUTES, PIECE_VERTEX, PIECE_FRAGMENT, CLOSE, CLOSEUP_VERTEX, CLOSEUP_FRAGMENT, GUEST_VERTEX, GUEST_FRAGMENT, GUEST_SHADOW_VERTEX, GUEST_KEY_VERTEX, GUEST_SHADOW_FRAGMENT, CANDLE_VERTEX, CANDLE_FRAGMENT, SPARK_ATTRIBUTES, SPARK_VERTEX, SPARK_FRAGMENT, DUST_VERTEX, DUST_FRAGMENT, BLUR, FOCUS, DOWN, UP, FINISH };
