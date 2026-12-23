// Everything that draws the hall. One picture of the window (uWin) lights all of it: glass, shafts, floor and stone.
import { HEAD, NOISE } from "./gl.js?v=14";
import { DESK, STONE, hallField } from "./hall.js?v=14";
import { PANE } from "./glass.js?v=14";

export const SPAN = 1.02;                  // the window picture reaches this far, in window radii
const PAVING = 1.12;                       // side of a paving stone, in meters
const n = (x) => x.toFixed(4);

/** Every shader, written for one set of hall proportions. */
export function shaders(HALL) {

const BEAM = `
const float WY_=${n(HALL.windowY)},WR_=${n(HALL.glass)},SPAN=${n(SPAN)};
uniform sampler2D uWin,uLamp;uniform vec3 uCam,uSun;uniform vec2 uTurn;uniform float uWinSize;const float LAMP=512.;
vec2 toWindow(vec3 P){return ((P-uSun*(P.z/uSun.z)).xy-vec2(0,WY_))/WR_;}   // back up the sunbeam to the glass, in window radii
vec2 wheel(vec2 w){return vec2(w.x*uTurn.x-w.y*uTurn.y,w.x*uTurn.y+w.y*uTurn.x);} // into the turned wheel's own axes
vec3 through(vec2 w,float lod){vec2 q=wheel(w)/SPAN*.5+.5;return textureLod(uLamp,q,lod).rgb*smoothstep(1.02+.004*exp2(lod),1.-.004*exp2(lod),length(w));}    // sunlight it colors
// The sun comes through gaps in the cloud outside. Each gap makes a beam of its own, the color of the panes it falls on.
const vec4 GAPS[11]=vec4[11](vec4(-.78,.34,139.,2.18),vec4(-.49,.64,139.,1.75),vec4(-.37,-.69,41.,1.36),vec4(-.36,.47,41.,.80),vec4(-.14,.30,200.,3.12),vec4(0.,.14,62.,1.2),vec4(.09,-.04,139.,1.4),vec4(.16,-.18,62.,1.63),vec4(.31,-.43,41.,1.36),vec4(.66,-.19,139.,1.48),vec4(.80,.10,139.,2.72));
float gaps(vec2 w){float s=0.;for(int i=0;i<11;i++){vec2 d=w-GAPS[i].xy;s+=GAPS[i].w*exp(-dot(d,d)*GAPS[i].z);}return s;}
uniform vec3 uSky,uSkyRaw;
// What the eye sees at the window: daylight through glass, or bare sky where a seat is still empty.
vec3 seen(vec2 w,float lod){vec4 g=textureLod(uWin,wheel(w)/SPAN*.5+.5,lod);return mix(g.rgb/.46*uSkyRaw,g.rgb*uSky*6.2,g.a)*step(length(w),1.);}
`;

const VIEW = `
uniform vec3 uRight,uUp,uForward;uniform vec4 uLens;                  // half-width, half-height, shift x, shift y (at distance 1)
vec3 ray(vec2 uv){vec2 s=uv*2.-1.;return normalize(uForward+uRight*(s.x*uLens.x+uLens.z)+uUp*(s.y*uLens.y+uLens.w));}
`;
const PROJECT = `
uniform vec3 uCam,uRight,uUp,uForward;uniform vec4 uLens;
vec4 project(vec3 P){vec3 d=P-uCam;float z=dot(d,uForward);return vec4((dot(d,uRight)-uLens.z*z)/uLens.x,(dot(d,uUp)-uLens.w*z)/uLens.y,z*1.0020-.2002,z);}
`;

// ---- Once per window: how far each point of the stone is from the nearest opening.
const STONE_VERTEX = HEAD + `
in vec4 aSeat,aForm;uniform float uSpan;out vec2 vP;flat out vec4 vForm;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vP=q*(aSeat.w+.09);float s=sin(aSeat.z),c=cos(aSeat.z);vForm=aForm;
 gl_Position=vec4((aSeat.xy+vec2(vP.x*c+vP.y*s,-vP.x*s+vP.y*c))/uSpan,0,1);}`;
const STONE_FRAGMENT = HEAD + `in vec2 vP;flat in vec4 vForm;out vec4 o;` + PANE + `
void main(){float s;o=vec4(-opening(vP,vForm.x,vForm.y,vForm.z,vForm.w,s),0,0,1);}`;

// ---- The window picture starts as open sky wherever stone has not grown yet and no glass is seated.
const SKYHOLE = HEAD + `out vec4 o;uniform sampler2D uStoneMap;uniform vec2 uR;uniform float uGrow;
void main(){vec2 uv=gl_FragCoord.xy/uR,p=(uv*2.-1.)*${n(SPAN)};float r=length(p),d=texture(uStoneMap,uv).r,keep=mix(.13,0.,clamp(uGrow*1.6-r*.6,0.,1.));
 float open=(1.-smoothstep(-.002,.002,d-keep))*step(r,.991);o=vec4(vec3(.42,.46,.50)*open,0.);}`;

// ---- The light the window throws. True white glass passes a dozen times more light than blue and would bleach
// every beam, so white is held back and the deep colors are lifted toward it.
const LAMP = HEAD + `out vec4 o;uniform sampler2D uWin;uniform vec2 uR;uniform float uWinSize;
void main(){vec4 t=textureLod(uWin,gl_FragCoord.xy/uR,log2(uWinSize/uR.x));vec3 c=t.rgb/max(t.a,.05);float lo=min(c.r,min(c.g,c.b));vec3 d=c-.55*lo;float m=max(d.r,max(d.g,d.b));
 vec3 lit=d/max(m,1e-4)*pow(m,.60)*1.05;o=vec4(mix(t.rgb*vec3(.50,.45,.38),lit*t.a,t.a),1);}`;

// ---- Averages of the window picture that light the hall: four quarters, three stretches of floor, the whole.
const AVERAGES = HEAD + `out vec4 o;` + BEAM + `uniform vec4 uZones;
void main(){int i=int(gl_FragCoord.x);float top=log2(LAMP);vec3 c=vec3(0);
 if(i<4){vec2 q=vec2(i==0||i==2?-.45:.45,i<2?-.45:.45);c=through(q,top-2.);}
 else if(i<7){float z0=i==4?0.:i==5?uZones.x:uZones.y,z1=i==4?uZones.x:i==5?uZones.y:uZones.z;
  for(int k=0;k<9;k++){vec3 P=vec3(float(k%3)*2.6-2.6,0.,mix(z0,z1,(float(k/3)+.5)/3.));c+=through(toWindow(P),top-3.)/9.;}}
 else c=textureLod(uLamp,vec2(.5),top).rgb*1.27;
 o=vec4(c,1);}`;

// ---- Shafts without noise: along any line of sight the light is a straight cut through the window picture,
// so sum those cuts once per frame (by angle and distance from one point) and read the sums back.
const TABLE = HEAD + `out vec4 o;` + BEAM + `
uniform vec2 uR,uWedge,uReach;uniform sampler2D uSums;uniform int uPass;
void main(){vec2 uv=gl_FragCoord.xy/uR;
 if(uPass==0){float a=uWedge.x+(uv.x*2.-1.)*uWedge.y,step_=(uReach.y-uReach.x)/uR.y,d=uReach.x+uv.y*(uReach.y-uReach.x);vec2 w=toWindow(uCam)+d*vec2(cos(a),sin(a));
  o=vec4(through(w,log2(LAMP/256.)+.6)*step_*(.10+gaps(w))*smoothstep(1.,.8,length(w)),1);return;}
 ivec2 i=ivec2(gl_FragCoord.xy);int s=1<<(uPass-1);vec3 c=texelFetch(uSums,i,0).rgb;if(i.y>=s)c+=texelFetch(uSums,i-ivec2(0,s),0).rgb;o=vec4(c,1);}`;
const SHAFTS = HEAD + NOISE + VIEW + `out vec4 o;` + BEAM + `
uniform vec2 uR,uWedge,uReach;uniform sampler2D uSums,uScene;uniform float uTime,uVeil;uniform vec3 uSunLight;
vec3 sum(float a,float d){float x=(a-uWedge.x)/uWedge.y,y=(d-uReach.x)/(uReach.y-uReach.x);if(abs(x)>1.||y<=0.)return vec3(0);return textureLod(uSums,vec2(x*.5+.5,min(y,1.)-.5/float(textureSize(uSums,0).y)),0.).rgb;}
float haze(vec3 P){float body=.62+.55*vn(P.xy*.42+vec2(P.z*.33,-uTime*.05))+.35*vn(P.zy*.7+vec2(uTime*.04,7.));
 return body*smoothstep(.8,4.5,P.z)*smoothstep(-.6,3.2,P.y);}
void main(){vec2 uv=gl_FragCoord.xy/uR;vec3 rd=ray(uv);float far=textureLod(uScene,uv,0.).a;
 vec2 w0=toWindow(uCam),wr=(rd.xy-uSun.xy*rd.z/uSun.z)/WR_;float L=max(length(wr),1e-4),a=atan(wr.y,wr.x);a=uWedge.x+mod(a-uWedge.x+3.14159265,6.2831853)-3.14159265;
 float s0=uReach.x/L,s1=min(far,uReach.y/L);vec3 c=vec3(0);
 if(s1>s0){vec3 before=sum(a,s0*L);for(int i=1;i<=7;i++){float s=mix(s0,s1,float(i)/7.);vec3 now=sum(a,s*L);c+=max(now-before,0.)*haze(uCam+rd*(s-.5*(s1-s0)/7.));before=now;}c/=L;}
 float g=.42,ct=dot(rd,uSun),phase=(1.-g*g)/pow(1.+g*g+2.*g*ct,1.5);
 vec3 P=uCam+rd*((uCam.z-.34)/max(-rd.z,1e-3));float r=rd.z<0.?length(P.xy-vec2(0,WY_))/WR_:9.;c*=mix(uVeil,1.,smoothstep(.92,1.6,r))*mix(1.,${n(HALL.below)},smoothstep(.5,1.,-uForward.y));
 float l=dot(c,vec3(.35,.45,.2));c=mix(vec3(1.,.965,.91)*l,c,.62);o=vec4(c*uSunLight*phase*.0260,1);}`;

// ---- One repeating tile of stone surface: slope (rg), blotches (b), grain (a).
const TILE = HEAD + `out vec4 o;uniform vec2 uR;
float h(vec2 p,float n){p=mod(p,n);vec3 q=fract(vec3(p.xyx)*.1031+n*.013);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float v(vec2 p,float n){p*=n;vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i,n),h(i+vec2(1,0),n),f.x),mix(h(i+vec2(0,1),n),h(i+vec2(1,1),n),f.x),f.y);}
float f(vec2 p,float n){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*v(p,n);n*=2.;a*=.5;}return s;}
float height(vec2 p){float b=f(p,5.),pit=smoothstep(.68,.80,v(p,150.))*smoothstep(.45,.6,v(p,11.));return b*.9+.25*v(p,64.)+.12*v(p,128.)-pit*.35;}
void main(){vec2 p=gl_FragCoord.xy/uR,e=vec2(1./uR.x,0);float a=height(p);vec2 g=vec2(height(p+e)-a,height(p+e.yx)-a)*uR.x/40.;
 o=vec4(g*.5+.5,f(p+.37,4.),.5*v(p,90.)+.5*v(p,180.));}`;

// ---- Once at load: how much of each quarter of the window, and of three stretches of floor, every vertex can see.
const BAKE_VERTEX = (w, h) => HEAD + `in vec3 aPos;in vec3 aNormal;in vec3 aSurface;flat out vec3 vP,vN;flat out float vStone;
void main(){vP=aPos;vN=normalize(aNormal);vStone=aSurface.z;int i=gl_VertexID;gl_Position=vec4((vec2(i%${w},i/${w})+.5)/vec2(${w},${h})*2.-1.,0,1);gl_PointSize=1.;}`;
const BAKE_FRAGMENT = HEAD + hallField(HALL) + `flat in vec3 vP,vN;flat in float vStone;layout(location=0)out vec4 oWindow;layout(location=1)out vec4 oRest;
vec3 slope(vec3 p){vec2 e=vec2(.03,-.03);return e.xyy*field(p+e.xyy)+e.yyx*field(p+e.yyx)+e.yxy*field(p+e.yxy)+e.xxx*field(p+e.xxx);}
float clear(vec3 o,vec3 d,float L){float s=.06,v=1.;for(int k=0;k<44;k++){float h=field(o+d*s);if(h<.004)return 0.;v=min(v,.5+.5*h/(.014*s+.002));s+=clamp(h,.05,2.5);if(s>L-.3)break;}return v;}
void main(){vec3 N=vN;if(vStone<${STONE.desk}.&&dot(slope(vP),N)<0.)N=-N;vec3 o=vP+N*.06;for(int k=0;k<5;k++){float m=field(o);if(m>.04)break;o+=normalize(slope(o)+1e-6)*(.06-m);}
 vec3 t=normalize(abs(N.y)<.9?cross(N,vec3(0,1,0)):cross(N,vec3(1,0,0))),b=cross(N,t);
 float open=0.;for(int i=0;i<48;i++){float u=(float(i)+.5)/48.,f=float(i)*2.3999632;vec3 d=t*cos(f)*sqrt(u)+b*sin(f)*sqrt(u)+N*sqrt(1.-u);
  float s=.07,v=1.;for(int k=0;k<14;k++){float h=field(o+d*s);if(h<.005){v=min(1.,s/3.);break;}s+=max(h,.04);if(s>3.)break;}open+=v*v;}open/=48.;
 vec4 q=vec4(0);for(int i=0;i<32;i++){float r=sqrt((float(i)+.5)/32.)*WR*.97,f=float(i)*2.3999632;vec3 d=vec3(r*cos(f),WY+r*sin(f),.45)-o;float L=length(d);d/=L;
  float g=max(dot(N,d),0.)*max(-d.z,0.)/(L*L);if(g>0.)q[(r*cos(f)>0.?1:0)+(r*sin(f)>0.?2:0)]+=g*clear(o,d,L);}q*=WR*WR/8.;
 vec3 floors=vec3(0);for(int j=0;j<3;j++){float z0=j==0?1.6:j==1?7.:14.,z1=j==0?7.:j==1?14.:24.;
  for(int i=0;i<15;i++){vec3 d=vec3(float(i%3)*2.8-2.8,.05,mix(z0,z1,(float(i/3)+.5)/5.))-o;float L=length(d);d/=L;float g=max(dot(N,d),0.)*max(-d.y,0.)/(L*L+.4);if(g>0.)floors[j]+=g*clear(o,d,L)*(z1-z0)*8.4/15./3.14159;}}
 oWindow=sqrt(clamp(q*3.,0.,1.));oRest=vec4(open,sqrt(clamp(floors*2.,0.,1.)));}`;

// ---- Which stone the sunbeam meets first, seen along the sun through the window.
const SHADOW_VERTEX = HEAD + `in vec3 aPos;uniform vec3 uSun,uMove;
void main(){vec3 P=aPos+uMove;float t=P.z/uSun.z;vec2 w=((P-uSun*t).xy-vec2(0,${n(HALL.windowY)}))/${n(HALL.glass * 1.04)};gl_Position=vec4(w,t/40.-1.,1);if(P.z<.2)gl_Position.z=2.;}`;
const SHADOW_FRAGMENT = HEAD + `out vec4 o;void main(){o=vec4(1);}`;

const LIGHT = `
uniform sampler2D uAverages,uTile;uniform highp sampler2DShadow uShadow;
uniform vec3 uSunLight;uniform vec4 uCandles[4];uniform float uTime;
const vec3 FLAME=vec3(1.,.40,.11);
#ifndef SHADE
#define SHADE(i) 1.
#endif
// Sunlight that came through the glass, softened by the sun's width the further it has traveled.
vec3 sunlit(vec3 P,vec3 N){float d=(dot(N,-uSun)-.12)/.88;vec2 w=toWindow(P);if(d<=0.||dot(w,w)>1.06)return vec3(0);
 float t=P.z/uSun.z,blur=max(t*.0093*1.4,.07)/WR_,lod=log2(blur/(2.*SPAN)*LAMP)-.4,lit=0.,first=6.2831853*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.0671106,.00583715))));vec3 c=vec3(0);
 for(int i=0;i<8;i++){float a=float(i)*2.3999632+first;vec2 o=sqrt((float(i)+.5)/8.)*vec2(cos(a),sin(a));c+=through(w+o*blur*.5,max(lod,0.));lit+=textureLod(uShadow,vec3(w/1.04*.5+.5+o*.0024,(t-.12)/80.),0.)*.125;}
 // The ring's own shadow, as wide as the sun makes it. Away from the ring its outermost roll cuts the light first.
 float gap=(P.z-${n(HALL.face)})/uSun.z,soft=max(gap*.0195,.004),edge=${n(HALL.reveal)}-.13*smoothstep(.5,2.,gap);lit*=smoothstep(edge,edge-2.*soft,length((P-uSun*gap).xy-vec2(0,WY_)));
 return c*.125*(.84+.34*min(gaps(w),1.6))*d*lit*uSunLight;}
vec3 candlelight(vec3 P,vec3 N,vec3 V,float rough,out vec3 shine){vec3 c=vec3(0);shine=vec3(0);
 for(int i=0;i<4;i++){vec4 k=uCandles[i];if(k.w<=0.)continue;vec3 l=k.xyz-P;float d2=dot(l,l);l/=sqrt(d2);float at=k.w/(d2+.06)*SHADE(i);c+=FLAME*max(dot(N,l)*.86+.14,0.)*at;
  vec3 h=normalize(l+V);shine+=FLAME*pow(max(dot(N,h),0.),mix(90.,8.,rough))*at*(1.-rough)*.4;}return c;}
`;

// ---- What stands on the floor: the desk, as a box, and the picture drawn a moment ago, for the polished paving to mirror.
const STANDING = `
uniform vec3 uDesk;const vec3 DESK=vec3(${n(DESK.long)},${n(HALL.seat.top / 2)},${n(DESK.deep)});   // where its middle is, and half its size
/** How much of a light that is \`far\` away in direction l gets past the desk. \`soft\` is how wide the edge of its shadow is, in meters. */
float past(vec3 P,vec3 l,float far,float soft){vec3 m=1./(l+vec3(equal(l,vec3(0)))*1e-5),a=(uDesk-P)*m,k=abs(m)*DESK,t0=a-k,t1=a+k;float in_=max(t0.x,max(t0.y,t0.z)),out_=min(t1.x,min(t1.y,t1.z));
 return in_>far||out_<0.?1.:1.-smoothstep(-soft,soft,out_-max(in_,0.));}
uniform sampler2D uBefore,uSoftly;uniform vec3 uCam0,uRight0,uUp0,uForward0;uniform vec4 uLens0;
vec3 onScreen(vec3 P){vec3 d=P-uCam0;float z=dot(d,uForward0);return vec3((vec2(dot(d,uRight0),dot(d,uUp0))/z-uLens0.zw)/uLens0.xy*.5+.5,z);}
/** What a ray that leaves the floor meets before the window wall, as far as it is on the screen. The window itself is mirrored apart from this. */
vec3 mirrored(vec3 P,vec3 R,float rough){float end=min((P.z-1.3)/max(-R.z,1e-3),14.),t=0.,was=0.,short_=0.;if(end<=0.)return vec3(0);
 for(int i=1;i<=12;i++){float f=float(i)/12.;t=end*f*mix(f,1.,.35);vec3 at=onScreen(P+R*t);if(at.z<.1||any(greaterThan(abs(at.xy-.5),vec2(.5))))return vec3(0);
  float behind=length(P+R*t-uCam0)-textureLod(uBefore,at.xy,0.).a;
  if(behind>0.){float hi=mix(was,t,short_/(short_+behind));vec3 q=P+R*hi;at=onScreen(q);         // between the last two steps, where it went in
   if(length(q-uCam0)-textureLod(uBefore,at.xy,0.).a>.25){was=t;short_=0.;continue;}      // it went by behind something
   // Worn stone draws every reflection out upright, the more so the further away the thing is.
   vec3 c=vec3(0);float sum=0.,tall=(.012+rough*hi*.13)/(at.z*uLens0.y);for(int k=-3;k<=3;k++){float w=exp(-.28*float(k*k));vec3 b=textureLod(uSoftly,at.xy+vec2(0,float(k)/3.*tall),0.).rgb;c+=b/(1.+max(b.r,max(b.g,b.b))*.5)*w;sum+=w;}
   vec2 rim=smoothstep(vec2(.5),vec2(.44),abs(at.xy-.5));return c/sum*rim.x*rim.y;}
  was=t;short_=-behind;}
 return vec3(0);}
`;

const HALL_VERTEX = HEAD + PROJECT + `in vec3 aPos;in vec3 aNormal;in vec3 aSurface;in vec4 aWindow,aRest;uniform sampler2D uAverages;uniform vec3 uSky,uSunLight,uMove;
out vec3 vP;centroid out vec3 vN,vGlow;out vec2 vUV;centroid out float vOpen,vSees;flat out int vStone;flat out float vOwn;
vec3 mean(int i){return texelFetch(uAverages,ivec2(i,0),0).rgb;}
void main(){vP=aPos+uMove;vN=aNormal;vUV=aSurface.xy;vStone=int(aSurface.z);vOwn=fract(aSurface.z);vOpen=aRest.x;vec4 q=aWindow*aWindow/3.;vSees=dot(q,vec4(1));vec3 f=aRest.yzw*aRest.yzw/2.;
 vec3 bounce=(f.x*mean(4)+f.y*mean(5)+f.z*mean(6))*uSunLight*.62;vGlow=(q.x*mean(0)+q.y*mean(1)+q.z*mean(2)+q.w*mean(3))*uSky*1.5;
 vGlow=mix(vec3(1.,.98,.95)*dot(vGlow,vec3(.4,.4,.2)),vGlow,.30)+mix(vec3(1.,.95,.88)*dot(bounce,vec3(.4,.4,.2)),bounce,.45)*.55;
 gl_Position=project(vP);}`;
const HALL_FRAGMENT = HEAD + NOISE + BEAM + `float reach[4]=float[4](1.,1.,1.,1.);
#define SHADE(i) reach[i]
` + LIGHT + STANDING + `in vec3 vP;centroid in vec3 vN,vGlow;in vec2 vUV;centroid in float vOpen,vSees;flat in int vStone;flat in float vOwn;out vec4 o;uniform float uWalked;uniform vec4 uSlabs[5];
// A joint w meters wide, at distance d from its middle: it thins out where it is finer than a pixel.
float gap(float d,float w,float px){return (1.-smoothstep(w*.5,w*.5+px*1.2,d))*min(1.,w*1.3/px);}
// How far the carving of the desk stands out from its sides, in meters: quatrefoils in rings, a string, and blind arches under it.
const float RING=.16;
float carve(vec2 p){vec2 c=vec2((fract(p.x/RING+.5)-.5)*RING,p.y-.583),a=abs(c);
 if(p.y>.505){float r=length(c),leaf=max(min(length(vec2(max(a.x,a.y)-.0234,min(a.x,a.y)))-.0247,r-.0173),-.03),nook=abs(a.x-.08)+abs(a.y-.064)-.0111;
  return .0062*exp(-(r-.0654)*(r-.0654)/2e-5)-.0037*(1.-smoothstep(.057,.061,r))-.011*(1.-smoothstep(-.002,.002,leaf))+.0031*exp(-leaf*leaf/7.3e-6)-.0049*(1.-smoothstep(-.002,.002,nook));}
 float s=(p.y-.494)/.009;if(p.y>.478)return .0065*sqrt(max(0.,1.-s*s));
 vec2 q=vec2(a.x,p.y-.385);float R=.0725,d=q.y<0.?q.x-.058:length(q+vec2(R-.058,0))-R;return .0035*exp(-d*d/1.6e-5)-.010*(1.-smoothstep(-.002,.002,d));}
void main(){vec3 N=normalize(vN),V=normalize(uCam-vP);float far=length(uCam-vP);if(dot(N,V)<0.)N=-N;
 bool paving=vStone==${STONE.floor},wedge=vStone==${STONE.wedge},shaft=vStone==${STONE.shaft},desk=vStone==${STONE.desk};vec2 q=vUV,id=vec2(0),lift=vec2(0);vec3 alb=vec3(.42,.378,.315);float rough=.88,joint=0.;
 if(vStone==${STONE.pier}||shaft)q=abs(N.y)>.9?vP.xz:vec2(vUV.x,vP.y);
 if(wedge)q=vUV.yx;
 if(paving)q=vec2(vP.x,vP.z+uWalked);
 vec2 foot=max(abs(dFdx(q)),abs(dFdy(q)))+1e-5,sharp=smoothstep(.02,.002,foot);float px=max(foot.x,foot.y); // how much stone a pixel covers, each way
 if(paving){ // squares laid on the slant, dark and pale in turn, between two straight borders along the piers; a path is worn pale down the middle
  float side=abs(abs(vP.x)-4.72),chip=.010*smoothstep(.62,.85,vn(q*7.))+.006*vn(q*17.)-.002;vec2 f,m;mat2 slant=mat2(.70711,-.70711,.70711,.70711);
  if(side<.24){id=vec2(sign(vP.x)*40.,floor(q.y/1.3));f=vec2(0.,fract(q.y/1.3));m=vec2(.24-side,min(f.y,1.-f.y)*1.3);f.x=abs(vP.x)>4.72==vP.x>0.?1.:0.;slant=mat2(1);alb=vec3(.215,.198,.170);}
  else{vec2 u=slant*q/${n(PAVING)};id=floor(u);f=fract(u);m=min(f,1.-f)*${n(PAVING)};alb=mix(vec3(.158,.147,.132),vec3(.232,.213,.182),mod(id.x+id.y,2.));if(side<.254)joint=1.;}
  joint=max(joint,max(gap(m.x-chip,.012,px),gap(m.y-chip,.012,px)));lift=transpose(slant)*((vec2(1)-smoothstep(.004,.026,m))*mix(vec2(-1),vec2(1),step(.5,f))*.5+(vec2(h21(id+1.7),h21(id+9.1))-.5)*.30);
  alb*=(1.+.17*smoothstep(2.1,1.0,abs(vP.x)+1.1*(vn(q*.45)-.5)))*mix(.76,1.,smoothstep(0.,.07,min(m.x,m.y)+.03*(vn(q*8.)-.5)));}
 else if(wedge){ // stones cut to the curve: every joint points at the middle of the arch, and steps half a stone from one molding to the next
  float m=floor(q.x/.64),t=q.y/.54+.5*mod(m,2.),f=fract(t),e=min(f,1.-f)*.54;id=vec2(floor(t),m);joint=gap(e,.006,foot.y);lift=vec2(0,f<.5?-1.:1.)*(1.-smoothstep(.003,.014,e))*.35;}
 else if(shaft){ // slender shafts are turned in drums as tall as a child, with no upright joints
  float t=q.y/1.5+vOwn*7.,f=fract(t),e=min(f,1.-f)*1.5;id=vec2(floor(t),vOwn*91.);joint=gap(e,.007,foot.y);lift=vec2(0,f<.5?-1.:1.)*(1.-smoothstep(.003,.014,e))*.35;}
 else if(desk){ // cut from a single block
  float e=max(.0012,px*.5);
  if(q.y<.658){float h=carve(q);lift=vec2(carve(q+vec2(e,0))-h,carve(q+vec2(0,e))-h)/e;alb*=clamp(1.+h*48.,.38,1.12);}
  alb*=1.08-.30*smoothstep(.62,.84,vn(q*61.)*.6+vn(q*143.)*.4)*smoothstep(.006,.001,px);}
 else if(vStone>=${STONE.fleece}){id=vec2(5.,2.);alb=vec3(1.10,1.,.84);} // one small block of pale stone, with no joints
 else{float ch=vStone==${STONE.vault}?.20:.33,y=(q.y+.055*sin(q.y*2.3+1.)+.03*sin(q.y*5.1))/ch+vOwn*3.,cy=floor(y),fy=y-cy,wide=vStone==${STONE.pier}?.9:mix(.55,1.05,h21(vec2(cy,9.))),x=q.x/wide+h21(vec2(cy,5.+vOwn))*7.,cx=floor(x),fx=x-cx;id=vec2(cx,cy);
  float chip=.012*smoothstep(.70,.86,vn(q*13.)),worn=.004*vn(q*9.)-.003*vn(q*26.)+chip;vec2 m=vec2(min(fx,1.-fx)*wide,min(fy,1.-fy)*ch);joint=max(gap(m.x-worn,.007,foot.x),gap(m.y-worn,.007,foot.y));
  lift=(m.x<m.y?vec2(fx<.5?-1.:1.,0):vec2(0,fy<.5?-1.:1.))*(1.-smoothstep(.004,.022,min(m.x,m.y)))*.42;}
 if(vStone==${STONE.pier}&&abs(N.y)>.9&&vP.y>.36)joint=0.;                                // the narrow ledges of the base are too thin to show one
 vec4 fine=texture(uTile,q*.55+h21(id+float(vStone))*3.),wide_=texture(uTile,q*.09+.31);
 vec4 close=texture(uTile,q*3.1+h21(id+7.)*3.);if(!paving){fine=mix(fine,vec4((fine.rg-.5)*.55+(close.rg-.5)*1.1+.5,mix(fine.b,close.b,.45),mix(fine.a,close.a,.6)),smoothstep(.007,.0015,px));} // the grain, seen from close by
 // Stone from one quarry: neighbors differ a little, and what variety there is comes from soot and damp, meters across.
 float r1=h21(id+.5+float(vStone)*7.),r2=h21(id+17.3),stain=fbm(paving?q*.31+4.:vec2(q.x*.37,vP.y*.23)+vOwn*9.);
 alb*=r1<.03?.76:mix(.91,1.09,r1);alb=mix(alb,alb*(r2<.2?vec3(1.10,.95,.78):vec3(.92,.98,1.06)),paving?.2:.28);alb*=mix(.74,1.10,smoothstep(.28,.66,stain))*mix(.78,1.13,wide_.b)*mix(.82,1.12,fine.b)*mix(.93,1.05,fine.a);
 alb*=mix(1.,.62,smoothstep(7.,17.,vP.y)*.7+.3*smoothstep(.55,0.,vOpen));alb*=1.-(vStone==${STONE.wall}?.22:.08)*smoothstep(.55,.8,texture(uTile,vec2(q.x*.35,vP.y*.03)).b);alb=mix(alb,paving?alb*.42:wedge||shaft?alb*.55:vec3(.40,.37,.32)*mix(.55,1.1,fine.b),joint*.8);float run=texture(uTile,vec2(vP.x*.45,vP.y*.035)).b;if(vStone==${STONE.wall}&&vP.z<1.6)alb*=1.-.45*smoothstep(.45,.75,run)*smoothstep(3.,.0,vP.y);
 alb*=mix(.45,1.,smoothstep(0.,.35,vP.y+(paving?9.:0.)));
 if(paving)rough=mix(.46,.86,smoothstep(.30,.62,wide_.b*.7+fine.b*.4));
 else if(!desk&&vStone<${STONE.face}){ // the slanting strokes of the chisel, seen only from close by: short, uneven, and no two equally deep
  float near=smoothstep(.0032,.0012,px),lean=.68+.16*(h21(id+3.3)-.5);vec2 to=vec2(sin(lean),cos(lean)),k=vec2(dot(q,vec2(to.y,-to.x)),dot(q,to));
  float t=k.y/.0125+1.6*vn(k*vec2(9.,26.)+id),u=k.x/.085+h21(vec2(floor(t),id.x+id.y*3.))*7.,deep=h21(vec2(floor(t),floor(u))+id*1.7),end=1.-pow(abs(fract(u)*2.-1.),6.);
  lift+=to*cos(fract(t)*6.2832+1.57)*.17*deep*deep*deep*end*near*smoothstep(.2,.6,vn(q*5.+id));}
 // How the grain of the stone breaks up light that rakes over it.
 float grit=1.+.22*(vn(q*1.8+3.)-.5)+.20*(vn(q*7.1)-.5)+.24*(vn(q*25.)-.5)*smoothstep(.030,.012,px)+.26*(vn(q*96.)-.5)*smoothstep(.009,.003,px);
 if(paving){ // Ledger slabs of dark veined marble in a frame of pale stone, let into the paving wherever the page puts its text.
  for(int i=0;i<5;i++){vec4 k=uSlabs[i];vec2 m=min(q-k.xy,k.zw-q);float e=min(m.x,m.y);if(e<-.17||k.z<=k.x)continue;vec2 side=m.x<m.y?vec2(q.x<.5*(k.x+k.z)?-1.:1.,0):vec2(0,q.y<.5*(k.y+k.w)?-1.:1.);
   if(e<0.){float run=(side.x!=0.?q.y:q.x)/.86,f=fract(run+.3),j=min(f,1.-f)*.86;alb=vec3(.33,.30,.25)*mix(.86,1.10,h21(vec2(floor(run+.3),float(i)+side.x)))*mix(.84,1.12,fine.b)*mix(.85,1.1,stain);joint=max(gap(j,.008,px),max(gap(e+.17,.012,px),gap(-e,.014,px)));alb*=1.-.6*joint;lift=side*((1.-smoothstep(.0,.02,-e))*-.6+(1.-smoothstep(.0,.02,e+.17))*.6);continue;}
   // Two families of long fractures, each running roughly one way: wide pale ones, and fine ones across them.
   vec2 a=mat2(.83,.56,-.56,.83)*q,b=mat2(.34,-.94,.94,.34)*q;float far_=fbm(q*1.1+3.)-.5,near_=fbm(q*5.+9.)-.5,da=abs(fract(a.y*.62+far_*.9+near_*.10)-.5)/.62,db=abs(fract(b.y*.9+far_*1.1+near_*.16+.3)-.5)/.9,wa=.0008+.013*pow(vn(a*vec2(.9,.4)+5.),3.),wb=.0005+.005*pow(vn(b*vec2(1.3,.5)+2.),3.),
    vein=max((1.-smoothstep(wa,wa+px*1.3+.004,da))*smoothstep(.25,.55,vn(a*vec2(.8,.3)+1.)),.55*(1.-smoothstep(wb,wb+px*1.3+.002,db))*smoothstep(.45,.7,vn(b*vec2(.9,.6)+8.)));
   alb=vec3(.050,.050,.056)*mix(.70,1.35,fbm(q*1.6+4.))+vec3(.085,.078,.068)*vein;rough=.30;joint=0.;grit=.62+.08*(vn(q*2.1)-.5);
   float line=max(1.-smoothstep(.004,.004+px,abs(e-.13)-.004),1.-smoothstep(.0015,.0015+px,abs(e-.165)-.0015));alb=mix(alb,vec3(.30,.19,.06),line*.8);
   alb=mix(alb,vec3(.20,.19,.18),(1.-smoothstep(.010,.010+px,e))*.8);lift=side*(1.-smoothstep(.0,.03,e))*1.1;fine=vec4(.5,.5,.54,.5);}} // a worn, paler edge
 // Tilt the surface by the tile's slope and the rounded block edges.
 vec3 dx=dFdx(vP),dy=dFdy(vP);vec2 ux=dFdx(q),uy=dFdy(q);vec3 a1=cross(dy,N),a2=cross(N,dx),T=a1*ux.x+a2*uy.x,B=a1*ux.y+a2*uy.y;float big=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));
 vec2 g=((fine.rg-.5)*(paving?.42:.34)+lift)*sharp;vec3 M=normalize(N-(T*g.x+B*g.y)*big);
 float ao=vOpen/(1.-.32*(1.-vOpen));ao*=ao;vec3 shine;
 // The desk keeps some of the light off whatever is beside it: all round where it stands, and behind it as seen from the window and the candles.
 float day=1.;if(paving&&distance(vP,uDesk)<5.){float d=length(max(abs(vP.xz-uDesk.xz)-DESK.xz,0.));ao*=.5+.5*d/length(vec2(d,DESK.y*2.));
  vec3 to=vec3(0,WY_,.1)-vP;float L=length(to);day=mix(.25,1.,past(vP,to/L,L,.45));
  for(int i=0;i<4;i++)if(uCandles[i].w>0.){to=uCandles[i].xyz-vP;L=length(to);reach[i]=past(vP,to/L,L,.05+.05*L);}}
 // Most of the hall's light arrives from the window end, so let the relief lean on that.
 vec3 toWin=normalize(vec3(0,WY_*.75,.5)-vP);float rel=clamp(1.+1.5*(dot(M,toWin)-dot(N,toWin)),.25,2.);
 vec3 E=vGlow*day*rel*(paving?${n(HALL.fill)}:1.)*mix(1.,grit,.6)+candlelight(vP,M,V,rough,shine)*mix(ao,1.,.25)+ao*(uSky*vec3(.0016,.0018,.0024)+vec3(.0005,.0005,.0006));
 vec3 mean=texelFetch(uAverages,ivec2(7,0),0).rgb;E+=ao*dot(mean,vec3(.4,.4,.2))*vec3(1.,.97,.92)*uSunLight*.0035;
 vec3 sun=sunlit(vP+N*.05,normalize(mix(N,M,paving?.8:.35)))*grit;E+=max(mix(vec3(dot(sun,vec3(.35,.45,.2))),sun,1.12),0.)*(paving?.5:.75);
 // The glass itself lights the stone round it: strongest on the inner lip, fading with every step outwards.
 if(vP.z<2.2&&!paving){vec2 w=(vP.xy-vec2(0,WY_))/WR_;float r=length(w);E+=(seen(w/max(r,.01)*.90,log2(uWinSize)-3.4)*1.6+seen(vec2(0),log2(uWinSize)-1.))*exp(-max(r-1.06,0.)*8.5)*(.35+.65*max(dot(M,normalize(vec3(-w,.9))),0.))*.36;}
 vec3 c=alb*E+shine*ao*.6;if(vStone==${STONE.bead})c*=.05;if(desk)c=mix(vec3(dot(c,vec3(.35,.45,.2))),c,.6);       // pale stone, whatever the candles make of it
 if(!paving&&vStone<${STONE.fleece}){ // the window's sheen on stone that stands: broad on dressed blocks, narrower on the polished shafts and the desk
  float r=shaft||desk?.34:.60;vec3 R=reflect(-V,M);if(R.z<-.02&&vP.z>1.6){float k=(vP.z-.1)/-R.z;vec2 w=((vP+R*k).xy-vec2(0,WY_))/WR_;float b=r*k/WR_;
   c+=textureLod(uLamp,vec2(.5)+wheel(w)/max(1.,length(w))*.3/(1.+b),log2(LAMP)-2.).rgb*uSky*6.2*smoothstep(1.+b,1.-min(b,.9),length(w))/(1.+b*b*4.)*(.04+.96*pow(1.-clamp(dot(V,M),0.,1.),5.))*(1.-r)*smoothstep(0.,.03,vSees)*ao*(1.-joint)*1.3;}}
 if(paving){ // worn, slightly polished paving carries a soft reflection of the window
  vec3 R=reflect(-V,normalize(mix(vec3(0,1,0),M,.35)));if(R.z<-.01){float k=(vP.z-.1)/-R.z;vec2 w=((vP+R*k).xy-vec2(0,WY_))/WR_;float blur=mix(.05,.16,rough)*k/WR_,lod=clamp(log2(blur/(2.*SPAN)*uWinSize),0.,10.);vec3 s=vec3(0);float t=0.;
   for(int i=-2;i<=2;i++){float f=exp(-.35*float(i*i));vec2 x=w+vec2(0,float(i)*blur*.7);s+=seen(x,lod)*f;t+=f;}
   c+=s/t*.42*(.035+.965*pow(1.-clamp(dot(V,M),0.,1.),5.))*mix(1.5,.25,rough)*(1.-joint)*past(vP,R,99.,.1);
   if(V.y<.55)c+=mirrored(vP,normalize(reflect(-V,normalize(vec3((wide_.rg-.5)*.02,1.).xzy))),rough)*(.035+.965*pow(1.-clamp(dot(V,M),0.,1.),5.))*mix(2.6,.8,rough)*(1.-joint)*smoothstep(.55,.35,V.y);}
  R=reflect(-V,normalize(mix(vec3(0,1,0),M,.5)));for(int i=0;i<4;i++){vec4 k=uCandles[i];if(k.w<=0.)continue;vec3 l=normalize(k.xyz-vP);float a=atan(l.x,-l.z)-atan(R.x,-R.z),e=asin(l.y)-asin(R.y); // and an upright streak under every group of candles
   c+=FLAME*k.w*1.6*exp(-a*a/.0007-e*e/.02)*(.04+.96*pow(1.-clamp(V.y,0.,1.),5.))*(1.-joint);}}
 o=vec4(c,far);}`;

// ---- The wheel itself: stone bars with real depth, and the glass set back behind them.
const WHEEL_VERTEX = HEAD + PROJECT + `uniform vec2 uTurn;out vec3 vP;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vP=vec3(q*${n(HALL.glass * 1.075)}+vec2(0,${n(HALL.windowY)}),.34);gl_Position=project(vP);}`;
const SKY = NOISE + `
uniform float uStars;
// Open sky, seen before the glass is in: a moon among clouds, and first light low down on the side where the sun comes up.
vec3 air(vec2 w){float low=clamp(.5-.42*w.y+.16*w.x,0.,1.),cloud=fbm(w*vec2(1.5,3.4)+3.);
 vec3 c=uSkyRaw*mix(3.3,1.,uStars)*mix(vec3(.26,.40,.82),vec3(2.3,1.45,.92),low*low*low)*mix(.42+1.15*cloud,.16+3.*cloud*cloud*cloud+.5*low*low,uStars); // at night the clouds stand out against the dark
 vec2 g=mat2(.82,.57,-.57,.82)*w*11.,i=floor(g),f=fract(g)-.5-.8*(vec2(h21(i+3.1),h21(i+8.7))-.5);float s=max(h21(i+21.)-.68,0.)/.32;
 float far=length(w-vec2(-.37,.33)),veil=smoothstep(.30,.72,cloud),disc=smoothstep(.078,.073,far)*(.42+.75*smoothstep(.25,.75,fbm(w*17.+2.)));
 c+=uStars*vec3(.80,.90,1.)*(disc*1.15*(1.-.6*veil)+.24*exp(-far*11.)*(.4+1.1*cloud)+.05*exp(-far*3.2));
 return c+vec3(.8,.9,1.)*uStars*s*s*s*exp(-dot(f,f)*2600.)*(1.-low)*smoothstep(.1,.3,far)*2.;}
vec3 sky(vec2 w,vec2 sunAt,vec3 light){ // what stands behind the glass, brightest toward the sun
 float up=.74+.30*w.y,glare=exp(-dot(w-sunAt,w-sunAt)*.85);return light*(up+2.1*glare)*2.8;}
`;
const WHEEL_FRAGMENT = HEAD + BEAM + LIGHT + SKY + `in vec3 vP;out vec4 o;uniform sampler2D uStoneMap;uniform float uGrow;
float dist(vec2 p){return texture(uStoneMap,p/SPAN*.5+.5).r;}
float keep(float r){return mix(.13,0.,clamp(uGrow*1.6-r*.6,0.,1.));}
// Height of the stone above the glass, in window radii: a splay, a roll beside every opening, then the flat plate.
float rise(vec2 p){float r=length(p),d=dist(p)-keep(r);if(r>1.)return .028+.008*sqrt(max(0.,1.-(r-1.034)*(r-1.034)*2500.));if(d<0.)return 0.;
 float h=.021*smoothstep(0.,.0085,d)+.0075*sqrt(max(0.,1.-(d-.0135)*(d-.0135)*26015.))+.005*smoothstep(.022,.029,d);return max(h,.028*smoothstep(.985,1.,r));}
void main(){vec3 V=normalize(uCam-vP);vec2 w=(vP.xy-vec2(0,WY_))/WR_,p=wheel(w),v=wheel(-V.xy/V.z);if(length(w)>1.07)discard;
 float z=.034,px=length(dFdx(p))+length(dFdy(p)),h=0.,cover=0.,deep_=.034;vec2 at=p;bool found=false;
 for(int i=0;i<16;i++){h=rise(at);float c=(h-max(z,.0004))/(px*2.0);cover=max(cover,clamp(c+.5,0.,1.));if(c>0.&&!found){found=true;deep_=.034-z;}z-=.034/15.;at=p+v*(.034-z);}
 if(found){float lo=max(deep_-.034/15.,0.),hi=deep_;for(int i=0;i<5;i++){float m=(lo+hi)*.5;if(rise(p+v*m)>.034-m)hi=m;else lo=m;}deep_=hi;}vec2 hit=p+v*deep_;
 float far=length(uCam-vP);vec2 sunAt=toWindow(uCam),back=p+v*.034;vec3 behind=vec3(.0004),front=vec3(0);
 vec4 g=texture(uWin,back/SPAN*.5+.5),grain=texture(uTile,(found?hit:back)*2.3);if(cover<1.&&length(back)<1.){vec2 out_=w-V.xy/V.z*.034;behind=mix(air(out_),g.rgb*sky(out_,sunAt,uSky),g.a);}
 if(cover>0.){at=found?hit:back;h=rise(at);
  float e=.0022;vec2 g=vec2(rise(at+vec2(e,0))-rise(at-vec2(e,0)),rise(at+vec2(0,e))-rise(at-vec2(0,e)))/(2.*e);
  vec2 gw=vec2(g.x*uTurn.x+g.y*uTurn.y,-g.x*uTurn.y+g.y*uTurn.x);vec3 N=normalize(vec3(-gw,1.)),shine;
  vec3 alb=vec3(.36,.32,.27)*mix(.6,1.15,grain.b);N=normalize(N+vec3((grain.rg-.5)*.35,0));
  float d=dist(at)-keep(length(at)),deep=smoothstep(.0,.03,h);
  vec2 in_=normalize(g+1e-5);float lod=log2(uWinSize/110.);vec3 spill=textureLod(uWin,(at-in_*.022)/SPAN*.5+.5,lod).rgb*uSky*sky(w,sunAt,vec3(.4))*exp(-max(d,0.)*150.)*.42;
  vec3 avg=texelFetch(uAverages,ivec2(4,0),0).rgb+texelFetch(uAverages,ivec2(5,0),0).rgb;
  vec3 E=dot(avg,vec3(.4,.4,.2))*uSunLight*.004*(.55-.45*N.y+.35*N.z)+candlelight(vP,N,V,.8,shine)+uSky*vec3(.0009,.0010,.0014)+vec3(.0003);
  front=alb*(E*mix(.45,1.,deep)+spill);}
 behind/=1.+max(behind.r,max(behind.g,behind.b));front/=1.+max(front.r,max(front.g,front.b));vec3 c=mix(behind,front,cover);o=vec4(c/(1.-min(max(c.r,max(c.g,c.b)),.98)),far);}`;

// ---- Glass in the air. Each piece is a real slab: its outline comes from its neuron, and rays are walked through it,
// so it shows its thickness when it turns. On the way home it takes on the exact look of the pane it becomes.
const SURROUND = `
vec3 around_(vec3 P,vec3 dir,float blur){ // what a ray leaving the glass would meet
 vec3 c=uSky*vec3(.0022,.0024,.0036)+vec3(.0012,.0010,.0010);
 if(dir.z<-.02){float k=(P.z-.12)/-dir.z;vec2 w=((P+dir*k).xy-vec2(0,WY_))/WR_;vec4 g=textureLod(uWin,wheel(w)/SPAN*.5+.5,clamp(log2(blur*k/WR_/(2.*SPAN)*uWinSize),0.,9.));
  c+=mix(g.rgb/.46*air(w),g.rgb*uSky*6.2,g.a)*smoothstep(1.,.93,length(w));}
 vec3 sun=through(toWindow(P),2.)*uSunLight*step(.2,P.z);c+=sun*pow(max(dot(dir,-uSun),0.),260.)*5.;
 for(int i=0;i<4;i++){vec4 k=uCandles[i];vec3 l=k.xyz-P;float d2=dot(l,l);c+=FLAME*k.w*(26.*pow(max(dot(dir,l/sqrt(d2)),0.),420.)+.02)/(d2*.08+1.);}
 return c;}
`;
const PIECE_ATTRIBUTES = ["aAt", "aSpin", "aForm", "aMark", "aDye", "aRaw", "aW0", "aW1", "aW2"];
const PIECE_VERTEX = HEAD + PROJECT + `in vec4 aAt,aSpin,aForm,aMark,aDye,aRaw,aW0,aW1,aW2;
out vec3 vP;flat out mat3 vM;flat out vec4 vAt,vForm,vMark,vDye,vRaw,vW0,vW1,vW2;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec4 s=aSpin;
 vM=mat3(1.-2.*(s.y*s.y+s.z*s.z),2.*(s.x*s.y+s.w*s.z),2.*(s.x*s.z-s.w*s.y),2.*(s.x*s.y-s.w*s.z),1.-2.*(s.x*s.x+s.z*s.z),2.*(s.y*s.z+s.w*s.x),2.*(s.x*s.z+s.w*s.y),2.*(s.y*s.z-s.w*s.x),1.-2.*(s.x*s.x+s.y*s.y));
 vec3 c=normalize(uCam-aAt.xyz),r=normalize(cross(vec3(0,1,0),c)),u=cross(c,r);vP=aAt.xyz+(r*q.x+u*q.y)*(aAt.w*${n(HALL.glass)}*1.16+.02);
 vAt=aAt;vForm=aForm;vMark=aMark;vDye=aDye;vRaw=aRaw;vW0=aW0;vW1=aW1;vW2=aW2;gl_Position=project(vP);}`;
const PIECE_FRAGMENT = HEAD + BEAM + LIGHT + SKY + PANE.replace(NOISE, "") + `in vec3 vP;flat in mat3 vM;flat in vec4 vAt,vForm,vMark,vDye,vRaw,vW0,vW1,vW2;out vec4 o;
uniform sampler2D uOutline;uniform float uPixel;` + SURROUND + `
float edge(vec2 p){float r=texture(uOutline,vec2(atan(p.x,p.y)/TAU,vMark.w)).r*vForm.z*1.1;return (r-length(p))*.86;}
// Struck from a thicker slab: the faces are chipped into shallow planes, each leaning its own way.
vec2 chips(vec2 q,out float seam){vec2 c=floor(q),lean=vec2(0);float d1=9.,d2=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 n=c+vec2(x,y),v=n+.15+.7*vec2(h21(n+3.7),h21(n+91.3))-q;float l=dot(v,v);
 if(l<d1){d2=d1;d1=l;lean=vec2(h21(n+5.1),h21(n+47.9))-.5+v*.55;}else d2=min(d2,l);}seam=sqrt(d2)-sqrt(d1);return lean;}
float inside(vec3 p,float eo,float real,float T,float w){float e=real<1.?mix(edge(p.xy),eo,real):eo;return min(e,(T*sqrt(clamp(e/w,0.,1.))-abs(p.z))*1.3);}
void main(){vec3 rd=normalize(vP-uCam);float g=vRaw.w,real=vDye.w,unit_=WR_*g,far=length(vP-uCam),px=far*uPixel/unit_;
 vec3 ro=(uCam-vAt.xyz)*vM/unit_,d=rd*vM;if(abs(d.z)<.004)d.z=d.z<0.?-.004:.004;
 float T=vForm.z*mix(.40,.02,real),R=vAt.w/g*1.12,b=dot(ro,d),q=b*b-dot(ro,ro)+R*R;if(q<0.)discard;q=sqrt(q);
 float tm=-ro.z/d.z,t0=max(tm-T/abs(d.z),-b-q),t1=min(tm+T/abs(d.z),-b+q);if(t1<=t0)discard;
 vec2 flat_=(ro+d*tm).xy;float s,eo=real>0.?opening(flat_,vForm.x,vForm.y,vForm.z,vForm.w,s):0.,most=-1.,path=0.,hit=-1.,w=vForm.z*.55,dt=(t1-t0)/11.,soft=vForm.z*.05;
 for(int i=0;i<=11;i++){float t=t0+dt*float(i),m=inside(ro+d*t,eo,real,T,w);most=max(most,m);path+=dt*clamp(m/soft+.5,0.,1.);if(m>0.&&hit<0.)hit=t;}
 float cover=smoothstep(-px,px*.6,most)*smoothstep(1.2,2.5,far);if(cover<=.004)discard;       // glass gives way to a viewer who comes too near
 if(hit<0.)hit=tm;else if(real<1.){float lo=hit-dt,hi=hit;for(int i=0;i<4;i++){float m=(lo+hi)*.5;if(inside(ro+d*m,eo,real,T,w)>0.)hi=m;else lo=m;}hit=hi;}
 vec3 p=ro+d*hit;float side=p.z*d.z<0.?1.:-1.,k=vForm.z*.10,seam;
 vec2 slope_=vec2(sqrt(clamp(edge(p.xy+vec2(k,0))/w,0.,1.))-sqrt(clamp(edge(p.xy-vec2(k,0))/w,0.,1.)),sqrt(clamp(edge(p.xy+vec2(0,k))/w,0.,1.))-sqrt(clamp(edge(p.xy-vec2(0,k))/w,0.,1.)))*T/(2.*k);
 vec2 cell=p.xy/vForm.z*1.9+vMark.x+side*5.,chip=chips(cell,seam);chip+=.35*(vec2(vn(cell*3.),vn(cell*3.+9.))-.5);
 vec3 N=normalize(vec3(-slope_*.6*(1.-real)+chip*mix(1.6,.06,real),d.z<0.?1.:-1.));N.z=abs(N.z)*(d.z<0.?1.:-1.);
 float facing=clamp(-dot(N,d),.03,1.),F=.04+.96*pow(1.-facing,5.);vec3 P=uCam+rd*far,Nw=vM*N,bent=normalize(rd-Nw*.62*(1.-real)),shine;
 vec3 deep=max(vRaw.rgb*1.15,1e-4),tint=exp(log(deep)*clamp(path/(vForm.z*.55),.42,1.9)*.74);
 vec3 sun=through(toWindow(P),2.)*uSunLight*step(.25,P.z),warm=candlelight(P,Nw,-rd,.45,shine);
 vec3 c=tint*(around_(P,bent,.06)*1.9+around_(P,normalize(bent+vM[0]*.35-vM[1]*.2),.2)*.35)*(1.-F)+F*around_(P,reflect(rd,Nw),.05)+sqrt(tint)*(sun*.30*(.35+.65*abs(dot(Nw,uSun)))+warm*.42+uSky*.004)+shine*.5;
 c*=mix(1.,.90+.10*smoothstep(0.,.08,seam),1.-real);c=mix(tint*around_(P,rd,.3),c,max(real,smoothstep(.03,.15,abs(d.z))));
 if(real>0.){vec4 m=pane(flat_,vForm,vMark,vDye.xyz,vW0,vW1,vW2,px*.8);vec2 at=(P.xy-vec2(0,WY_))/WR_;
  c=mix(c,m.rgb*sky(at,toWindow(uCam),uSky)*mix(.5,1.,real)+c*.25*(1.-real),real*step(.001,m.a));}
 o=vec4(c*cover,cover);}`;

// ---- The one who is interviewed: a moving picture, upright behind the desk. The left half of each frame holds the colors and the right half how solid each
// point is. The light is the hall's own: the candles at the pier on one side, the day on the other, and the window from behind.
const PLATE = { w: 0.884, h: 0.655, x: 0.44, foot: 0.032 };                  // the picture's size in meters, where its middle is, and how far it reaches below the top of the desk
const GUEST_VERTEX = HEAD + PROJECT + `uniform vec3 uSeat;out vec3 vP;out vec2 vUV,vAt;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);vAt=vec2((q.x-${n(PLATE.x)})*${n(PLATE.w)},mix(-.5,${n(PLATE.h - PLATE.foot)},q.y));vP=uSeat+vec3(vAt,0);vUV=vec2(q.x,(${n(PLATE.h - PLATE.foot)}-vAt.y)/${n(PLATE.h)});gl_Position=project(vP);}`;
/** Their shadow: the same picture, seen along the sun. */
const GUEST_SHADOW_VERTEX = GUEST_VERTEX.replace(PROJECT, "uniform vec3 uSun;").replace("gl_Position=project(vP);", `float t=vP.z/uSun.z;gl_Position=vec4(((vP-uSun*t).xy-vec2(0,${n(HALL.windowY)}))/${n(HALL.glass * 1.04)},t/40.-1.,1);`);
const GUEST_SHADOW_FRAGMENT = HEAD + `in vec3 vP;in vec2 vUV,vAt;out vec4 o;uniform sampler2D uQuiet;void main(){if(texture(uQuiet,vec2(clamp(vUV.x,.008,.992)*.5+.5,clamp(vUV.y,.003,.996))).g<.5)discard;o=vec4(1);}`;
const GUEST_FRAGMENT = HEAD + BEAM + `in vec3 vP;in vec2 vUV,vAt;out vec4 o;uniform sampler2D uQuiet,uFilm;uniform float uTalks,uSolid,uFlicker,uThere;uniform vec3 uSunLight,uFront;
vec2 half_(vec2 q,float k){return vec2(clamp(q.x,.008,.992)*.5+k,clamp(q.y,.003,.996));}
float solid(vec2 q,float lod){vec2 p=half_(q,.5);return mix(textureLod(uQuiet,p,max(lod-1.,0.)).g,textureLod(uFilm,p,lod).g,uTalks);}
void main(){vec2 p=half_(vUV,0.),m=half_(vUV,.5);float far=length(uCam-vP),a=mix(texture(uQuiet,m).g,texture(uFilm,m).g,uTalks)*uThere;
 if(uSolid>.5){if(a<.5)discard;o=vec4(0,0,0,far);return;}
 if(a<.004)discard;
 vec3 c=mix(texture(uQuiet,p).rgb,texture(uFilm,p).rgb,uTalks);c*=c*(c*.305306+.682171)+.012523;                                   // the light it was filmed in
 float near=clamp((.21-vAt.y)/.235,0.,1.),edge=clamp(a-solid(vUV,2.7),0.,1.)*2.,top=clamp(.5+2.*(solid(vUV+vec2(0,.02),3.4)-solid(vUV-vec2(0,.02),3.4)),0.,1.5);
 c*=uFront*mix(vec3(1.22,.90,.60)*uFlicker,vec3(.72,.92,1.10),smoothstep(-.34,.34,vAt.x))*mix(1.11,.42,near);
 // What the window and its beams leave on the outline of someone who has their back to them.
 vec3 rd=normalize(vP-uCam);vec2 w=((vP+rd*(vP.z-.12)/max(-rd.z,.05)).xy-vec2(0,WY_))/WR_;float r=length(w);
 c+=edge*top*(seen(w/max(r,1.05),log2(uWinSize)-4.)*exp(-max(r-1.,0.)*2.)*.22+through(toWindow(vP),3.)*uSunLight*.02+.004);
 o=vec4(c*a,a);}`;

// ---- Candles: wax, wick, a flame that never stands quite still and its halo. Some are held up on iron, with a pan to catch the drips.
const CANDLE_VERTEX = HEAD + PROJECT + `in vec4 aStand,aShape;uniform vec4 uCandles[4],uFlames;out vec2 vQ;flat out vec4 vShape;flat out vec2 vLit;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);int g=int(aShape.w);vShape=vec4(aShape.xyz,aStand.w);vLit=vec2(uFlames[g],0.);vec3 at=vec3(uCandles[g].x,0.,uCandles[g].z)+aStand.xyz;float w=.17,h=aStand.w+aShape.x+.32;vQ=vec2((q.x*2.-1.)*w,q.y*h);
 vec3 r=normalize(cross(vec3(0,1,0),uCam-at));gl_Position=project(at+r*vQ.x+vec3(0,vQ.y,0));}`;
const CANDLE_FRAGMENT = HEAD + NOISE + `in vec2 vQ;flat in vec4 vShape;flat in vec2 vLit;uniform float uTime,uPixel;uniform vec3 uSky;out vec4 o;
void main(){float H=vShape.x,r=vShape.y,seed=vShape.z,lit=vLit.x,px=max(uPixel*2.,fwidth(vQ.x));vec2 p=vQ-vec2(0,vShape.w);
 float lip=H-.006*vn(vec2(p.x*90.+seed,3.)),drip=.10*r*vn(vec2(p.x*160.+seed,p.y*9.)),body=min(min(r+drip-abs(p.x),lip-p.y),p.y),a=smoothstep(-px,px,body);
 float nx=clamp(p.x/r,-1.,1.),down=H-p.y;vec3 c=vec3(.62,.50,.34)*(.012*uSky*(1.-.5*nx*nx)+vec3(1.,.46,.15)*lit*(.95*exp(-down*20.)+.16*exp(-down*5.))*(1.-.45*nx*nx));
 if(p.y<.004&&vShape.w>0.){ // the iron: a pan, a knop and a thin stem
  float pan=min(r+.020-abs(p.x),.005-abs(p.y+.004+.10*abs(p.x)*step(r,abs(p.x)))),stem=max(.0055-abs(p.x),.013-length(vec2(p.x,(p.y+.055)*.8))),iron=max(pan,stem),k=smoothstep(-px,px,iron),m=clamp(p.x/(pan>stem?r+.02:.0055),-1.,1.);
  c=vec3(.10,.085,.07)*(uSky*.02*(1.-m*m)+vec3(1.,.42,.12)*lit*(.5*exp(p.y*9.)+.05)*(.35+.65*smoothstep(-.2,.9,m)));a=max(a,k);}
 float gust=vn(vec2(uTime*1.7+seed*9.,seed)),quick=vn(vec2(uTime*7.+seed*5.,seed+4.)),big=.030+2.7*r;vec2 f=p-vec2(0,H+.010);f.x-=((gust-.5)*.34+(quick-.5)*.07)*big*clamp(f.y/big,0.,1.);
 float tall=big*(.82+.3*gust)*(.45+.55*lit)*step(.01,lit)+.0001,y=f.y/tall,wide=tall*.205*sqrt(max(0.,y+.12))*pow(max(0.,1.-y),.75)*2.1,e=y>-.12&&y<1.?wide-abs(f.x):-1.,fire=smoothstep(-px*.6,px*.6+.003,e);
 vec3 flame=mix(vec3(5.2,1.5,.25),vec3(15.,11.2,4.9),smoothstep(.0,.010,e)*smoothstep(1.05,.25,y))*smoothstep(-.12,.22,y);
 float wick=smoothstep(px,-px,abs(p.x)-.0016)*step(H-.004,p.y)*step(p.y,H+.016);c=mix(c,vec3(.004),wick*(1.-lit*.6));a=max(a,wick);
 float near=length((f-vec2(0,tall*.42))*vec2(1.,.80)),halo=lit*(.34*exp(-near*44.)+.018*exp(-near*12.))*smoothstep(.17,.02,near);
 c=c*a*(1.-fire)+flame*fire*step(.01,lit)+vec3(1.,.44,.13)*halo*(1.-a*.6);a=max(a,fire);if(a<=.003&&halo<=.0004)discard;o=vec4(c,a);}`;

// ---- Dust: seen only where the light finds it.
const DUST_VERTEX = HEAD + PROJECT + NOISE + BEAM.replace("uniform vec3 uCam,uSun;", "uniform vec3 uSun;") + `uniform float uTime,uPixel;uniform vec3 uSunLight;out vec3 vC;
void main(){float i=float(gl_VertexID);vec3 r=vec3(h11(i+.5),h11(i+71.3),h11(i+193.7)),v=vec3(h11(i+7.1)-.5,h11(i+17.9)*-.35-.05,h11(i+29.3)-.5);
 vec3 P=vec3(-5.2,.1,1.2)+fract(r+v*uTime*vec3(.012,.018,.012)+.004*sin(uTime*.6+i))*vec3(10.4,10.5,11.5);vec3 L=through(toWindow(P),2.5)*uSunLight;
 float d=length(P-uCam),size=mix(.0035,.0085,r.x*r.x)*(d<3.?1.6:1.),px=size/(d*uPixel);gl_PointSize=clamp(px,1.6,9.);vC=L*.085*min(1.,px*px/2.56)*smoothstep(.6,1.6,d);gl_Position=project(P);if(dot(L,L)<1e-5)gl_Position=vec4(2,2,2,1);}`;
const DUST_FRAGMENT = HEAD + `in vec3 vC;out vec4 o;void main(){vec2 q=gl_PointCoord*2.-1.;float a=smoothstep(1.,.2,length(q));o=vec4(vC*a,0);}`;

// ---- Letters cut into the stone in a V, and gilded. uLetters holds how deep inside its stroke each pixel lies.
const GILD = HEAD + NOISE + BEAM + LIGHT + `out vec4 o;uniform sampler2D uLetters;uniform vec2 uSize,uFrom;uniform vec3 uOrigin;uniform float uScale,uMeter,uFloor,uBase,uShade;
float deep(vec2 p){return texture(uLetters,p/uSize).r/uScale;}
void main(){vec2 p=vec2(gl_FragCoord.x,-gl_FragCoord.y)+uFrom,q=p/uScale;float e=.55*uScale,in_=smoothstep(-.45,.45,deep(p));
 vec2 g=vec2(deep(p+vec2(e,0))-deep(p-vec2(e,0)),deep(p+vec2(0,e))-deep(p-vec2(0,e)))/1.1;float ridge=1.-smoothstep(.35,1.05,length(g)); // g points into the stroke
 g+=(vec2(vn(q*.55),vn(q*.55+31.))-.5)*.16;                                            // leaf never lies quite flat
 vec3 out_=mix(vec3(0,0,1),vec3(0,1,0),uFloor),down=mix(vec3(0,-1,0),vec3(0,0,1),uFloor),N=normalize(vec3(g.x*1.55,0,0)+down*g.y*1.55+out_),P=uOrigin+(vec3(q.x,0,0)+down*q.y)/uMeter;
 vec3 toWin=normalize(vec3(0,WY_,.3)-P),L=normalize(toWin+out_*mix(.95,.35,uFloor)+vec3(0,.25,0)*(1.-uFloor)),gold=vec3(1.,.66,.20);float side=dot(N,L);
 vec3 c=(gold*(mix(uShade,.62+uShade*.6,smoothstep(-.55,.85,side))+.10*ridge)+gold*vec3(1.,1.05,1.3)*.16*smoothstep(.55,.95,side))*uBase; // never too dark to read
 // Leaf is a mirror of sorts: each face shows its own patch of the window, and flares where the sunlight finds it.
 vec2 w=mix(N.xy*vec2(.80,.95)+(q/vec2(470.,230.)-.5)*vec2(1.1,.7),vec2(N.x,-N.z)*.8+(q/vec2(400.,90.)-.5)*.5,uFloor);
 c+=seen(w/max(1.,length(w)*1.08),log2(uWinSize)-4.3)*mix(gold,vec3(1),.45)*mix(.62,.12,uFloor)*smoothstep(-.35,.75,side);
 if(uFloor>.5)c+=mix(gold,vec3(1),.3)*sunlit(P,normalize(mix(out_,N,.75)))*.60;
 c=mix(vec3(.004),c,in_);c/=1.+max(max(c.r,c.g),c.b)*.12;o=vec4(mix(12.92*c,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c)),1);}`;

// ---- Light spreading in the eye, then paper.
const DOWN = HEAD + `out vec4 o;uniform sampler2D uS;uniform vec2 uR;uniform int uFirst;
vec3 k(vec2 q){vec3 c=min(textureLod(uS,q,0.).rgb,vec3(40.));return uFirst==1?c/(1.+max(c.r,max(c.g,c.b))*.12):c;}
void main(){vec2 uv=gl_FragCoord.xy/uR,h=.5/uR;vec3 c=k(uv)*4.+k(uv+h)+k(uv-h)+k(uv+vec2(h.x,-h.y))+k(uv+vec2(-h.x,h.y));o=vec4(c/8.,1);}`;
const UP = HEAD + `out vec4 o;uniform sampler2D uS;uniform vec2 uR;void main(){vec2 uv=gl_FragCoord.xy/uR,h=.5/vec2(textureSize(uS,0));vec3 c=texture(uS,uv+vec2(-h.x*2.,0)).rgb+texture(uS,uv+vec2(h.x*2.,0)).rgb+texture(uS,uv+vec2(0,h.y*2.)).rgb+texture(uS,uv-vec2(0,h.y*2.)).rgb;
 c+=2.*(texture(uS,uv+h).rgb+texture(uS,uv-h).rgb+texture(uS,uv+vec2(h.x,-h.y)).rgb+texture(uS,uv+vec2(-h.x,h.y)).rgb);o=vec4(c/12.,1);}`;
const FINISH = HEAD + NOISE + VIEW + `out vec4 o;uniform sampler2D uScene,uShafts,uBloom,uNear;uniform vec2 uR,uSoft;uniform float uExposure,uShutter;uniform vec3 uCam,uCam0,uRight0,uUp0,uForward0;uniform vec4 uLens0;
// Whatever lies further away than uSoft.x meters is out of focus, by uSoft.y pixels. Nothing nearer bleeds into it.
vec3 focused(vec2 uv){vec4 s=texture(uScene,uv);if(uSoft.y<.4||s.a<uSoft.x)return s.rgb;vec3 c=min(s.rgb,vec3(9.));float t=1.;
 for(int i=1;i<16;i++){float a=float(i)*2.3999632;vec4 k=textureLod(uScene,uv+sqrt(float(i)/15.)*uSoft.y*vec2(cos(a),sin(a))/uR,0.);float w=step(uSoft.x,k.a);c+=min(k.rgb,vec3(9.))*w;t+=w;}return c/t;}
vec3 tone(vec3 c){float p=max(c.r,max(c.g,c.b));if(p<1e-6)return c;float np=p<.55?p:1.-.45*exp(-(p-.55)/.45);return mix(c*(np/p),vec3(np),smoothstep(1.6,10.,p)*.35*vec3(.75,.85,.65));}
// How far a point of the picture has moved since the last one while the viewer flies, drawn out along its way as a film camera would.
vec3 swept(vec2 uv){float far=texture(uScene,uv).a;vec3 d=uCam+ray(uv)*far-uCam0;float z=dot(d,uForward0);if(z<.1)return texture(uScene,uv).rgb+texture(uShafts,uv).rgb;
 vec2 by=(uv-((vec2(dot(d,uRight0),dot(d,uUp0))/z-uLens0.zw)/uLens0.xy*.5+.5))*uShutter;by*=min(1.,.022/max(length(by),1e-5));
 float jit=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.0671106,.00583715))))-.5;vec3 c=vec3(0);for(int i=0;i<9;i++){vec2 q=uv+by*((float(i)+.5+jit)/9.-.5);c+=min(textureLod(uScene,q,0.).rgb,vec3(12.))+textureLod(uShafts,q,0.).rgb;}return c/9.;}
void main(){vec2 uv=gl_FragCoord.xy/uR;vec3 c=uShutter>0.?swept(uv):focused(uv)+texture(uShafts,uv).rgb;
 vec3 near=texture(uNear,uv).rgb,wide=texture(uBloom,uv).rgb;c+=near*vec3(.017,.023,.050)+wide*vec3(.008,.0095,.016);
 c=tone(c*uExposure);c=mix(12.92*c,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));
 vec2 p=gl_FragCoord.xy;vec3 a=vec3(h21(p+.5),h21(p+91.7),h21(p+37.3)),b=vec3(h21(p+171.1),h21(p+211.9),h21(p+13.7));o=vec4(c+(a+b-1.)/255.,1);}`;
return { PROJECT, STONE_VERTEX, STONE_FRAGMENT, SKYHOLE, LAMP, AVERAGES, TABLE, SHAFTS, TILE, BAKE_VERTEX, BAKE_FRAGMENT, SHADOW_VERTEX, SHADOW_FRAGMENT, HALL_VERTEX, HALL_FRAGMENT, WHEEL_VERTEX, SKY, WHEEL_FRAGMENT, PIECE_ATTRIBUTES, PIECE_VERTEX, PIECE_FRAGMENT, GUEST_VERTEX, GUEST_FRAGMENT, GUEST_SHADOW_VERTEX, GUEST_SHADOW_FRAGMENT, CANDLE_VERTEX, CANDLE_FRAGMENT, DUST_VERTEX, DUST_FRAGMENT, GILD, DOWN, UP, FINISH };
}
