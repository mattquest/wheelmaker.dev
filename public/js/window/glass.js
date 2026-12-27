// The glass: slabs an inch thick, hewn with a hammer and set in black. They are painted once for every window, all of them lit. After that
// each picture of the window only says how much light every field lets through, and which way up the wheel stands.
import { HEAD, NOISE } from "./gl.js?v=20";
import { HALL } from "./hall.js?v=20";
import { FIELDS, RINGS, SLAB } from "./design.js?v=20";

export const SPAN = 1.02;                  // the pictures of the window reach this far, in window radii
const n = (x) => x.toFixed(5), ends = RINGS.map((r) => r.to), rim = ends.at(-1), IRON = [0.045, 0.050, 0.060, 0.075, 0.085];       // how wide the iron rings are, in meters

/** The iron wheel that holds the glass: twelve spokes and five rings inside a rim. */
export const WHEEL = `
const float WR=${n(HALL.glass)},SPAN=${n(SPAN)},RIM=${n(rim)};
// How far a point of the wheel is from the nearest iron, in meters. Less than nothing on the iron itself.
float clear(vec2 p){float r=length(p);vec2 a=abs(p);if(a.y>a.x)a=a.yx;
 float d=r<${n(ends[0])}?9.:min(abs(a.y*.96592583-a.x*.25881905),abs(a.y-a.x)*.70710678)*WR-(.0149+.0273*r);
 ${ends.slice(0, -1).map((at, i) => `d=min(d,abs(r-${n(at)})*WR-${n(IRON[i] / 2)});`).join("")}return min(d,(RIM-r)*WR);}
// Which field of glass it lies in: the hub, then twelve to a ring.
int pane(vec2 p){float r=length(p);int ring=${ends.slice(0, -1).map((at) => `int(r>${n(at)})`).join("+")};return ring==0?0:(ring-1)*12+1+int(mod(floor(atan(p.x,p.y)/.52359878+.5),12.));}
`;

export const SLAB_ATTRIBUTES = ["aA", "aB", "aDye", "aOwn"];
if (SLAB !== SLAB_ATTRIBUTES.length * 4) throw new Error("A slab has another number of numbers.");
export const SLAB_VERTEX = HEAD + `in vec4 aA,aB,aDye,aOwn;out vec2 vP;flat out vec4 vA,vB,vDye,vOwn;
void main(){vP=gl_VertexID<2?(gl_VertexID==0?aA.xy:aA.zw):gl_VertexID==2?aB.zw:aB.xy;vA=aA;vB=aB;vDye=aDye;vOwn=aOwn;gl_Position=vec4(vP/${n(SPAN)},0,1);}`;
/** Paints one slab: how much light gets through its colors, and how its chipped edge leans. */
export const SLAB_FRAGMENT = HEAD + NOISE + WHEEL + `in vec2 vP;flat in vec4 vA,vB,vDye,vOwn;layout(location=0)out vec4 oGlass;layout(location=1)out vec4 oEdge;uniform float uPx;
vec2 inward(vec2 a,vec2 b){vec2 e=normalize(b-a);return vec2(e.y,-e.x);}
// Struck with a hammer: each blow takes a shell of glass out of the edge, and every shell leans its own way.
vec2 shells(vec2 q,out float own){vec2 c=floor(q),lean=vec2(0);float d1=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 n=c+vec2(x,y),v=n+.1+.8*vec2(h21(n+3.7),h21(n+91.3))-q;float l=dot(v,v);if(l<d1){d1=l;lean=vec2(h21(n+5.1),h21(n+47.9))-.5;own=h21(n+2.);}}return lean;}
void main(){float seed=vOwn.x,lit=vOwn.y,gap=vOwn.z,corner=vOwn.w,r1=h11(seed+1.3),r2=h11(seed+7.7),r3=h11(seed+13.1),r4=h11(seed+29.9);
 vec2 m=vP*WR,w=m+(vec2(vn(m*13.+seed),vn(m*13.+seed+40.))-.5)*.011,n0=inward(vA.xy,vA.zw),n1=inward(vA.zw,vB.xy),n2=inward(vB.xy,vB.zw),n3=inward(vB.zw,vA.xy);
 // How deep inside its outline a point lies, and which way in is.
 vec4 e=vec4(dot(w-vA.xy*WR,n0),dot(w-vA.zw*WR,n1),dot(w-vB.xy*WR,n2),dot(w-vB.zw*WR,n3))-gap,c=(e+e.yzwx-corner)*.70711;
 float d=min(min(e.x,e.y),min(e.z,e.w)),k=min(min(c.x,c.y),min(c.z,c.w));vec2 g=d==e.x?n0:d==e.y?n1:d==e.z?n2:n3;if(k<d){d=k;g=normalize(k==c.x?n0+n1:k==c.y?n1+n2:k==c.z?n2+n3:n3+n0);}
 float iron=clear(w/WR)-.006;if(iron<d){d=iron;const vec2 h=vec2(.004,0);g=normalize(vec2(clear(w/WR+h)-clear(w/WR-h),clear(w/WR+h.yx)-clear(w/WR-h.yx))+1e-6);}
 float open=smoothstep(-.5,.5,d/uPx);if(open<=0.)discard;d=max(d,0.);
 float own,turn=r1*6.2832;vec2 q=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*m,shell=shells(m*(8.5+5.*r1)+seed*3.,own);
 float wide=(.022+.030*vn(m*6.+seed))*(.6+.8*h11(own*91.+seed)),bevel=1.-smoothstep(0.,wide,d);
 // The middle is clear and deep. Toward the edge there is less of it, so its color is paler there.
 vec3 T=pow(max(vDye.rgb,1e-4),vec3(clamp((1.-.55*bevel*(.4+.6*own))*(1.+.20*(fbm(q*4.+seed)-.5))*vDye.a,.15,3.)));
 T*=mix(.66,1.32,smoothstep(.25,.75,fbm((m+(vec2(r3,r4)-.5)*3.)*.8+q*2.2)))*mix(.70,1.30,h11(seed+3.1))*lit;       // each shows its own piece of the sky
 for(int i=0;i<2;i++){vec2 s=m*(i==0?46.:95.)+seed,at=floor(s);if(h21(at+float(i)*17.)>.86){float l=length(fract(s)-.5-.3*vec2(h21(at+3.)-.5,h21(at+9.)-.5)),R=.08+.14*h21(at+5.);T*=1.+.9*exp(-l*l/(R*R*.12))-.5*exp(-(l-R)*(l-R)/(R*R*.05));}}  // trapped air
 vec2 N=-g*bevel*(.7+.6*r2)+shell*(1.1*bevel+.10)+(vec2(vn(m*30.+seed),vn(m*30.+seed+9.))-.5)*.10;float ripple=.18*bevel*(.5*sin(d*900.+6.*vn(m*22.+seed)));
 oGlass=vec4(T*.5*open,1);oEdge=vec4(clamp(N*.36+.5,0.,1.),clamp(bevel*1.1+.10,0.,1.),ripple*2.5+.5);}`;

/** The picture of the window that lights the hall: every field as bright as it is just now, and open sky where a seat is still empty. */
export const WINDOW = HEAD + WHEEL + `out vec4 o;uniform sampler2D uGlass,uEdge;uniform vec2 uR,uTurn;uniform float uGains[${FIELDS}];
void main(){vec2 uv=gl_FragCoord.xy/uR,p=(uv*2.-1.)*SPAN;float px=2.*SPAN*WR/uR.x,gain=length(p)<RIM?uGains[pane(p)]:0.;
 if(gain<=0.){o=vec4(vec3(.42,.46,.50)*smoothstep(-.5,.5,clear(p)/px),0);return;}
 // The light comes from the sky above. Edges that lean toward it flash, the others go dark, whichever way the wheel stands.
 vec4 e=texture(uEdge,uv);vec2 N=(e.xy-.5)/.36,sky=vec2(.25*uTurn.x-.85*uTurn.y,.25*uTurn.y+.85*uTurn.x);float glint=pow(clamp(.5+.62*dot(N,sky)+(e.w-.5)*.4,0.,1.),3.);
 vec3 T=texture(uGlass,uv).rgb*2.*mix(.86,mix(.16,3.1,glint),e.z);T=mix(T,vec3(max(T.r,max(T.g,T.b)))*vec3(1.,.98,.95),.16*e.z*smoothstep(.5,.95,glint));o=vec4(T*gain,1);}`;
