// The glass: one shader draws every pane, whether it hangs in the air as a rough lump or sits leaded in its opening.
// Nothing in a neuron's pane is invented: its twelve pieces are the neuron's twelve numbers, one per month.
import { HEAD, NOISE } from "./gl.js?v=11";

export const FLOATS = 28;
export const DYE = { blue: 0, ruby: 1, gold: 2, green: 3, murrey: 4, white: 5, azure: 6 };

/** Per-pane numbers in the order the shader reads them. */
export function pack(panes) {
    const data = new Float32Array(panes.length * FLOATS);
    panes.forEach((p, i) => data.set([
        p.x, p.y, p.angle, half(p),
        p.kind, p.k, p.R, p.L,
        p.seed, p.style, p.month, 0,
        ...p.dyes.map((d) => DYE[d]), 0,
        ...(p.neuron ? crests(p.neuron, p.angle, p.flip) : []),
    ], i * FLOATS));
    return data;
}

/** A neuron's six waves in the pane's own axes (+y points outward), scaled so its crests reach 1: cos then sin. */
export function crests(o, angle, flip) {
    const c = [], s = [];
    let size = 0;
    for (let h = 1; h <= 6; h++) {
        const a = h * angle, x = o.cos[h - 1], y = o.sin[h - 1];
        c.push(flip * (x * Math.cos(a) + y * Math.sin(a)));
        s.push(flip * (y * Math.cos(a) - x * Math.sin(a)));
        size += (x * x + y * y);
    }
    const f = 1 / (Math.sqrt(size) || 1);
    return [...c, ...s].map((v) => v * f);
}
const half = (p) => (p.kind === 1 ? Math.max(p.L, p.R * 1.5) : p.kind === 2 ? p.L : p.R) + 0.012;

export const PANE_ATTRIBUTES = ["aSeat", "aForm", "aMark", "aDye", "aW0", "aW1", "aW2", "aGain"];

export const PANE = NOISE + `
const float TAU=6.2831853,STEP=.5235988,HALF=.2617994,BAR=.026,LEAD=.0021;
uniform sampler2D uNames;uniform float uTurned;
float cut(float d,float px){return smoothstep(-px*.55,px*.55,d);}
// Seven dyes, each from its deepest piece to its palest, read off photographs of the roses at Chartres and Paris.
vec3 dye(float f,float t){vec3 a,b,c;
 if(f<.5){a=vec3(.0026,.0078,.046);b=vec3(.0050,.026,.122);c=vec3(.0125,.062,.205);}
 else if(f<1.5){a=vec3(.046,.0019,.0023);b=vec3(.118,.0034,.0036);c=vec3(.198,.0052,.0028);}
 else if(f<2.5){a=vec3(.130,.050,.0035);b=vec3(.220,.110,.0090);c=vec3(.290,.185,.032);}
 else if(f<3.5){a=vec3(.0028,.022,.0085);b=vec3(.0080,.052,.020);c=vec3(.022,.094,.044);}
 else if(f<4.5){a=vec3(.016,.0036,.0115);b=vec3(.042,.0095,.0290);c=vec3(.094,.027,.066);}
 else if(f>5.5){a=vec3(.0066,.036,.112);b=vec3(.0175,.088,.225);c=vec3(.045,.165,.330);}
 else{a=vec3(.100,.108,.080);b=vec3(.170,.178,.135);c=vec3(.290,.295,.235);}
 return t<.5?mix(a,b,t*2.):mix(b,c,t*2.-1.);}
float wave(float a,vec4 w0,vec4 w1,vec4 w2){float v=0.;
 v+=w0.x*cos(a)+w0.y*cos(2.*a)+w0.z*cos(3.*a)+w0.w*cos(4.*a)+w1.x*cos(5.*a)+w1.y*cos(6.*a);
 v+=w1.z*sin(a)+w1.w*sin(2.*a)+w2.x*sin(3.*a)+w2.y*sin(4.*a)+w2.z*sin(5.*a)+w2.w*sin(6.*a);return v;}
// Distance inside the opening (positive = inside), with the length run along its edge in s.
float opening(vec2 p,float kind,float k,float R,float L,out float s){
 if(kind<.5){float st=TAU/k,ov=k<3.5?1.10:k<4.5?1.16:k<5.5?1.19:1.22,sn=min(.95,sin(st*.5)*ov),rho=R*sn/(1.+sn),D=R-rho;
  float a=atan(p.x,p.y),c=floor(a/st+.5);a-=c*st;vec2 q=length(p)*vec2(sin(a),cos(a))-vec2(0,D);
  s=(atan(q.x,q.y)+c*5.)*rho;float hh=D*sin(st*.5),cusp=D*cos(st*.5)+sqrt(max(0.,rho*rho-hh*hh));
  return max(rho-length(q),cusp+.0015-length(p));}
 if(kind<1.5){ // lancet: two sides that follow the spokes, under a pointed head
  float r=R+BAR*.5,cr=r/sin(HALF),side=(cr+p.y)*sin(HALF)-abs(p.x)*cos(HALF)-BAR*.5,Ra=1.6*R;
  float head=Ra-length(vec2(abs(p.x)+Ra-R,max(p.y,0.)));
  s=p.y+(p.x>0.?9.:0.);if(p.y<-L+.012){s=p.x;}
  return p.y>0.?head:min(min(side,p.y+L),R*1.02-abs(p.x));}
 if(kind<2.5){float Rv=(L*L+R*R)/(2.*R),o=Rv-R;s=Rv*atan(p.y,abs(p.x)+o)+(p.x>0.?9.:0.);return Rv-length(vec2(abs(p.x)+o,p.y));}
 if(kind<3.5){float g=length(vec2(p.x,1.+p.y)),rim=.991-g,c=R-length(p);s=rim<c?atan(p.x,1.+p.y):atan(p.x,-p.y)*R+3.;return min(rim,c);}
 s=atan(p.x,p.y)*R;return R-length(p);}
struct Bit{float dye,tone,id,open,near,ink;}; // which dye, how pale, which piece, how open, distance to the nearest lead, paint
float pale(float id){float h=h11(id*17.13+1.);return h<.22?.02+.8*h:h<.72?.30+.4*(h-.22):h<.92?.62+.9*(h-.72):1.;} // neighbors differ by a full step
void lay(inout Bit b,float f,float tone,float id,float d,float px){b.dye=f;b.tone=tone;b.id=id;b.open=cut(d,px);b.near=d;b.ink=1.;}
// A strip of small panes, each a little longer or shorter than the last.
void strip(inout Bit b,float f,float id,float s,float len,float d,float px){
 float u=s/len;u+=.27*sin(u*2.1+id)+.15*sin(u*5.3+id);float c=floor(u),n=id+c*1.37;d=min(d,(.5-abs(fract(u)-.5))*len)-LEAD*.5;lay(b,f,pale(n),n,d,px);
 if(f>4.5&&f<5.5){float h=h11(n*3.1+4.);if(h>.93)b.open*=.06;else if(h>.66)b.tone*=.35;}}        // a few white pieces are dirty or gone
void mosaic(inout Bit b,vec2 q,float cell,float A,float B,float style,float px){
 vec2 g=mat2(.70711,.70711,-.70711,.70711)*q/cell;float lw=LEAD*.62;
 if(style<.5){ // bars crossing on the slant, a pearl on every crossing
  vec2 c=floor(g+.5),f=g-c,a=abs(f);float w=.155,pearl=.19-length(f);
  if(pearl>-.05){float n=dot(c,vec2(3.1,7.7));lay(b,5.,pale(n)*.8,n,pearl*cell-lw*.7,px);return;}
  float bar=w-min(a.x,a.y);
  if(bar>-.02){bool up=a.x<a.y;float n=dot(c,vec2(5.3,2.9))+(up?.5:0.)+(up?step(0.,f.y):step(0.,f.x))*.31;lay(b,B,pale(n),n,min(bar*cell,(length(f)-.21)*cell)-lw*.6,px);}
  else{vec2 c2=floor(g);float n=dot(c2,vec2(11.7,4.3))+3.;lay(b,A,pale(n),n,(-bar-.02)*cell-lw*.6,px);}
 }else{ // circles overlapping, so every pearl sits among four leaves
  g*=1.04;vec2 c=floor(g),f=g-c,h=f-.5;float own=.7071-length(h);
  vec2 n=abs(h.x)>abs(h.y)?vec2(sign(h.x),0):vec2(0,sign(h.y));float leaf=min(own,.7071-length(h-n));
  vec2 k=floor(g+.5);float pearl=.14-length(g-k);
  if(pearl>-.05){float m=dot(k,vec2(3.1,7.7));lay(b,5.,pale(m)*.8,m,pearl*cell-lw*.7,px);return;}
  if(leaf>-.01){float m=dot(c+c+n,vec2(5.3,2.9));lay(b,B,pale(m),m,min(leaf*cell-lw*.6,(length(g-k)-.17)*cell),px);}
  else{float m=dot(c,vec2(11.7,4.3))+3.;lay(b,A,pale(m),m,(-leaf-.01)*cell-lw*.6,px);}
 }}
// Twelve pieces round a boss, one for each month. Color says which way that month pushes the neuron, length says how hard.
void rosette(inout Bit b,vec2 d,float K,float shift,vec3 dyes,float seed,vec4 w0,vec4 w1,vec4 w2,float px){
 float r=length(d),a=atan(d.x,d.y),n=floor(a/STEP-shift+.5)+shift,f=a-n*STEP,v=wave(n*STEP,w0,w1,w2),x=r*abs(sin(f)),y=r*cos(f),boss=K*.215,far=K*mix(.60,.985,clamp(abs(v),0.,1.));
 float wedge=r*abs(sin(HALF-abs(f)))-LEAD*.55,wide=far*tan(HALF)*.98,cap=far-wide*.55; // a petal with a rounded head
 float tip=y>cap?1.-length(vec2(x/wide,(y-cap)/(far-cap))):1.-x/(y*tan(HALF)+1e-4);tip*=wide*.9;
 float up=step(0.,v),id=seed+n*3.7;
 if(r<boss){lay(b,r<boss*.5?dyes.y:5.,r<boss*.5?.9:.7,seed+7.,abs(r-boss*.5)-LEAD*.45,px);b.open*=cut(boss-r-LEAD*.4,px);b.near=min(b.near,boss-r);return;}
 if(tip>LEAD*.4){lay(b,abs(v)<.12?5.:up>.5?dyes.x:dyes.y,clamp(.25+.75*abs(v)*(.7+.6*h11(id)),0.,1.),id,min(min(tip-LEAD*.4,wedge),r-boss-LEAD*.5),px);
  float line=min(abs(tip-.0050),max(x-.0002,(K*.36-r)*.5)),hatch=abs(fract((r-x*1.2)/.0052)-.5)*.0052; // contour, midrib and hatching in brown paint
  b.ink=mix(.20,1.,smoothstep(.0003,.0014,line))*mix(.66,1.,max(smoothstep(.0002,.0011,hatch),smoothstep(.0,.35,x/(y*tan(HALF)))));}
 else lay(b,dyes.z,pale(id+50.)*.6,id+50.,min(min(-tip-LEAD*.4,wedge),K-r),px);}
// Light let through (rgb) and how much of the texel is glass (a).
vec4 pane(vec2 p0,vec4 form,vec4 mark,vec3 dyes,vec4 w0,vec4 w1,vec4 w2,float px){
 float kind=form.x,k=form.y,R=form.z,L=form.w,s,seed=mark.x,style=mark.y;float e0=opening(p0,kind,k,R,L,s);
 if(e0<-px)return vec4(0);
 bool month=kind>2.5&&kind<3.5,tall=kind>.5&&kind<2.5,tiny=kind>3.5;float shift=style<.5?0.:.5;
 vec2 wob=vec2(vn(p0*46.+seed),vn(p0*46.+seed+31.))-.5,p=p0+wob*.0034;float e=e0+wob.x*.0016;   // cut by hand, not by ruler
 float size=month?.14:tall?R*1.3:R,pe=clamp(size*.052,.0030,.0062),fi=clamp(size*.10,.0045,.0110),edge=tiny?pe:pe+fi,field=e-edge;
 float rad=length(vec2(p.x,1.+p.y)),M=tiny||tall?0.:month?.0425:R*(k<3.5?.47:k<4.5?.57:k<5.5?.61:.64);
 vec2 d=p-(month?vec2(0,-.1445):vec2(0));float r=length(d),a=atan(d.x,d.y),q=M-r;Bit b=Bit(dyes.x,.5,0.,1.,1.,1.);
 if(M>0.&&q>-LEAD*.5&&e0>pe*.6){
  float wr=max(M*.085,.0040);
  if(q<wr)strip(b,5.,seed+80.,a*M,wr*2.4,min(q,wr-q),px);
  else if(month){ // a wheel of twelve, with as many gold spokes as the number of the month
   float K=M-wr,n=floor(mod(a+TAU,TAU)/STEP+.0),f=mod(a+TAU,TAU)-(n+.5)*STEP,many=mark.z<.5?12.:mark.z,wedge=r*abs(sin(HALF-abs(f)))-LEAD*.5;
   if(r<K*.24)lay(b,5.,.8,seed+7.,K*.24-r-LEAD*.4,px);
   else if(r>K*.80)lay(b,dyes.y,pale(seed+n*2.3),seed+n*2.3,min(min(wedge,r-K*.80-LEAD*.4),K-r-LEAD*.4),px);
   else lay(b,n<many-.5?2.:dyes.x,n<many-.5?.85:.12+.25*h11(n+seed),seed+n*5.1,min(min(wedge,r-K*.24-LEAD*.4),K*.80-r-LEAD*.4),px);}
  else rosette(b,d,M-wr-LEAD*.5,shift,dyes,seed,w0,w1,w2,px);}
 else if(e<pe)strip(b,5.,seed,s,pe*2.1,min(e+.0010,pe-e),px);
 else if(tiny){ // roundels and beads: a boss in a ring of six
  float K=R-pe,n=floor(a/TAU*6.),f=abs(fract(a/TAU*6.)-.5),in_=K*.46;
  if(r<in_)lay(b,dyes.y,.95,seed,in_-r-LEAD*.4,px);else lay(b,dyes.x,pale(seed+n),seed+n,min(min(r-in_-LEAD*.4,K-r-LEAD*.3),r*(.5-f)*TAU/6.-LEAD*.4),px);}
 else if(e<edge)strip(b,dyes.y,seed+40.,s,fi*3.4,min(e-pe,edge-e),px);
 else if(month&&rad>.8985){ // the month's name, scratched clear out of dark paint on its own strip of glass
  vec2 t=vec2(atan(p0.x,1.+p0.y)*.94/.338+.5,(rad-.9030)/.0785);float n=floor(t.x*4.+.5);
  lay(b,5.,.72,seed+n,min(min(field+.004,rad-.8985-LEAD*.5),(.5-abs(fract(t.x*4.+.5)-.5))*.085-LEAD*.3),px);
  float up=cos(mark.z*STEP+uTurned)+.2588;if(up<0.)t=1.-t; // names stand the right way up: they fade and turn over halfway between two notches
  float ink=t.x>.01&&t.x<.99&&t.y>.01&&t.y<.99?textureLod(uNames,vec2(t.x,(mark.z+1.-t.y)/12.),max(0.,log2(px/.00066))).r:0.;
  b.ink=mix(.014,1.,smoothstep(.30,.62,ink)*smoothstep(0.,.12,abs(up)));}
 else if(tall){ // twelve steps up a stem, the month nearest its own seat at the foot, read the same way as the rosettes: color for which way, width for how hard
  float foot=kind<1.5?-L+edge:-L*.86,head=kind<1.5?R*1.22:L*.80,X=abs(p.x),u=(p.y-X*.62-foot)/(head-foot)*12.,n=clamp(floor(u),0.,11.),v=wave((n+shift)*STEP,w0,w1,w2),id=seed+n*3.7+(p.x>0.?1.:0.);
  float rung=(n<.5&&u<.5?1.:.5-abs(fract(u)-.5))*(head-foot)/12.*.85,rib=X-.0026,wide=(X+field)*mix(.30,.94,clamp(abs(v),0.,1.))-X;if(n>10.5&&u>11.5)rung=1.;
  if(rib<0.&&field>.006)lay(b,2.,pale(floor(p.y/.016)+seed)*.8,seed+floor(p.y/.016),min(-rib-LEAD*.1,(.5-abs(fract(p.y/.016)-.5))*.016-LEAD*.3),px);
  else if(wide>0.){lay(b,v>0.?dyes.y:dyes.x,clamp(.42+.58*abs(v)*(.5+.8*h11(id)),0.,1.),id,min(min(rung-LEAD*.5,rib-LEAD*.3),min(field,wide)-LEAD*.45),px);
   float along=abs(fract(u)-.5),hatch=abs(fract((p.y+X*1.6)/.0062)-.5)*.0062;b.ink=mix(.34,1.,smoothstep(.0,.10,abs(along-.27)))*mix(.72,1.,max(smoothstep(.0002,.0012,hatch),step(along,.27)));}
  else{float gap=min(-wide,field)-LEAD*.35;if(R<.09)lay(b,dyes.z,pale(id+50.)*.6,id+50.,min(gap,rung-LEAD*.4),px);else{mosaic(b,p,.030,dyes.z,dyes.y==dyes.z?dyes.x:dyes.y,0.,px);b.near=min(b.near,gap);b.open*=cut(gap,px);}}}
 else if(size<.095){ // small rounds: one painted leaf in every lobe
  float st=TAU/k,c=floor(atan(p.x,p.y)/st+.5),an=atan(p.x,p.y)-c*st;vec2 l=length(p)*vec2(sin(an),cos(an))-vec2(0,R*.74);
  lay(b,dyes.x,pale(seed+c*3.3),seed+c*3.3,min(min(field,-q),length(p)*abs(sin(st*.5-abs(an)))-LEAD*.4)-LEAD*.3,px);
  float leaf=max(R*.13-length(vec2(l.x,(l.y-R*.02)*.62)),R*.095-length(vec2(abs(l.x)-R*.12,(l.y+R*.01)*.85)));b.ink=mix(.30,1.,smoothstep(.0,.0016,abs(leaf)))*mix(1.,.62,step(0.,leaf));}
 else{mosaic(b,p,.037,dyes.x,dyes.y,style>.5?1.:0.,px);float in_=min(field,month?min(-q,.8985-rad):-q)-LEAD*.4;b.near=min(b.near,in_);b.open*=cut(in_,px);}
 // Each piece is one flat sheet: a tone of its own, streaks where the dye did not mix, a few seeds of trapped air.
 float an=h11(b.id*5.71+seed+9.)*TAU;vec2 u=mat2(cos(an),sin(an),-sin(an),cos(an))*p;
 vec3 c=dye(b.dye,b.tone)*mix(.66,1.30,h11(b.id*3.31+seed+2.))*(.80+.40*vn(vec2(u.x*22.,u.y*190.)+b.id*7.3))*(.86+.28*vn(p*31.+b.id*3.1));
 vec2 bc=vec2(u.x*130.,u.y*210.);if(h21(floor(bc)+b.id)>.95){float d2=length(fract(bc)-.5);c*=1.+.22*exp(-d2*d2*34.)-.20*exp(-(d2-.31)*(d2-.31)*81.);}
 float dirt=fbm(p*34.+seed),wash=smoothstep(.0,.0060,b.near+.0040*(dirt-.30));c*=mix(vec3(.34,.27,.22),vec3(1),wash);   // grime sits where the leads meet the glass
 c*=mix(vec3(1),vec3(.62,.50,.42),1.-b.ink)*b.ink*(.84+.30*vn(p*150.+seed));c*=.80+.40*fbm(p*8.+seed*.7);
 float bar=1.;if(!tiny&&!month&&R>.1)bar=min(abs(abs(p0.y)-R*.34),abs(abs(p0.x)-R*.34));else if(tall)bar=min(abs(p0.y+L*.42),abs(p0.y-L*.18));else if(month&&rad<.8985)bar=r>M?abs(p0.x):1.;
 b.open*=mix(.03,1.,cut(bar-.0021,px));                                                         // the iron that holds it up
 float seen=cut(e0,px);return vec4(c*b.open*seen,seen);}
`;

export const PANE_VERTEX = HEAD + `
in vec4 aSeat,aForm,aMark,aDye,aW0,aW1,aW2;in float aGain;uniform float uSpan;
out vec2 vP;flat out float vGain;flat out vec4 vForm,vMark,vW0,vW1,vW2;flat out vec3 vDye;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vP=q*aSeat.w;float s=sin(aSeat.z),c=cos(aSeat.z);
 vec2 w=aSeat.xy+vec2(vP.x*c+vP.y*s,-vP.x*s+vP.y*c);vForm=aForm;vMark=aMark;vDye=aDye.xyz;vW0=aW0;vW1=aW1;vW2=aW2;vGain=aGain;
 gl_Position=aGain>0.?vec4(w/uSpan,0,1):vec4(2,2,2,1);}`; // no gain yet: not in its seat
export const PANE_FRAGMENT = HEAD + `in vec2 vP;flat in vec4 vForm,vMark,vW0,vW1,vW2;flat in vec3 vDye;flat in float vGain;out vec4 o;uniform float uPx;` + PANE + `
void main(){o=pane(vP,vForm,vMark,vDye,vW0,vW1,vW2,uPx);if(o.a<=0.)discard;o.rgb*=vGain;}`;
