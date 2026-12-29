/* Real-data hologram engine.
   Each view is baked from real sources: Copernicus Sentinel-2 imagery, Copernicus GLO-30 elevation,
   Overture Maps building footprints and heights (OpenStreetMap and others). A few landmarks whose
   shape the data cannot capture are modelled by hand from published dimensions (see MODELS). */
(()=>{
const $=s=>document.querySelector(s);
const A=window.ATLAS;A.debug=A.debug||/[?&]debug/.test(location.search);
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
if(!window.THREE){$('#boot').textContent='The 3D engine could not load. Check your connection and reload.';return}
const T=THREE,V3=T.Vector3,PI=Math.PI,C=h=>new T.Color(h);
if(T.ColorManagement&&'legacyMode'in T.ColorManagement)T.ColorManagement.legacyMode=false;
const RAD=2.985;

/* ---------- shared uniforms + projected-material patch ---------- */
const U={uTime:{value:0},uReveal:{value:-1},uPop:{value:0},uGlitch:{value:0},uNight:{value:0},uRad:{value:RAD},uHoloCol:{value:C(0x5ff7e4)},uMs:{value:1500},uExag:{value:1},uStyle:{value:0},uFan:{value:0},uFanDesert:{value:0},uFanRoof:{value:C(0xe0b04a)},uPT:{value:[0,1,2,3,4,5,6,7].map(()=>new T.Vector3())},uPB:{value:[0,1,2,3,4,5].map(()=>new T.Vector3())},uPR:{value:[0,1,2,3].map(()=>new T.Vector3())},uTerr:{value:.05},uEx:{value:1},uFold:{value:0},uHB:{value:1},uRR:{value:0},uChoc:{value:0}};
/* paper fibre sheet, drawn once on a canvas (R: fibres, G: tooth, B: cloudy formation); tiled in world space and mip-mapped so it never shimmers */
function fibTex(){const N=512,cv=document.createElement('canvas');cv.width=cv.height=N;const x=cv.getContext('2d');let s=12345;const R=()=>(s=(s*16807)%2147483647)/2147483647;
 x.fillStyle='#808080';x.fillRect(0,0,N,N);x.lineCap='round';
 for(let i=0;i<3200;i++){const px=R()*N,py=R()*N,a=R()*PI,l=5+R()*26,bd=(R()-.5)*9,lt=R()<.6,al=.05+R()*.15,ca=Math.cos(a),sa=Math.sin(a);x.strokeStyle=lt?`rgba(255,255,255,${al})`:`rgba(0,0,0,${al*.7})`;x.lineWidth=.5+R()*1.2;
  for(const ox of[-N,0,N])for(const oy of[-N,0,N]){const X=px+ox,Y=py+oy;if(X<-40||Y<-40||X>N+40||Y>N+40)continue;x.beginPath();x.moveTo(X,Y);x.quadraticCurveTo(X+ca*l/2-sa*bd,Y+sa*l/2+ca*bd,X+ca*l,Y+sa*l);x.stroke()}}
 const d=x.getImageData(0,0,N,N),p=d.data,vn=(X,Y,P)=>{const h=(i,j)=>{i=((i%P)+P)%P;j=((j%P)+P)%P;const t=Math.sin(i*127.1+j*311.7)*43758.5453;return t-Math.floor(t)};const xi=Math.floor(X),yi=Math.floor(Y),u=(X-xi)*(X-xi)*(3-2*(X-xi)),v=(Y-yi)*(Y-yi)*(3-2*(Y-yi));return (h(xi,yi)*(1-u)+h(xi+1,yi)*u)*(1-v)+(h(xi,yi+1)*(1-u)+h(xi+1,yi+1)*u)*v};
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){const o=(j*N+i)*4;p[o+1]=(vn(i/2,j/2,N/2)*.45+vn(i/5,j/5,N/5)*.3+R()*.25)*255;p[o+2]=(vn(i/64,j/64,N/64)*.5+vn(i/24,j/24,N/24)*.32+vn(i/8,j/8,N/8)*.18)*255}
 x.putImageData(d,0,0);const t=new T.CanvasTexture(cv);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;t.encoding=T.LinearEncoding;return t}
U.uWine={value:0};U.uFib={value:fibTex()};
const PU={uPR:{value:1}};
function patch(mat,defs={}){
 mat.defines=Object.assign(mat.defines||{},defs);
 mat.onBeforeCompile=s=>{
  for(const k in U)s.uniforms[k]=U[k];
  s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
attribute float aDelay;attribute float aBase;uniform float uPop,uTime,uGlitch,uExag,uStyle,uTerr,uEx,uFold,uHB,uChoc;varying vec3 vWp;varying float vB;
uniform float uWine;
#ifdef WIN
attribute vec2 aW;varying vec2 vW2;
#endif
#ifdef CROWN
attribute float aCr;varying float vCr;
#endif
#ifdef TERR
attribute float aSm;
varying float vSm;
#endif
#ifdef WIN
attribute float aG;attribute float aId;varying float vId;attribute float aM;varying float vM;
#endif
float terr(float y){float q=y/uTerr;return uTerr*(floor(q)+smoothstep(.78,1.,fract(q)));}
#ifdef WIN
attribute float aH;varying float vH;
#endif
`).replace('#include <begin_vertex>',`#include <begin_vertex>
float snapL=0.;
#ifdef TERR
if(uStyle>1.5&&uWine<.5&&transformed.y>0.)transformed.y=terr(aSm);vSm=aSm;
#endif
#ifdef SNAP
if(uStyle>1.5){
#ifdef USE_INSTANCING
float y0=(instanceMatrix*vec4(0.,0.,0.,1.)).y,sy=length(instanceMatrix[1].xyz);
#else
float y0=aBase,sy=length(modelMatrix[1].xyz);
#endif
#ifdef WIN
if(aG>0.&&uWine<.5)snapL=terr(aG/uEx)*uEx-aBase;
#else
if(y0>0.&&uWine<.5)snapL=(terr(y0/uEx)*uEx-y0)/max(sy,1e-6);
#endif
transformed.y+=snapL;
#ifdef WIN
{float bb=aBase+snapL;transformed.y=bb+(transformed.y-bb)*uHB;}
#endif
}
#endif
#if defined(TREE)
if(uStyle>1.5&&uChoc<.5&&(length(position.xz)>.15||position.y>.5)){float t=clamp((position.y-.07)/1.1,0.,1.);transformed.xz*=(1.-t)*1.25;transformed.y=.38+t*1.55;}
#ifdef USE_INSTANCING
if(uStyle>1.5&&(uWine>.5||uChoc>.5)){float sxz=length(instanceMatrix[0].xyz),syy=max(length(instanceMatrix[1].xyz),1e-6),r=sxz/syy;
 if(length(position.xz)>.15||position.y>.5){float t=clamp((position.y-.07)/1.1,0.,1.);
  if(uWine>.5){transformed.xz=position.xz*(.16+.95*sqrt(t));transformed.y=.36+t*2.3*r;}else{transformed.xz=position.xz*.95;transformed.y=t*1.7*r;}}
 else transformed=uWine>.5?vec3(position.x*.5,position.y*.8,position.z*.5):position*.02;}
#endif
#endif
#ifdef EXAG
transformed.y*=uExag;
#endif
{float k=clamp((uPop-aDelay)/.9,0.,1.);float e=k<=0.?.001:max(.001,1.-exp(-6.*k)*cos(9.*k));float b=aBase+snapL;
#ifdef EXAG
b*=uExag;
#endif
transformed.y=b+(transformed.y-b)*e;vB=aBase;
#ifdef WIN
vH=aH*(uStyle>1.5?uHB:1.);vId=aId;vM=aM;
#endif
#ifdef WIN
vW2=aW;
#endif
#ifdef CROWN
vCr=aCr;
#endif
vec4 hw=modelMatrix*
#ifdef USE_INSTANCING
instanceMatrix*
#endif
vec4(transformed,1.);float hg=step(.985,fract(sin(floor(hw.y*16.)*7.3+floor(uTime*24.))*43758.5));transformed.x+=hg*uGlitch*.04;vWp=hw.xyz;}`);
  s.vertexShader=s.vertexShader.replace('#include <project_vertex>',`vec4 mvPosition=vec4(transformed,1.);
#ifdef USE_INSTANCING
mvPosition=instanceMatrix*mvPosition;
#endif
mvPosition=viewMatrix*(modelMatrix*mvPosition);gl_Position=projectionMatrix*mvPosition;`);
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
uniform float uReveal,uTime,uRad,uNight,uMs,uStyle,uTerr,uExag,uFan,uFanDesert,uRR,uChoc;uniform vec3 uHoloCol,uFanRoof;uniform vec3 uPT[8];uniform vec3 uPB[6];uniform vec3 uPR[4];varying vec3 vWp;varying float vB;
#ifdef WIN
varying float vH;varying float vId;varying float vM;
#endif
uniform sampler2D uFib;uniform float uWine,uHB;
#ifdef WIN
varying vec2 vW2;
#endif
#ifdef TERR
varying float vSm;
#endif
#ifdef CROWN
varying float vCr;
#endif
#ifndef DEPTH
float hn(vec2 p);
vec3 fibS(vec3 p,vec3 n){vec3 a=abs(n);vec2 q=a.y>.6?p.xz:a.x>a.z?p.zy:p.xy;return texture2D(uFib,q*4.).rgb;}
float h21(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float hnA(vec2 p){float w=length(fwidth(p));return mix(.5,hn(p),clamp(1.6-w,0.,1.));}
float cut(float v,float th){float w=fwidth(v)*.7+.003;return smoothstep(th-w,th+w,v);}
float stp(float x,float w){return 1.-smoothstep(.22-w,.22+w,abs(fract(x)-.5));}
float rows(float x){float w=fwidth(x),lv=max(log2(w*7.),0.),k=floor(lv),s=exp2(-k);return mix(stp(x*s,w*s),stp(x*s*.5,w*s*.5),fract(lv));}
vec3 vor(vec2 p){vec2 i=floor(p),f=fract(p),id=i;float d1=8.,d2=8.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y)),o=vec2(h21(i+g),h21(i+g+7.7))*.8+.1,r=g+o-f;float d=dot(r,r);if(d<d1){d2=d1;d1=d;id=i+g;}else if(d<d2)d2=d;}return vec3(id,sqrt(d2)-sqrt(d1));}
float hn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 k=vec2(127.1,311.7);float a=fract(sin(dot(i,k))*43758.5),b=fract(sin(dot(i+vec2(1.,0.),k))*43758.5),c=fract(sin(dot(i+vec2(0.,1.),k))*43758.5),d=fract(sin(dot(i+vec2(1.,1.),k))*43758.5);return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
#endif`).replace('void main() {',`void main() {if(vWp.y>uReveal||length(vWp.xz)>uRad)discard;float winLit=0.;`);
  if(!defs.DEPTH)s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
float rgh=-1.,mtl=0.,spk=0.,olit=0.,gls=0.;vec4 ovr=vec4(0.);

#ifdef TERR
if(uStyle>.5){vec3 im0=uStyle>1.5?texture2D(uImg,vTU,3.).rgb:texture2D(uImg,vTU).rgb,im=pow(im0,vec3(2.2));float L=dot(im,vec3(.3,.59,.11));vec3 fn=normalize(cross(dFdx(vWp),dFdy(vWp)));
 vec2 wp=vWp.xz*uMs;float hm=max(vWp.y-.06,0.)*uMs/max(uExag,.01);
 if(uStyle<1.5){/* watercolour: transparent washes of the real colours on cold-press paper, with ink contour lines */
  vec3 pg=pow(texture2D(uImg,vTU,3.5).rgb,vec3(2.2)),pe=pow(texture2D(uImg,vTU,1.).rgb,vec3(2.2));float l=dot(pg,vec3(.3,.59,.11));
  vec3 q=pg+.01;vec3 hue=pow(q/max(max(q.r,q.g),q.b),vec3(1.9));float dk=clamp(1.-l*5.,0.,1.);hue*=mix(1.,.5,dk);
  float bl=hn(wp*.003)*.6+hn(wp*.012)*.4,gr=hn(vWp.xz*1800.)*.55+hn(vWp.xz*520.)*.45;float dens=clamp(.68+.4*dk+.5*(bl-.5)+.35*(gr-.5),0.,1.);
  vec3 paper=vec3(.92,.88,.79);vec3 c=paper*mix(vec3(1.),hue,dens*.92);
  c*=1.-clamp(length(pe-pg)*5.,0.,1.)*.32;
  float cl=(vWp.y-.06)/(uTerr*max(uExag,.01)*.5),ln=abs(fract(cl+.5)-.5)/max(fwidth(cl),1e-4);c=mix(c,vec3(.30,.19,.11),(1.-smoothstep(.5,1.3,ln))*step(1.,hm)*.5);
  c*=.93+.07*hn(vWp.xz*3200.);diffuseColor.rgb=c;
 }else{
  if(uWine>.5){/* Wine: a winelands storybook. A patchwork of vineyards whose rows follow the hillsides, golden wheat, lavender and orchards between green verges, fynbos on the slopes, whitewashed towns, late-afternoon light */
   vec3 sr=texture2D(uImg,vTU,4.).rgb;float lum0=dot(sr,vec3(.3,.59,.11)),veg=smoothstep(-.005,.045,sr.g-max(sr.r,sr.b)*.97),urb=texture2D(uLights,vTU,2.5).r*uHasL;
   vec3 wn=normalize((vec4(vNormal,0.)*viewMatrix).xyz);float slope=length(wn.xz),alt=(vWp.y-.06)/max(uTerr*max(uExag,.01)*10.,1e-4);
   vec2 pq=vWp.xz*2.7+vec2(hn(vWp.xz*4.),hn(vWp.xz*4.+3.1))*.22;vec3 vo=vor(pq);vec2 pid=vo.xy;float pr=h21(pid),pr2=h21(pid+17.3),pe=vo.z,pw=fwidth(pq.x)+fwidth(pq.y);
   float a0=pr2*3.1416,sF=dot(vWp.xz,vec2(cos(a0),sin(a0)))*95.,sC=(vWp.y-.06)/max(uExag,.01)*230.;
   float vine=mix(rows(sF),rows(sC),smoothstep(.13,.2,slope)),lf=hnA(vWp.xz*1300.)*.55+hnA(vWp.xz*380.)*.45;
   vec3 mead=mix(vec3(.26,.46,.14),vec3(.48,.60,.20),hnA(vWp.xz*60.)*.6+hnA(vWp.xz*330.)*.4);
   vec3 soil=mix(vec3(.64,.46,.30),vec3(.80,.64,.44),hnA(vWp.xz*260.));
   vec3 leaf=pr<.32?mix(vec3(.08,.30,.10),vec3(.24,.50,.14),lf):pr<.56?mix(vec3(.22,.46,.10),vec3(.50,.68,.18),lf):pr<.66?mix(vec3(.60,.16,.12),vec3(.88,.52,.14),lf):pr<.75?mix(vec3(.86,.68,.30),vec3(.97,.86,.52),lf):pr<.81?mix(vec3(.42,.32,.68),vec3(.64,.52,.88),lf):mix(vec3(.14,.32,.12),vec3(.28,.44,.16),lf);
   if(pr>=.66&&pr<.75){soil=leaf*.88;vine=mix(vine,rows(sF*.35),.7);}
   if(pr>=.81){vec2 tq=vWp.xz*120.,tf=fract(tq)-.5;float tw=fwidth(tq.x);vine=mix((1.-smoothstep(.24,.32+tw,length(tf))),.28,smoothstep(.2,.6,tw));soil=mead*.95;}
   vec3 c=mix(soil,leaf,vine*(.72+.28*lf));if(pr>.9)c=mead;
   /* green verges between the parcels, with a dusty farm track along some */
   float vg=1.-smoothstep(.05,.05+pw,pe),tk=(1.-smoothstep(.012,.012+pw,pe))*step(.55,h21(pid+3.));c=mix(c,mead*.9,vg*(1.-smoothstep(.15,.45,pw)));c=mix(c,vec3(.90,.80,.62),tk*(1.-smoothstep(.1,.3,pw)));
   float fo=veg*smoothstep(.17,.09,lum0)*step(.5,pr);c=mix(c,mix(vec3(.08,.24,.09),vec3(.24,.42,.14),smoothstep(.3,.7,hnA(vWp.xz*650.)))*(.8+.35*hnA(vWp.xz*140.)),fo);
   float mt=max(smoothstep(.45,.62,alt),smoothstep(.5,.68,slope));vec3 mc=mix(mix(vec3(.36,.44,.24),vec3(.58,.50,.58),hnA(vWp.xz*230.)),vec3(.84,.76,.72),smoothstep(.65,.95,alt));
   mc=mix(mc,vec3(.88,.40,.52),step(.92,hnA(vWp.xz*900.))*.65*(1.-smoothstep(.7,.9,alt)));c=mix(c,mc,mt);
   float um=cut(urb+(hnA(vWp.xz*90.)-.5)*.12,.22)*(1.-mt);vec2 cq=vWp.xz*uMs/7.;vec3 uc=mix(vec3(.86,.78,.64),vec3(.94,.88,.76),hnA(cq*.9))*(1.-.12*(1.-smoothstep(.0,.08+fwidth(cq.x),min(abs(fract(cq.x)-.5),abs(fract(cq.y)-.5))*2.))*(1.-smoothstep(.2,.6,fwidth(cq.x))));c=mix(c,uc,um);
   c=mix(c,vec3(.95,.86,.64),(1.-smoothstep(1.,4.,hm))*(1.-um)*(1.-fo));
   c*=(.95+.08*fibS(vWp,vec3(0.,1.,0.)).b)*vec3(1.02,1.,.95);diffuseColor.rgb=pow(c,vec3(2.2))*.62;rgh=.85;
  }else if(uChoc>.5){/* Cocoa: a chocolatier's landscape. Every slab is moulded like a fine bar (bevelled squares, each with an embossed seal), alternating milk and dark with white chocolate on the heights; crushed pistachio on the parks, praline beaches, flakes of gold leaf; every cut step shows a layered praline */
   float lq=(vWp.y-.06)/(uTerr*max(uExag,.01)),lay=floor(lq+.03),t=clamp(lay/9.,0.,1.);
   vec3 sr=texture2D(uImg,vTU,4.).rgb;float sat=max(max(im0.r,im0.g),im0.b)-min(min(im0.r,im0.g),im0.b),lum0=dot(im0,vec3(.3,.59,.11));
   float veg=smoothstep(-.005,.045,sr.g-max(sr.r,sr.b)*.97),snd=smoothstep(.03,.1,sr.r-sr.b)*smoothstep(.38,.52,lum0)*(1.-veg)*(1.-smoothstep(1.5,3.5,hm)),urb=(1.-veg)*(1.-snd)*(1.-smoothstep(.16,.3,sat))*smoothstep(.16,.3,lum0);
   vec3 DK=vec3(.24,.115,.055),MK=vec3(.47,.27,.14),WH=vec3(.94,.86,.71),CA=vec3(.80,.50,.20),PS=vec3(.56,.66,.30);
   float odd=mod(lay,2.),hi=step(.72,t);vec3 c=mix(odd<.5?MK:DK,WH,hi);c*=.95+.08*h21(vec2(lay,9.1));
   vec2 mq=vWp.xz*4.;float mv=sin(mq.x*1.3+hn(mq*.8)*5.+sin(mq.y*1.1+hn(mq*.4+4.)*3.)*2.);c=mix(c,mix(odd<.5?DK*1.2:MK*.95,MK,hi),smoothstep(-.1,.6,mv)*.2);
   float tg=(hnA(vWp.xz*55.)-.5)*.2+(hnA(vWp.xz*230.)-.5)*.09,shd=0.,v=veg*(t<.3?1.:t<.55?.7:.35)+tg,m=cut(v,.5);shd+=(cut(v,.4)-m)*.4;
   {float cr=hnA(vWp.xz*1100.)*.6+hnA(vWp.xz*420.)*.4;c=mix(c,mix(PS,vec3(.82,.72,.42),step(.62,cr)),m*smoothstep(.46,.6,cr));}
   if(lay<.5){v=snd+tg;m=cut(v,.5);shd+=cut(v,.4)-m;c=mix(c,mix(vec3(.60,.37,.19),vec3(.70,.46,.24),step(.6,hnA(vWp.xz*1500.))),m);
    v=urb+tg;m=cut(v,.45);shd+=(cut(v,.35)-m)*.5;c=mix(c,vec3(.62,.40,.22)*(.9+.2*hnA(vWp.xz*900.)),m*.8);}
   {vec2 gq=vWp.xz*15.,bg=fract(gq),dd=bg-.5;float gw=fwidth(gq.x),k2=1.-smoothstep(.15,.45,gw),ed=.5-max(abs(dd.x),abs(dd.y)),sd=abs(dd.x)>abs(dd.y)?-sign(dd.x):sign(dd.y);
    float mo=mix(1.+.2*sd,1.,smoothstep(.02,.12+gw,ed))*mix(.68,1.,smoothstep(.0,.025+gw,ed))*(1.-.1*(1.-smoothstep(0.,.015+gw,abs(length(dd)-.19))));c*=mix(1.,mo,k2);}
   float fq=fract(vSm/uTerr);c*=(1.-.25*clamp(shd,0.,1.))*(1.-.3*smoothstep(.4,.78,fq)*smoothstep(.4,.78,fq));
   vec2 gi=floor(vWp.xz*70.),gf=fract(vWp.xz*70.)-.5;float gl=step(.986,h21(gi))*(1.-smoothstep(.2,.28,length(gf)+(hn(vWp.xz*700.)-.5)*.3))*(1.-smoothstep(.3,.8,fwidth(vWp.x*70.)));
   float riser=1.-smoothstep(.45,.75,fn.y),rq=fract(lq);vec3 rc=rq<.22?DK:rq<.40?CA:rq<.62?MK:rq<.74?WH:rq<.79?CA:mix(odd<.5?DK:MK,WH,step(.72,(lay+1.)/9.));
   rc*=mix(.78,1.,smoothstep(0.,.35,rq));c=mix(c,rc,riser);gl*=1.-riser;
   vec2 si=floor(vWp.xz*380.);spk=step(.997,h21(si))*pow(.5+.5*sin(uTime*2.3+h21(si+5.)*60.),10.)*(1.-smoothstep(.1,.5,fwidth(vWp.x*380.)))*(1.-riser);
   diffuseColor.rgb=mix(pow(c,vec3(2.2))*.62,vec3(1.,.71,.29),gl);mtl=gl;rgh=mix(.58,.25,gl);
  }else{
   float lq=(vWp.y-.06)/(uTerr*max(uExag,.01)),lay=floor(lq+.03),t=clamp(lay/9.,0.,1.);
   /* construction paper: each destination has its own craft pack (uPT: lowland, park, beach, town, hills, high, rock, summit); the satellite decides where the cut-out parks, beaches and towns go, each pasted on with a cut edge and a little shadow */
   vec3 sr=texture2D(uImg,vTU,4.).rgb;float sat=max(max(im0.r,im0.g),im0.b)-min(min(im0.r,im0.g),im0.b),lum0=dot(im0,vec3(.3,.59,.11));
   float veg=smoothstep(-.005,.045,sr.g-max(sr.r,sr.b)*.97),snd=smoothstep(.03,.1,sr.r-sr.b)*smoothstep(.38,.52,lum0)*(1.-veg)*(1.-smoothstep(1.5,3.5,hm)),urb=(1.-veg)*(1.-snd)*(1.-smoothstep(.16,.3,sat))*smoothstep(.16,.3,lum0);
   vec3 c=t<.12?uPT[0]:t<.3?uPT[4]:t<.55?uPT[5]:t<.8?uPT[6]:uPT[7];
   float tg=(hnA(vWp.xz*55.)-.5)*.2+(hnA(vWp.xz*230.)-.5)*.09,shd=0.,lip=0.,v=veg*(t<.3?1.:t<.55?.7:.35)+tg,m=cut(v,.5);
   shd+=cut(v,.4)-m;lip+=m-cut(v,.56);c=mix(c,uPT[1],m);
   if(lay<.5){v=snd+tg;m=cut(v,.5);shd+=cut(v,.4)-m;lip+=m-cut(v,.56);c=mix(c,uPT[2],m);v=urb+tg;m=cut(v,.45);shd+=cut(v,.35)-m;lip+=m-cut(v,.51);c=mix(c,uPT[3],m);}
   c*=(.93+.1*h21(vec2(lay,3.7)))*(1.-.22*clamp(shd,0.,1.));c=mix(c,min(c*1.15+.05,1.),clamp(lip,0.,1.)*.55);
   /* the sheet above throws a soft shadow onto this one; this sheet's own cut edge catches the light */
   float fq=fract(vSm/uTerr);c*=(1.-.3*smoothstep(.4,.78,fq)*smoothstep(.4,.78,fq))*(1.+.07*(1.-smoothstep(0.,.07,fq)));
   float riser=1.-smoothstep(.45,.75,fn.y);
   float ply=fract(lq*3.);vec3 core=mix(vec3(.96,.94,.89),vec3(.80,.77,.70),smoothstep(.75,.95,ply)+(1.-smoothstep(.0,.12,ply))*.6);
   float rq=fract(lq);vec3 rc=mix(c*.8,core,.2)*mix(.68,1.,smoothstep(.0,.5,rq));rc=mix(rc,core,smoothstep(.9,.99,rq)*.8);
   c=mix(c,rc,riser);
   vec3 fb=fibS(vWp,fn);c*=1.+(fb.r-.5)*.5+(fb.b-.5)*.22;
   c=max(mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.08),0.);c=pow(c,vec3(2.2));diffuseColor.rgb=c*.54;}
  }
}
#elif defined(EDGE)
if(uStyle>.5){float y=vWp.y-.06;
 if(uStyle<1.5)diffuseColor.rgb=vec3(.84,.79,.70)*(.9+.1*hn(vWp.xz*300.+y*300.));
 else if(uWine>.5){float l=y/(uTerr*max(uExag,.01)),a=atan(vWp.z,vWp.x);vec3 c=mix(vec3(.48,.26,.15),vec3(.70,.47,.27),step(.5,fract(l*1.4+sin(a*14.)*.1+hn(vec2(a*30.,l*3.))*.35)));c*=.85+.2*hn(vec2(a*500.,y*700.));diffuseColor.rgb=pow(c,vec3(2.2))*.9;}
 else if(uChoc>.5){float l=y/(uTerr*max(uExag,.01)),f=fract(l*1.5);vec3 c=f<.36?vec3(.19,.09,.045):f<.5?vec3(.78,.48,.18):f<.8?vec3(.43,.24,.12):vec3(.93,.85,.70);diffuseColor.rgb=pow(c,vec3(2.2))*.9;rgh=.35;}
 else{float l=y/(uTerr*max(uExag,.01)),f=fract(l);vec3 c=mix(vec3(.95,.93,.88),vec3(.72,.85,.68),step(.5,fract(l*.5)));c*=1.-.25*smoothstep(.88,1.,f);diffuseColor.rgb=pow(c,vec3(2.2));}
 if(y<0.)diffuseColor.rgb*=.55;}
#else
if(uStyle>.5){vec3 fn=normalize(cross(dFdx(vWp),dFdy(vWp)));vec3 oc=diffuseColor.rgb;float ol=dot(oc,vec3(.3,.59,.11));
#ifdef WIN
 float bh=vId;
#else
 float bh=fract(sin(vB*913.7+floor(vWp.x*uMs/19.)*1.7+floor(vWp.z*uMs/19.)*3.1)*43758.5);
#endif
 float bh2=fract(bh*7.13+.3);
#ifdef WIN
 float hh=vH;
#else
 float hh=20.;
#endif
 vec3 tn=bh<.17?uPB[0]:bh<.33?uPB[1]:bh<.5?uPB[2]:bh<.67?uPB[3]:bh<.83?uPB[4]:uPB[5];float hm=(vWp.y-vB)*uMs;
 if(uStyle<1.5){vec3 pw=vec3(.92,.88,.80),c;
#ifdef WIN
  /* watercolour buildings: paper-white walls, roofs washed in their real colour, sepia ink at eaves and base */
  float roof=step(.5,fn.y);vec3 rc=max(mix(vec3(ol),oc,1.7),0.)*1.35;
  c=mix(mix(pw,vec3(.86,.78,.66),.18+.22*bh),mix(pw,rc,.8),roof);
  float fh=fwidth(hm)*1.5+.12;float e=max((1.-smoothstep(0.,fh,abs(hm-vH)))*(1.-roof),1.-smoothstep(0.,fh,hm));c=mix(c,vec3(.24,.16,.10),e*.75);
#elif defined(TREE)
  c=mix(pw,max(mix(vec3(ol),oc,1.6),0.)*1.3,.85);
#else
  c=mix(pw,oc,.55);
#endif
  c*=.93+.07*hn(vWp.xz*uMs*2.+vWp.y*uMs*2.);diffuseColor.rgb=c;
 }else{vec3 pw=vec3(.98,.95,.89);vec3 c=mix(pw,tn,hh<9.?.64:.8);
  vec3 rf=bh2<.3?uPR[0]:bh2<.55?uPR[1]:bh2<.8?uPR[2]:uPR[3];
  if(fn.y>.3&&fn.y<.97)c=rf;else if(fn.y>=.97)c=mix(rf,tn,.35);
#ifdef TREE
  c=uChoc>.5?(bh<.2?vec3(1.,.55,.75):bh<.4?vec3(.5,.95,.78):bh<.6?vec3(1.,.85,.35):bh<.8?vec3(.76,.6,1.):vec3(1.,.58,.42)):bh<.1?vec3(1.,.45,.68):bh<.16?vec3(1.,.78,.2):mix(vec3(.10,.62,.28),vec3(.55,.90,.22),clamp(ol*5.,0.,1.));
  if(uWine>.5){/* grape clusters: round berries, black or pale green, a vine leaf on top */
   vec3 q=vWp*uMs*.8,f=fract(q)-.5;float d=length(f),aa=1.-smoothstep(.3,.8,length(fwidth(q)));
   c=(bh<.68?vec3(.30,.07,.25):vec3(.62,.72,.24))*mix(1.,.5+.8*(1.-smoothstep(.15,.5,d)),aa);c+=vec3(.25,.2,.25)*(1.-smoothstep(.0,.13,length(f-vec3(-.12,.15,-.12))))*aa;
   if(fn.y>.82)c=mix(vec3(.24,.42,.12),vec3(.44,.58,.2),bh2);rgh=.45;}
  if(uChoc>.5){/* truffles: cocoa-dusted dark, milk with crushed hazelnut, white with coconut, ruby, and the odd one in gold foil */
   float nz=hnA(vWp.xz*uMs*3.+vWp.y*uMs*2.);c=bh<.3?vec3(.22,.11,.06)*(.8+.5*nz):bh<.55?mix(vec3(.45,.26,.13),vec3(.72,.52,.30),step(.72,nz)):bh<.75?vec3(.94,.88,.76)*(.92+.12*nz):bh<.9?vec3(.56,.16,.22):vec3(1.,.78,.38);
   rgh=bh<.3?.85:.4;if(bh>=.9){mtl=1.;rgh=.3;ovr=vec4(1.,.71,.29,1.);}}
#elif !defined(WIN)
  c=mix(pw,pow(oc,vec3(1./2.2)),.45);
  if(uChoc>.5)c=mix(vec3(.43,.24,.12),c,.35);if(uWine>.5)c=mix(vec3(.96,.92,.84),pow(oc,vec3(1./2.2)),.55);
#endif
#ifdef WIN
  {float fh=fwidth(hm)*1.4+.08,L=max(vW2.y,0.),tt=vW2.x,ul=tt*L,wl=step(-.5,vW2.x)*step(.5,vW2.y)*(1.-step(.3,fn.y)),hB=vW2.x<-.5?vW2.y*(uStyle>1.5?uHB:1.):hh;
   if(uWine>.5){vec3 w;
    if(hB>=45.){/* bottle towers: dark glass with a cream label and a deep red band; a long highlight runs down the glass */
     vec3 gl=bh<.55?vec3(.05,.17,.09):bh<.8?vec3(.17,.04,.06):vec3(.26,.13,.04);float r=hm/max(vH,1.),aw=fwidth(r)+.002;
     float lb=(smoothstep(.34-aw,.34+aw,r)-smoothstep(.62-aw,.62+aw,r))*wl,lr=(r-.34)/.28,lw=fwidth(lr)+.02;
     vec3 lab=mix(vec3(.95,.90,.80),vec3(.90,.83,.68),bh2);lab=mix(lab,bh2<.5?vec3(.50,.06,.12):vec3(.12,.11,.13),step(.58,lr)*step(lr,.8));
     lab=mix(lab,vec3(.80,.60,.28),max(1.-smoothstep(0.,lw,abs(lr-.1)),1.-smoothstep(0.,lw,abs(lr-.9))));
     float stk=(1.-smoothstep(.0,.05+fwidth(tt),abs(tt-.22)))*wl;
     w=mix(gl+vec3(.45,.5,.45)*stk*.6,lab,lb);if(fn.y>=.3)w=gl*.8;rgh=lb>.5?.75:.12;
    }else if(hB>=16.){/* stacked oak casks: staves, iron hoops, the bulge of each barrel */
     float sg=clamp(vH/floor(vH/9.+.5),7.,12.),fq=fract(hm/sg),nb=floor(hm/sg),st=ul/1.3,sw=fwidth(st),hw=.03+fwidth(fq);
     vec3 ok=mix(vec3(.50,.29,.15),vec3(.72,.47,.26),h21(vec2(floor(st),nb)));ok*=1.-.35*(1.-smoothstep(0.,.12+sw,min(fract(st),1.-fract(st))*2.))*(1.-smoothstep(.3,.8,sw));
     ok*=.7+.36*sin(3.1416*fq);
     float hp=max(max(1.-smoothstep(0.,hw,abs(fq-.1)),1.-smoothstep(0.,hw,abs(fq-.26))),max(1.-smoothstep(0.,hw,abs(fq-.74)),1.-smoothstep(0.,hw,abs(fq-.9))));
     w=mix(ok,vec3(.17,.16,.16),hp*wl);
     if(fn.y>=.3){vec2 pl=vWp.xz*uMs/1.2;w=mix(vec3(.64,.42,.23),vec3(.78,.56,.32),h21(vec2(floor(pl.x),bh)))*(1.-.3*(1.-smoothstep(0.,.12,abs(fract(pl.x)-.5)*2.)));}
     rgh=.7;
    }else{/* Cape Dutch homesteads: whitewashed walls, a thatch roof line broken by a curved white gable, dark green shutters */
     float eav=vH*.6,gw=min(L*.2,4.5),x=abs(ul-L*.5)/max(gw,.1),gy=eav+(vH-eav)*(x<1.?clamp(1.-smoothstep(.15,1.,x)+.22*sin(x*3.1416)*(1.-x),0.,1.):0.);
     if(L<6.)gy=eav;
     vec3 wh=vec3(.97,.94,.87)*(.95+.05*bh);float th=smoothstep(gy-fh,gy+fh,hm)*wl;
     vec3 tc=mix(vec3(.58,.43,.23),vec3(.80,.64,.36),hnA(vec2(ul*3.,hm*.6)))*(1.-.3*(1.-smoothstep(0.,fh*4.,hm-gy)));
     float gm=(1.-smoothstep(0.,fh,abs(hm-gy)))*step(eav+.1,gy)*wl;
     vec2 wq=vec2(ul/3.,hm/2.8),wf=fract(wq);float rw=step(.3,wf.y)*step(wf.y,.82)*step(1.,hm)*step(hm,eav-.4)*wl,win=step(.32,wf.x)*step(wf.x,.68)*rw,shu=(step(.18,wf.x)*step(wf.x,.3)+step(.7,wf.x)*step(wf.x,.82))*rw,aaw=1.-smoothstep(.3,.7,length(fwidth(wq)));
     w=mix(wh,vec3(.12,.15,.17),win*aaw);w=mix(w,vec3(.16,.34,.24),shu*aaw);w=mix(w,tc,th);w=mix(w,vec3(.70,.66,.60),gm*.6);
     w=mix(w,vec3(.55,.54,.52),(1.-smoothstep(0.,fh,hm-.5))*wl);
     if(fn.y>=.3)w=bh2<.7?mix(vec3(.60,.45,.24),vec3(.80,.64,.36),hnA(vWp.xz*uMs*1.5)):mix(vec3(.62,.26,.15),vec3(.78,.38,.22),step(.5,fract(dot(vWp.xz,vec2(.7,.7))*uMs/.9)));
     olit=win*aaw*step(.45,h21(floor(wq)+bh*91.))*smoothstep(.55,1.,uNight)*.9;rgh=.9;
    }
    c=w;ovr=vec4(pow(c,vec3(2.2))*.62,1.);
   }else if(uChoc>.5){vec3 DK=vec3(.19,.09,.045),MK=vec3(.43,.24,.12),WH=vec3(.93,.85,.70),RU=vec3(.55,.16,.22),CA=vec3(.76,.46,.18);
    vec3 bc=bh<.34?DK:bh<.62?MK:bh<.8?WH:bh<.9?RU:CA,dc=(bh<.34||bh>=.8)?WH:DK,w=bc;float gold=0.;
    if(wl>.5&&hB>28.&&bh2<.3){/* rolled wafer towers: a slow spiral of two tones of the same chocolate split by a hairline of gold */
     float sp=(ul+hm*.7)/10.,fs=fract(sp),sw=fwidth(sp)+.004;w=fs<.5?bc:bc*.72+dc*.08;gold=max(1.-smoothstep(0.,.025+sw,abs(fs-.5)),1.-smoothstep(0.,.025+sw,min(fs,1.-fs)))*(1.-smoothstep(.2,.5,sw));
    }else if(wl>.5){/* moulded bar: bevelled squares; tall ones wear a band of gold foil near the top */
     float sq=clamp(hB*.07,3.2,8.);vec2 g=vec2(ul/sq,hm/(sq*.9)),f=fract(g);float e=min(min(f.x,1.-f.x),min(f.y,1.-f.y)),k2=1.-smoothstep(.25,.6,length(fwidth(g)));
     w*=mix(1.,mix(.66,1.05,smoothstep(.0,.14,e))+.12*(1.-smoothstep(.04,.13,1.-f.y))*step(.08,e),k2);
     if(hB>28.){float gb=vH-hm;gold=step(vH*.06,gb)*step(gb,vH*.06+2.2+hB*.02);}
    }else if(fn.y<.97){/* wafer roofs */vec2 wq=vWp.xz*uMs/1.8,wf=abs(fract(wq)-.5);w=vec3(.86,.64,.34)*(1.-.32*(1.-smoothstep(.0,.12,min(wf.x,wf.y)))*(1.-smoothstep(.3,.8,length(fwidth(wq)))));
    }else{/* flat tops: a drizzle of the contrasting chocolate and a few gold and ruby sprinkles */
     vec2 dq=vWp.xz*uMs/6.;float dz=abs(fract(dq.x+.35*sin(dq.y*2.2+bh*30.))-.5),dw=fwidth(dq.x)+.01;w=mix(w,dc,(1.-smoothstep(.04,.04+dw,dz))*(1.-smoothstep(.3,.8,dw*4.)));
     vec2 si=floor(vWp.xz*uMs/1.1);float sr=h21(si);w=mix(w,fract(sr*31.)<.5?vec3(1.,.8,.4):RU*1.3,step(.93,sr)*(1.-smoothstep(.3,.8,fwidth(vWp.x*uMs/1.1))));}
    /* ganache running off the top edge */
    float dr=(.5+1.6*h21(vec2(floor(ul*.8),bh)))*clamp(hB*.05,1.,4.),ic=(1.-smoothstep(dr,dr+fh,vH-hm))*wl;w=mix(w,dc,ic);gold*=1.-ic;
    c=w;rgh=.3+.4*step(.3,fn.y)*step(fn.y,.97);gold*=wl;mtl=gold;ovr=vec4(mix(pow(c,vec3(2.2))*.6,vec3(1.,.71,.29),gold),1.);
   }else{/* folded card: a crisp light crease at every fold, a soft shadow under the eave fold, a glue tab at the foot */
    float ed=min(tt,1.-tt)*L,ew=fwidth(ed)*1.2+.06;
    c=mix(c,c*.78,(1.-smoothstep(0.,fh*4.,vH-hm))*.45*wl);
    c=mix(c,min(c*1.3+.07,1.),(1.-smoothstep(0.,fh,abs(hm-vH)))*(1.-step(.5,fn.y)));
    c=mix(c,min(c*1.28+.06,1.),(1.-smoothstep(0.,ew,ed))*.75*wl);
    c*=1.+.07*(tt-.5)*wl;
    c=mix(c,vec3(1.),(1.-smoothstep(0.,fh,hm))*.6);}}
#endif
#ifdef CROWN
  {float r=vCr,cap=smoothstep(.735,.745,r);vec3 gl=bh<.55?vec3(.05,.17,.09):bh<.8?vec3(.17,.04,.06):vec3(.26,.13,.04),fo=bh2<.5?vec3(.50,.05,.12):vec3(.86,.66,.30);c=mix(gl,fo,cap);
   c=mix(c,vec3(.80,.62,.28),(1.-smoothstep(.0,.006,abs(r-.76)))*.8);rgh=mix(.1,.35,cap);mtl=cap*.5;olit=0.;ovr=vec4(pow(c,vec3(2.2))*.62,1.);}
#endif
  c=pow(c,vec3(2.2))*.6;{vec3 fb=fibS(vWp,fn);c*=1.+((fb.r-.5)*.18+(fb.b-.5)*.1)*(1.-uChoc)*(1.-uWine*.6);}diffuseColor.rgb=c;}}
#endif

#ifdef WIN
if(uStyle<.5){vec3 fn0=normalize(cross(dFdx(vWp),dFdy(vWp)));float b=vId,tw=smoothstep(28.,60.,vH);
 vec3 wall=b<.28?vec3(.94,.92,.88):b<.52?vec3(.89,.90,.92):b<.72?vec3(.95,.90,.82):b<.88?vec3(.86,.90,.95):vec3(.96,.94,.91);
 wall=mix(wall,vec3(.70,.79,.88),tw*.42);
 vec3 rc=pow(max(diffuseColor.rgb,0.),vec3(1./2.2));vec3 roof=mix(vec3(.97,.96,.94),rc,.28);
 if(uRR>.5){/* photo-real roofs: terracotta where the photo is red, grey corrugated iron or slate otherwise, with whitewashed Cape walls */
  float red=smoothstep(.03,.12,rc.r-max(rc.g,rc.b)),L=dot(rc,vec3(.3,.59,.11));
  vec3 tc=mix(vec3(.62,.30,.20),vec3(.74,.44,.30),b),gr=mix(vec3(.38,.40,.43),vec3(.80,.80,.78),smoothstep(.3,.72,L))*(.94+.1*b);
  roof=mix(mix(gr,tc,red),rc,.3);
  wall=b<.45?vec3(.95,.94,.90):b<.7?vec3(.93,.89,.80):b<.85?vec3(.90,.88,.84):vec3(.86,.83,.76);wall=mix(wall,vec3(.66,.74,.80),tw*.5);}
 if(vM>.5){/* real colours carried by the data */vec3 dc=pow(max(diffuseColor.rgb,0.),vec3(1./2.2));wall=dc;roof=dc;
  if(fn0.y<.5){vec3 an0=abs(fn0);float u0=(an0.x>an0.z?vWp.z:vWp.x)*uMs,h0=(vWp.y-vB)*uMs;
   if(vM>1.5&&vM<2.5){/* curtain-wall glass: mullions, floor slabs, a sky reflection that brightens toward the top */gls=1.;rgh=.1+.08*b;mtl=.62;
    float mu=1.-smoothstep(.0,.06+fwidth(u0/1.5),abs(fract(u0/1.5)-.5)-.44),sl=1.-smoothstep(.0,.05+fwidth(h0/3.8),abs(fract(h0/3.8)-.5)-.45);
    wall=mix(wall,wall*1.35+.05,smoothstep(0.,1.,h0/max(vH,1.))*.25);wall=mix(wall,vec3(.72,.74,.75),max(mu*.55,sl*.7));}
   else if(vM>2.5&&vM<3.5){rgh=.3;mtl=.75;}
   else if(vM>3.5){rgh=.42;wall*=1.04;}
   else{rgh=.82;/* plaster/stone: a darker plinth and fine floor lines */wall*=mix(.9,1.,smoothstep(0.,4.,h0));}}
  else{rgh=vM>1.5&&vM<2.5?.55:.85;}}
 vec3 c=fn0.y>.5?roof:wall;if(uFan>.5){c=fn0.y>.5?uFanRoof*(.8+.35*b):mix(vec3(.97,.94,.88),vec3(.9,.87,.97),b)*(.92+.08*hn(vWp.xz*uMs*.3+vWp.y*uMs*.6));}float hm0=(vWp.y-vB)*uMs;c*=mix(.80,1.,smoothstep(0.,8.,hm0));
 float fh=fwidth(hm0)*1.2+.05;c*=1.-(1.-smoothstep(0.,fh,abs(hm0-vH)))*(1.-step(.5,fn0.y))*.18;
 diffuseColor.rgb=pow(c,vec3(2.2));}
{vec3 fn=normalize(cross(dFdx(vWp),dFdy(vWp)));if(abs(fn.y)<.5){vec3 an=abs(fn);float u=(an.x>an.z?vWp.z:vWp.x)*uMs;float hm=(vWp.y-vB)*uMs;
float tall=step(9.,vH);vec2 g=vec2(u/mix(4.2,3.2,tall),hm/mix(2.9,3.4,tall));vec2 f=fract(g),id=floor(g);float pane=step(.24,f.x)*step(f.x,.78)*step(.3,f.y)*step(f.y,.85)*step(1.,hm)*step(hm,vH-.8);
float hs=fract(sin(dot(id+floor(vWp.xz*uMs/40.)*13.,vec2(12.9898,78.233)))*43758.5453);
float aa=1.-smoothstep(.35,.9,length(fwidth(g)));pane*=aa;diffuseColor.rgb*=mix(1.,mix(.72,.5,tall)+.12*hs,pane*(1.-gls*.85)*(1.-uNight*.4)*(uStyle>1.5?.5:mix(.22,.5,tall)));
float fl=smoothstep(.0,.06,abs(fract(hm/3.4)-.5)-.44)*tall;diffuseColor.rgb*=1.-fl*.12;
diffuseColor.rgb*=mix(uStyle<.5?.9:.58,1.,smoothstep(0.,6.,hm));winLit=pane*step(.55,hs)*smoothstep(.55,1.,uNight)*(.55+.45*hs);if(uFan>.5)winLit=max(winLit,pane*step(.42,hs)*(.5+.5*hs)*(.75+.25*sin(uTime*1.7+hs*40.)));}}
#endif
`).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
if(uStyle>.5)roughnessFactor=rgh>=0.?rgh:.9;if(ovr.a>.5){diffuseColor.rgb=ovr.rgb;winLit=olit;}`).replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
if(uStyle>.5)metalnessFactor=mtl;
#ifdef WIN
if(uStyle<.5&&uFan<.5&&rgh>=0.){roughnessFactor=rgh;metalnessFactor=mtl;}
#endif`).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
#ifdef TERR
if(uStyle>1.5&&uWine<.5){vec3 fl=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));vec3 vu=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);normal=dot(fl,vu)>.5?vu:fl;}
if(uStyle>1.5&&uWine<.5&&uChoc<.5){/* the tooth of the paper: a fine bump that shows when the sun is low or the camera close */
 float th=fibS(vWp,vec3(0.,1.,0.)).g*.0012;vec2 dH=vec2(dFdx(th),dFdy(th));vec3 sX=dFdx(-vViewPosition),sY=dFdy(-vViewPosition),r1=cross(sY,normal),r2=cross(normal,sX);float fD=dot(sX,r1);normal=normalize(abs(fD)*normal-sign(fD)*(dH.x*r1+dH.y*r2));}
#endif
#ifndef DEPTH
/* paper: flat card, no bump */
#endif
`).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
{float hb=smoothstep(.06,0.,uReveal-vWp.y);float sc=smoothstep(.92,1.,sin(vWp.y*160.-uTime*3.));totalEmissiveRadiance+=uHoloCol*(hb*3.+sc*.025*step(.5,uStyle))+vec3(1.,.74,.45)*winLit*1.6;}
totalEmissiveRadiance+=vec3(1.,.93,.8)*spk*1.6;
#ifdef TERR
if(uFan>.5&&vWp.y>.004){float q=vWp.y*uMs/40.,w=fwidth(q),ln=1.-smoothstep(0.,w*1.6+.002,abs(fract(q)-.5)-.5+w*1.6);float pulse=.5+.5*sin(vWp.x*6.+vWp.z*4.-uTime*1.2);
 totalEmissiveRadiance+=mix(vec3(.25,.9,1.),vec3(1.,.55,.95),pulse)*ln*(.05+.12*pulse*pulse)*(1.-smoothstep(.5,2.5,w*40.));}
#endif`);
 };
 return mat}
const DEPTH=patch(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}),{DEPTH:'',SNAP:''});
const DEPTHB=patch(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}),{DEPTH:'',SNAP:'',WIN:''});
const DEPTHX=patch(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}),{DEPTH:'',EXAG:'',TERR:''});
const MAT={
 build:patch(new T.MeshStandardMaterial({vertexColors:true,roughness:.78,metalness:0,flatShading:true,side:T.DoubleSide}),{WIN:'',SNAP:''}),
 matte:patch(new T.MeshStandardMaterial({vertexColors:true,roughness:.75,metalness:0}),{SNAP:''}),
 glass:patch(new T.MeshStandardMaterial({vertexColors:true,roughness:.06,metalness:.85,envMapIntensity:1.5}),{SNAP:''}),
 metal:patch(new T.MeshStandardMaterial({vertexColors:true,roughness:.25,metalness:1,envMapIntensity:1.3}),{SNAP:''}),
 glow:patch(new T.MeshStandardMaterial({vertexColors:true,roughness:.5,emissive:0xfff1c0,emissiveIntensity:0}),{SNAP:''}),
 tree:patch(new T.MeshStandardMaterial({roughness:.95,metalness:0,flatShading:true}),{TREE:'',SNAP:''}),
 crown:patch(new T.MeshStandardMaterial({roughness:.2,metalness:0,side:T.DoubleSide}),{WIN:'',SNAP:'',CROWN:''}),
};

/* geometry helper: adds pop attributes and vertex colour */
function prep(g,col,base,delay){g=g.index?g.toNonIndexed():g;const n=g.attributes.position.count,c=C(col);
 const cs=new Float32Array(n*3);for(let i=0;i<n;i++){cs[i*3]=c.r;cs[i*3+1]=c.g;cs[i*3+2]=c.b}
 g.setAttribute('color',new T.BufferAttribute(cs,3));g.setAttribute('aBase',new T.BufferAttribute(new Float32Array(n).fill(base),1));g.setAttribute('aDelay',new T.BufferAttribute(new Float32Array(n).fill(delay),1));return g}
function mesh(g,mat){const m=new T.Mesh(g,mat);m.castShadow=m.receiveShadow=true;m.customDepthMaterial=DEPTH;m.frustumCulled=false;return m}
/* collects parts of a hand-built model, then merges per material */
class Kit{constructor(base,delay){this.base=base;this.delay=delay;this.p={}}
 add(kind,g,col,mat4){g=g.clone();if(mat4)g.applyMatrix4(mat4);(this.p[kind]=this.p[kind]||[]).push(prep(g,col,this.base,this.delay));return this}
 build(){const grp=new T.Group();for(const k in this.p){const gs=this.p[k].map(g=>{for(const a of Object.keys(g.attributes))if(!['position','normal','color','aBase','aDelay','uv'].includes(a))g.deleteAttribute(a);if(!g.attributes.uv)g.setAttribute('uv',new T.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));return g});
  const m=T.BufferGeometryUtils?T.BufferGeometryUtils.mergeBufferGeometries(gs):null;if(m){gs.forEach(g=>g.dispose());grp.add(mesh(m,MAT[k]))}else gs.forEach(g=>grp.add(mesh(g,MAT[k])))}return grp}}
const Mx=(x,y,z,ry=0,sx=1,sy=1,sz=1,rx=0,rz=0)=>new T.Matrix4().compose(new V3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ')),new V3(sx,sy,sz));
function inset(pts,d){const n=pts.length,o=[];for(let i=0;i<n;i++){const p0=pts[(i+n-1)%n],p1=pts[i],p2=pts[(i+1)%n];
 const e1=p1.clone().sub(p0).normalize(),e2=p2.clone().sub(p1).normalize(),n1=new T.Vector2(-e1.y,e1.x),n2=new T.Vector2(-e2.y,e2.x),bis=n1.clone().add(n2);const l=bis.length();if(l<.2)return null;
 const c=bis.dot(n1)/l;if(c<.25)return null;o.push(p1.clone().add(bis.multiplyScalar(d/(l*c))))}return o}
const TREE=(()=>{const c=new T.IcosahedronGeometry(1,1).scale(1,.55,1).translate(0,.62,0),t=new T.CylinderGeometry(.09,.12,.45,5).translate(0,.22,0);const g=T.BufferGeometryUtils.mergeBufferGeometries([c.toNonIndexed(),t.toNonIndexed()].map(x=>{x.deleteAttribute('uv');return x}));g.deleteAttribute('normal');return g})();
const BOX=new T.BoxGeometry(1,1,1).translate(0,.5,0),CYL=new T.CylinderGeometry(.5,.5,1,20).translate(0,.5,0),SPH=new T.SphereGeometry(.5,16,10,0,PI*2,0,PI/2);

/* ---------- renderer, room, table ---------- */
const qs=new URLSearchParams(location.search);
if(qs.get('safe')==='0'){try{sessionStorage.removeItem('holo-atlas-safe');sessionStorage.removeItem('holo-atlas-closs')}catch(_){}}
let safeMode=qs.get('safe')==='1',safeReason=safeMode?'query':'';
try{if(!safeMode&&sessionStorage.getItem('holo-atlas-safe')==='1'){safeMode=true;safeReason=sessionStorage.getItem('holo-atlas-safe-why')||'session'}}catch(_){}
const Q={nopmrem:qs.get('nopmrem')==='1',noshadow:qs.get('noshadow')==='1',noglass:qs.get('noglass')==='1',pr:parseFloat(qs.get('pr'))||0};
if(Q.noglass)document.body.classList.add('noglass');
const isMob=matchMedia('(pointer: coarse)').matches||Math.min(screen.width,screen.height)<600;
const cv=$('#c');let renderer;try{renderer=new T.WebGLRenderer({canvas:cv,antialias:!safeMode,powerPreference:safeMode?'default':'high-performance'})}catch(err){$('#boot').innerHTML='This device could not start 3D graphics. On iPhone, turn off Lockdown Mode for this site or close other tabs, then reload.<br><button class="pbtn" onclick="location.reload()">Reload</button>';return}
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();try{const n=(+sessionStorage.getItem('holo-atlas-closs')||0)+1;sessionStorage.setItem('holo-atlas-closs',String(n));if(n>=2){sessionStorage.setItem('holo-atlas-safe','1');sessionStorage.setItem('holo-atlas-safe-why','context-lost')}}catch(_){}const l=$('#load');l.textContent='Graphics memory was reset. Reloading…';l.classList.add('on');setTimeout(()=>location.reload(),1200)});
const maxPR=Q.pr>0?clamp(Q.pr,.5,2.5):safeMode?1:(isMob?1.5:2.0);
let PR=Math.min(devicePixelRatio||1,maxPR);renderer.setPixelRatio(PR);PU.uPR.value=PR;
let shadowSize=(safeMode||Q.noshadow)?0:(isMob?1024:2048);
renderer.shadowMap.enabled=shadowSize>0;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
let shFrame=0;function dirtyShadow(){if(renderer.shadowMap.enabled)renderer.shadowMap.needsUpdate=true}
const scene=new T.Scene();scene.background=C(0x04060a);
const cam=new T.PerspectiveCamera(38,1,.01,100);
const sun=new T.DirectionalLight(0xffffff,2.6);sun.castShadow=shadowSize>0;if(shadowSize>0)sun.shadow.mapSize.set(shadowSize,shadowSize);Object.assign(sun.shadow.camera,{left:-3.3,right:3.3,top:3.3,bottom:-3.3,near:.5,far:22});sun.shadow.bias=-.0007;sun.shadow.normalBias=.008;scene.add(sun,sun.target);
const hemi=new T.HemisphereLight(0xbfd8ef,0x6b6250,.8);scene.add(hemi);
const table=new T.Mesh(new T.CylinderGeometry(3.15,2.95,.38,128).translate(0,-.19,0),new T.MeshStandardMaterial({color:0x0c1118,metalness:.55,roughness:.62}));scene.add(table);
const rimM=new T.MeshBasicMaterial({color:0x5ff7e4});scene.add(new T.Mesh(new T.TorusGeometry(3.14,.012,8,200).rotateX(PI/2),rimM));
const SL={value:0};const E={uColor:U.uHoloCol,uOn:{value:.2},uPulse:{value:9},uTime:U.uTime,uReveal:U.uReveal};
const vW=`varying vec3 vW;varying vec2 vU;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const add=o=>{o.frustumCulled=false;scene.add(o);return o};
const addMat=(fs,ex={})=>new T.ShaderMaterial({uniforms:{...E,...ex},vertexShader:vW,fragmentShader:fs,transparent:true,depthWrite:false,blending:T.AdditiveBlending,extensions:{derivatives:true},side:T.DoubleSide});
const Lf=`float L(float x){float f=fwidth(x);x=abs(fract(x+.5)-.5);return 1.-smoothstep(0.,f*1.3,x);}`;
add(new T.Mesh(new T.RingGeometry(2.99,3.12,128).rotateX(-PI/2).translate(0,.004,0),addMat(`uniform vec3 uColor;uniform float uTime,uOn;varying vec3 vW;${Lf}
void main(){vec2 p=vW.xz;float r=length(p),a=atan(p.y,p.x)/6.2832+.5;float tk=L(a*120.)*step(3.01,r)*step(r,3.09);float dash=step(.55,fract((a+uTime*.008)*48.))*(1.-smoothstep(.0,.012,abs(r-3.0)));
gl_FragColor=vec4(uColor,(tk*.6+dash*.5)*(.25+.75*uOn));}`)));
add(new T.Mesh(new T.CircleGeometry(3.1,128).rotateX(-PI/2).translate(0,.003,0),addMat(`uniform vec3 uColor;uniform float uTime,uOn,uPulse;varying vec3 vW;${Lf}
void main(){vec2 p=vW.xz;float r=length(p),a=atan(p.y,p.x)/6.2832+.5;float rings=L(r*2.)*step(r,3.)*.3;float grid=(L(p.x*4.)+L(p.y*4.))*.08*step(r,2.9);
float sw=pow(fract(a-uTime*.07),12.)*step(r,3.)*.25;float pl=exp(-abs(r-uPulse)*10.)*step(uPulse,3.4);
gl_FragColor=vec4(uColor,((rings+grid+sw)*uOn+pl*.9+exp(-r*3.)*.1*uOn)*smoothstep(3.1,3.04,r));}`)));
add(new T.Mesh(new T.CylinderGeometry(3.1,3.1,3.6,128,1,true).translate(0,1.8,0),addMat(`uniform vec3 uColor;uniform float uTime,uOn,uReveal;varying vec3 vW;varying vec2 vU;
void main(){float s=.5+.5*sin(vU.x*251.+uTime*.6)*sin(vU.x*82.-uTime*.4);float a=pow(1.-vU.y,3.)*(.012+.025*s)*uOn*smoothstep(uReveal+.4,uReveal-.1,vW.y);gl_FragColor=vec4(uColor,a);}`)));
add(new T.Mesh(new T.PlaneGeometry(40,40).rotateX(-PI/2).translate(0,-.38,0),addMat(`uniform vec3 uColor;uniform float uOn;varying vec3 vW;void main(){float r=length(vW.xz);gl_FragColor=vec4(uColor,exp(-max(r-2.9,0.)*.9)*.1*(.25+.75*uOn));}`)));
{const pg=new T.BufferGeometry(),pp=[],ps=[];for(let i=0;i<1100;i++){const r=Math.sqrt(Math.random())*3,a=Math.random()*6.28;pp.push(Math.cos(a)*r,Math.random()*3.6,Math.sin(a)*r);ps.push(Math.random())}
pg.setAttribute('position',new T.Float32BufferAttribute(pp,3));pg.setAttribute('aS',new T.Float32BufferAttribute(ps,1));
add(new T.Points(pg,new T.ShaderMaterial({uniforms:{...E,...PU,uStyle:U.uStyle,uLive:SL},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:`attribute float aS;uniform float uTime,uPR,uOn,uStyle,uLive;varying float vA;void main(){vec3 p=position;
 if(uStyle<.5){p.y=mod(p.y+uTime*(.08+aS*.2),3.6);p.x+=sin(uTime*.5+aS*20.)*.05;vA=(1.-p.y/3.6)*smoothstep(0.,.3,p.y)*uOn*(.3+.7*aS)*.4*step(fract(aS*13.),.24);}

 else vA=0.;
 vec4 mv=modelViewMatrix*vec4(p,1.);gl_PointSize=(uStyle>.5?(.8+fract(aS*5.)*1.6):(1.2+aS*2.4))*uPR*(7./-mv.z);gl_Position=projectionMatrix*mv;}`,
 fragmentShader:`uniform vec3 uColor;uniform float uStyle;varying float vA;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(uStyle>.5?vec3(1.,.78,.48):uColor,smoothstep(.5,0.,d)*vA);}`})))}

/* ---------- Sand and Paper looks: room colours, paper clouds (they cast real shadows) and paper birds ---------- */
const STY=[{bg:0x04060a,tb:0x0c1118,tm:.55,on:1},{bg:0x1c1f2b,tb:0xe6dcc6,tm:.0,on:.18},{bg:0x0a1322,tb:0x23473c,tm:.0,on:.5},{bg:0x0b0a1c,tb:0x2a2140,tm:.35,on:.6},{bg:0x3a1d10,tb:0x4a2414,tm:.3,on:.4},{bg:0x2a1420,tb:0x5a1e2a,tm:.3,on:.4}];
const paperMat=new T.MeshStandardMaterial({color:0xd6d2ca,roughness:.92,side:T.DoubleSide});
const deco=new T.Group();scene.add(deco);const clouds=[],birds=[];
{const R1=s=>{s=Math.sin(s*91.17)*43758.5;return s-Math.floor(s)};
 for(let c=0;c<5;c++){const parts=[];for(let i=0;i<6;i++){const r=.09+R1(c*7+i)*.12,g=new T.CylinderGeometry(r,r,.018,28);g.translate((i-2.5)*.085+R1(i+c)*.04,i%2?.0:.022,(R1(c*3+i)-.5)*.12);parts.push(g)}
  for(let i=0;i<3;i++){const r=.07+R1(c+i*5)*.07,g=new T.CylinderGeometry(r,r,.018,24);g.translate((i-1)*.1,.042,(R1(c+i)-.5)*.06);parts.push(g)}
  const m=new T.Mesh(T.BufferGeometryUtils.mergeBufferGeometries(parts),paperMat);m.castShadow=true;m.userData={a:R1(c+.5)*6.28,sp:.035+R1(c+1.7)*.03,y:1.05+R1(c+2.2)*.5,o:R1(c+3.1)*6.4,lat:(R1(c+4.4)-.5)*3.2};deco.add(m);clouds.push(m)}
 const wing=new T.BufferGeometry();wing.setAttribute('position',new T.Float32BufferAttribute([0,0,-.012,0,0,.012,.05,.006,0],3));wing.computeVertexNormals();
 const body=new T.BufferGeometry();body.setAttribute('position',new T.Float32BufferAttribute([0,0,-.014,0,0,.016,0,-.01,0],3));body.computeVertexNormals();
 for(let b=0;b<9;b++){const gb=new T.Group(),l=new T.Mesh(wing,paperMat),r=new T.Mesh(wing,paperMat);r.scale.x=-1;gb.add(l,r,new T.Mesh(body,paperMat));gb.children.forEach(x=>x.castShadow=true);
  gb.userData={l,r,R:.9+R1(b+9)*1.5,y:.55+R1(b+3)*.6,sp:(.18+R1(b+5)*.12)*(b%3?1:-1),ph:R1(b+7)*6.28,f:7+R1(b)*4};gb.scale.setScalar(1.2+R1(b+1)*.6);deco.add(gb);birds.push(gb)}}
const balloons=new T.Group();scene.add(balloons);
{const BC=[[0xff6b6b,0xffd166],[0x4cc9f0,0xffffff],[0xb388ff,0xffc6e0],[0x06d6a0,0xffe066],[0xff9f1c,0xe63946]];
 BC.forEach((cc,i)=>{const g=new T.SphereGeometry(.07,16,12);g.scale(1,1.18,1);const p=g.attributes.position,cs=[];for(let v=0;v<p.count;v++){const a=Math.atan2(p.getZ(v),p.getX(v));const c=C(Math.floor((a+PI)/(PI*2)*12)%2?cc[0]:cc[1]);cs.push(c.r,c.g,c.b)}
  g.setAttribute('color',new T.Float32BufferAttribute(cs,3));const env=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.8,color:0xcfcac2}));
  const cone=new T.Mesh(new T.CylinderGeometry(.03,.012,.04,12,1,true).translate(0,-.095,0),new T.MeshStandardMaterial({color:cc[0],roughness:.8,side:T.DoubleSide}));
  const bk=new T.Mesh(new T.BoxGeometry(.022,.018,.022).translate(0,-.13,0),new T.MeshStandardMaterial({color:0x8a5a33,roughness:.9}));
  const b=new T.Group();b.add(env,cone,bk);b.traverse(o=>o.castShadow=true);const R1=x=>{x=Math.sin(x*77.7)*43758.5;return x-Math.floor(x)};
  b.userData={a:R1(i+1)*6.28,r:.6+R1(i+2)*1.9,y:.75+R1(i+3)*.7,sp:.02+R1(i+4)*.025,ph:R1(i+5)*6.28};b.scale.setScalar(1+R1(i+6)*.5);balloons.add(b)})}
const skyTex=(top,mid,bot)=>{const c=document.createElement('canvas');c.width=2;c.height=256;const x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,256);g.addColorStop(0,top);g.addColorStop(.6,mid);g.addColorStop(1,bot);x.fillStyle=g;x.fillRect(0,0,2,256);const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;return t};
const SKY=[null,skyTex('#141826','#2c2f45','#6b5f6a'),skyTex('#0f2a4a','#3d5d9a','#9a86c8'),null,skyTex('#3e2026','#9a6658','#efd6b8'),skyTex('#3a2a52','#c8705e','#ffd49a')];
function decoTick(t,live){balloons.visible=U.uStyle.value>1.5&&live;if(balloons.visible)for(const b of balloons.children){const u=b.userData,a=u.a+t*u.sp;b.position.set(Math.cos(a)*u.r,u.y+Math.sin(t*.35+u.ph)*.12,Math.sin(a)*u.r);b.rotation.y=t*.1+u.ph}
 deco.visible=U.uStyle.value>1.5&&live;if(!deco.visible)return;
 for(const c of clouds){const u=c.userData,x=((t*u.sp+u.o)%6.4)-3.2,ca=Math.cos(u.a),sa=Math.sin(u.a);c.position.set(ca*x-sa*u.lat,u.y+Math.sin(t*.5+u.o)*.03,sa*x+ca*u.lat);c.rotation.y=-u.a;
  const rr=Math.hypot(c.position.x,c.position.z);c.scale.setScalar(Math.max(.001,Math.min(1,(3.1-rr)/.5)))}
 for(const b of birds){const u=b.userData,a=t*u.sp+u.ph;b.position.set(Math.cos(a)*u.R,u.y+Math.sin(t*.8+u.ph)*.06,Math.sin(a)*u.R);b.rotation.y=-a+(u.sp>0?0:PI);const f=Math.sin(t*u.f+u.ph)*.7;u.l.rotation.z=f;u.r.rotation.z=-f}}
let style=0;try{style=+(localStorage.getItem(A.key+'-style')||0)||0}catch(e){}if(style==1)style=0;
function fanVis(){if(!act)return;for(const o of act.g.children)if(!o.userData.base&&!o.userData.fanKeep){if(style==3){if(o.userData.vis0===undefined)o.userData.vis0=o.visible;o.visible=false}else if(o.userData.vis0!==undefined){o.visible=o.userData.vis0;delete o.userData.vis0}}}
/* Paper craft packs per destination: terrain [lowland, park, beach, town, hills, high, rock, summit], walls x6, roofs x4 */
const PAPER={
 sey:{t:['#33b26b','#137a43','#ffd45c','#ff7a5c','#17a2a0','#0c7f8f','#4c56c9','#b8a6f2'],b:['#ff6f61','#ffcf3f','#2fb5cc','#ff8fc8','#6fd48a','#9a8cf5'],r:['#e8384f','#ff7f45','#1d7fd8','#ffad33']},
 cape:{t:['#7aa83c','#2b7a3c','#f1bd4c','#df6c4c','#3f8f5e','#2c6f6c','#55598c','#f1e8d8'],b:['#e85d4a','#f6c445','#2f9fc0','#f08fb8','#87c34a','#9b7fd1'],r:['#c0392b','#e67e22','#1f6f8b','#34495e']},
 choc:{t:['#9a5a30','#7fe0b8','#f0b050','#ff8fb1','#7a3f1d','#57280f','#c7477a','#fff3dc'],b:['#d08a45','#ffb3cf','#9ff0d0','#ffe48a','#d4b5ff','#8a4a28'],r:['#fff6f0','#ff6f9a','#5a2a14','#62d6a8']},
 wine:{t:['#8cbf3f','#2e8b3e','#f4c04e','#e2704f','#3e9e68','#277a7a','#56609e','#f4ede0'],b:['#f4ede0','#efe4cf','#e9dcc4','#f6efe2','#ece0c8','#f2e8d6'],r:['#9a6a34','#b07a3a','#a0402a','#7a1f2e']},
 dxb:{t:['#f2a65a','#3fb67a','#ffd36e','#ff7a8a','#ef8a3c','#e0603f','#8e5cd9','#fff1dc'],b:['#00a8e8','#f15bb5','#fee440','#00d4b4','#9b5de5','#ff8c42'],r:['#e8459e','#0096d6','#f6c90e','#ff595e']}};
function setPaper(grp){const P=typeof style!='undefined'&&style==4?PAPER.choc:style==5?PAPER.wine:PAPER[grp=='abu'?'dxb':grp]||PAPER.sey,put=(a,v)=>a.forEach((h,i)=>{const n=parseInt(h.slice(1),16);v[i].set((n>>16&255)/255,(n>>8&255)/255,(n&255)/255)});
 put(P.t,U.uPT.value);put(P.b,U.uPB.value);put(P.r,U.uPR.value)}
setPaper('sey');
/* Paper pops: stretched relief, taller buildings and a lower, stronger sun for long crisp shadows */
const PAPX=1.45,PAPB=1.6;
let fanPending=null,fanLoadedId=null;
function syncFantasy(){if(style!==3||!fanPending||!window.FANTASY||!FANTASY.setView||fanLoadedId===fanPending.id)return;const f=fanPending;try{setPaper(f.grp);FANTASY.setView(f.grp,f.id,f.opts);fanLoadedId=f.id}catch(e){console.warn(e)}}
function applyStyle(st){style=st;U.uStyle.value=st==3?0:st>=4?2:st;U.uFan.value=st==3?1:0;U.uChoc.value=st==4?1:0;U.uWine.value=st==5?1:0;paperMat.color.set(st==4?0xf6e6d2:st==5?0xfbefe0:0xd6d2ca);try{if(cur)setPaper(G(cur).id)}catch(e){}if(st==3)syncFantasy();if(window.FANTASY&&FANTASY.show)FANTASY.show(st==3);const c=STY[st];scene.background=safeMode?C(st==0?0x101d2e:c.bg):st==0?(realSky||C(c.bg)):st==3?C(c.bg):SKY[st];todKey='';applyTod();table.material.color.set(c.bg==0x04060a?0x0c1118:c.tb);table.material.metalness=c.tm;terrMat.envMapIntensity=st==4?.45:1;
 boatMat.color.set(st==1?0x9a6b4a:st==4?0xc98a4a:st==5?0x8a5a36:0xef7d62);document.body.dataset.style=['real','water','paper','fantasy','cocoa','wine'][st];if(act){fanVis();if(focused>=0)unfocus();setMarks()}
 document.querySelectorAll('#style button').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.s===st));huntUI()}
const boatMat=new T.MeshStandardMaterial({color:0xef7d62,roughness:.9,side:T.DoubleSide});
const BOAT=(()=>{const h=new T.BufferGeometry(),P=[-.028,0,-.009,.028,0,-.009,.036,.012,-.013,-.036,.012,-.013, -.028,0,.009,.028,0,.009,.036,.012,.013,-.036,.012,.013];
 h.setAttribute('position',new T.Float32BufferAttribute(P,3));h.setIndex([0,1,2,0,2,3,4,6,5,4,7,6,0,4,5,0,5,1,0,3,7,0,7,4,1,5,6,1,6,2]);h.computeVertexNormals();
 const s=new T.BufferGeometry();s.setAttribute('position',new T.Float32BufferAttribute([-.004,.012,0,.026,.014,0,-.002,.06,0, -.008,.014,0,-.03,.016,0,-.006,.048,0],3));s.computeVertexNormals();return [h,s]})();

const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
/* ---------- terrain material: the satellite photo draped on real elevation ---------- */
const WG={uShal:{value:C(0x5ee8dc)},uMid:{value:C(0x0e9cc4)},uDeep2:{value:C(0x0a3a78)},uClear:{value:1},uCaus:{value:1},uFoam:{value:.5},uFloor:{value:0}};
const TM={uImg:{value:null},uWater:{value:null},uLights:{value:null},uHasL:{value:0},uAlb:{value:.7},uDeep:{value:C(0x0a2a3a)},uWL:{value:new T.Vector2(.05,.1)}};
const terrMat=patch(new T.MeshStandardMaterial({roughness:.93,metalness:0}),{EXAG:'',TERR:''});
{const ob=terrMat.onBeforeCompile;terrMat.onBeforeCompile=s=>{ob(s);s.uniforms.uImg=TM.uImg;s.uniforms.uLights=TM.uLights;s.uniforms.uHasL=TM.uHasL;s.uniforms.uAlb=TM.uAlb;
 s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vTU;').replace('#include <uv_vertex>','#include <uv_vertex>\nvTU=uv;');
 s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uImg,uLights;uniform float uHasL,uAlb;varying vec2 vTU;').replace('#include <color_fragment>',`#include <color_fragment>
 {vec3 t=texture2D(uImg,vTU).rgb;t=pow(t,vec3(2.2));float lum=dot(t,vec3(.3,.59,.11));t=max(mix(vec3(lum),t,1.06),0.);diffuseColor.rgb=t*uAlb;
 {float dd=length(vWp-cameraPosition);float fd=1.-smoothstep(.08,.7,dd);vec2 wp=vWp.xz*uMs;float nz=hn(wp*.35)*.45+hn(wp*1.3)*.35+hn(wp*4.1)*.2;diffuseColor.rgb*=1.+(nz-.5)*.42*fd;}
 float li=texture2D(uLights,vTU).r*uHasL;float sp=fract(sin(dot(floor(vTU*2600.),vec2(12.9898,78.233)))*43758.5);winLit=smoothstep(.5,1.,uNight)*li*(.25+.9*step(.7,sp));
 if(uFan>.5){vec3 c=pow(texture2D(uImg,vTU,4.5).rgb,vec3(2.2))*uAlb,sr=pow(max(c,0.),vec3(1./2.2));float l=dot(c,vec3(.2126,.7152,.0722));
  float veg=smoothstep(-.01,.05,sr.g-max(sr.r,sr.b)*.97),sand=smoothstep(.02,.1,sr.r-sr.b)*(1.-veg);
  float grey=(1.-veg)*(1.-sand),nz=hn(vWp.xz*55.)*.6+hn(vWp.xz*170.)*.4,nz2=hn(vWp.xz*14.+7.);
  vec3 forest=mix(vec3(.018,.075,.035),vec3(.06,.2,.07),nz)*(.8+.5*nz2),meadow=mix(vec3(.09,.2,.05),vec3(.22,.3,.08),nz),dune=mix(vec3(.42,.27,.11),vec3(.62,.43,.2),.5+.5*sin(vWp.x*90.+vWp.z*40.+nz*3.)),rk=mix(vec3(.12,.12,.11),vec3(.25,.24,.22),nz);
  float slope=1.-smoothstep(.55,.9,normalize(cross(dFdx(vWp),dFdy(vWp))).y);
  vec3 beach=mix(vec3(.55,.45,.3),vec3(.75,.64,.45),nz),wild=mix(meadow,forest,smoothstep(.35,.65,nz2+l*2.));
  vec3 g=veg*wild+sand*mix(mix(wild,beach,1.-smoothstep(.008,.02,vWp.y)),dune,uFanDesert)+grey*mix(meadow,forest,.45+.2*nz2);g=mix(g,rk,max(slope*.8,0.));
  float alt=smoothstep(.25,1.,vWp.y);g=mix(g,vec3(.3,.28,.42)*(.25+l*3.),alt*.22);g*=1.+.12*(hn(vWp.xz*40.)-.5);diffuseColor.rgb=g;}}`)}}

/* ---------- water: the real sea colour from the satellite photo, with waves, sky reflection and sun glint ---------- */
const W={uSunDir:{value:new V3(0,1,0)},uSunCol:{value:C(0xffffff)},uSkyTop:{value:C(0)},uSkyHor:{value:C(0)},uAmb:{value:C(0)}};
const waterMat=new T.ShaderMaterial({uniforms:{...U,...W,...WG,uImg:TM.uImg,uMask:TM.uWater,uDeep:TM.uDeep,uWL:TM.uWL},transparent:true,extensions:{derivatives:true},
 vertexShader:`varying vec3 vW;varying vec2 vUv;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
 fragmentShader:`uniform sampler2D uImg,uMask,uFib;uniform float uWine;uniform vec3 uDeep,uShal,uMid,uDeep2;uniform float uClear,uCaus,uFoam,uFloor,uFan,uFanDesert,uChoc;uniform vec2 uWL;uniform vec3 uSunDir,uSunCol,uSkyTop,uSkyHor,uAmb,uHoloCol;uniform float uTime,uReveal,uRad,uMs,uNight,uStyle;varying vec3 vW;varying vec2 vUv;
float hn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 k=vec2(127.1,311.7);float a=fract(sin(dot(i,k))*43758.5),b=fract(sin(dot(i+vec2(1.,0.),k))*43758.5),c=fract(sin(dot(i+vec2(0.,1.),k))*43758.5),d=fract(sin(dot(i+vec2(1.,1.),k))*43758.5);return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
float wv(vec2 p){p*=.0012;return sin(dot(p,vec2(.83,.55))*31.+uTime*.7)*.5+sin(dot(p,vec2(-.38,.92))*43.-uTime*.6)*.4+sin(dot(p,vec2(.97,-.24))*67.+uTime*1.1)*.25+sin(dot(p,vec2(-.71,-.7))*97.-uTime*1.5)*.15;}
void main(){if(vW.y>uReveal||length(vW.xz)>uRad)discard;vec4 mk=texture2D(uMask,vUv);float m=mk.r;if(m<.5)discard;
if(uStyle>.5&&uStyle<1.5){/* watercolour sea: a blue wash that deepens offshore, pigment pooled along the coast */
 float d=clamp(max((mk.g-.5)*2.2,(mk.b-.5)*1.1),0.,1.);vec3 c=mix(vec3(.62,.82,.84),vec3(.12,.34,.60),smoothstep(.0,.85,d));
 c*=.82+.36*(hn2(vW.xz*5.)*.6+hn2(vW.xz*19.)*.4);c=mix(c,c*.55,(1.-smoothstep(.0,.06,mk.b-.5))*.8*(1.-smoothstep(.0,.03,d)));
 float g=hn2(vW.xz*1500.)*.6+hn2(vW.xz*420.)*.4;c*=.9+.15*g;float st=smoothstep(.35,.0,abs(fract(vW.x*5.+vW.z*2.+sin(vW.z*9.+uTime*.12)*.5)-.5)*2.)*smoothstep(.55,.75,hn2(vW.xz*1.7+3.))*step(.3,d)*.18;c=mix(c,vec3(.95,.93,.86),st);
 c=mix(vec3(.92,.88,.79),c,.88);vec3 col=c*(uAmb*1.9+uSunCol*max(uSunDir.y,0.)*1.0);col+=uHoloCol*smoothstep(.06,0.,uReveal-vW.y)*2.;
 gl_FragColor=vec4(col,smoothstep(.5,.62,m));
#include <tonemapping_fragment>
#include <encodings_fragment>
 return;}
if(uStyle>1.5&&uWine>.5){/* wine sea: rosé in the shallows deepening to garnet, slow swirls, a pale meniscus at the shore, glints of low sun */
 float d=clamp(max((mk.g-.5)*2.2,(mk.b-.5)*1.1),0.,1.);vec2 q=vW.xz*4.;
 #define WSW(p) (sin(p.x*1.3+sin(p.y*1.1+uTime*.12)*1.8+uTime*.07)*sin(p.y*1.6+sin(p.x*.9-uTime*.1)*1.8)+.3*sin(p.x*3.7-p.y*2.9+uTime*.2))
 float sw=WSW(q),sx=WSW((q+vec2(.03,0.))),sz=WSW((q+vec2(0.,.03)));vec2 wq=vW.xz*1500.;float h0=wv(wq),fw=clamp(1.-length(fwidth(wq))/8.,0.,1.)*.25;
 vec3 c=mix(vec3(.86,.44,.46),vec3(.40,.05,.11),smoothstep(.0,.75,d));c=mix(c,c*1.3,smoothstep(.4,1.1,sw)*.3);c*=1.-.15*smoothstep(-.3,-1.,sw);
 vec3 n=normalize(vec3(-(sx-sw)*1.2-(wv(wq+vec2(1.5,0.))-h0)/1.5*fw,1.,-(sz-sw)*1.2-(wv(wq+vec2(0.,1.5))-h0)/1.5*fw)),v=normalize(cameraPosition-vW),hv=normalize(uSunDir+v);float sp=pow(max(dot(n,hv),0.),160.);
 float fr=.04+.96*pow(1.-max(dot(n,v),0.),5.);vec3 r=reflect(-v,n),sky=mix(uSkyHor,uSkyTop,clamp(r.y,0.,1.));
 float fo=1.-smoothstep(.0,.035,d+(hn2(vW.xz*90.)-.5)*.02);vec3 lt=uAmb*1.8+uSunCol*max(uSunDir.y,0.)*.95;
 vec3 col=pow(c,vec3(2.2))*lt;col=mix(col,sky*.55,fr*.45)+uSunCol*sp*1.3;col=mix(col,pow(vec3(.98,.86,.84),vec3(2.2))*lt,fo*.85);
 vec2 gq=floor(vW.xz*260.);float gr=fract(sin(dot(gq,vec2(12.9898,78.233)))*43758.5);col+=uSunCol*step(.985,gr)*pow(max(0.,sin(uTime*(1.2+gr*2.)+gr*50.)),12.)*smoothstep(.45,0.,length(fract(vW.xz*260.)-.5))*(1.-fo)*(1.-smoothstep(.3,.8,fwidth(vW.x*260.)));
 col+=uHoloCol*smoothstep(.06,0.,uReveal-vW.y)*2.;
 gl_FragColor=vec4(col,smoothstep(.5,.62,m));
#include <tonemapping_fragment>
#include <encodings_fragment>
 return;}
if(uStyle>1.5&&uChoc>.5){/* cocoa sea: slow, glossy molten chocolate folding over itself, ribbons of caramel, a rim of cream at the shore, a glint of sugar */
 float d=clamp(max((mk.g-.5)*2.2,(mk.b-.5)*1.1),0.,1.);vec2 q=vW.xz*5.;
 #define SWF(p) (sin(p.x*1.5+sin(p.y*1.2+uTime*.16)*2.+uTime*.1)*sin(p.y*1.8+sin(p.x*1.05-uTime*.13)*2.)+.35*sin(p.x*4.-p.y*3.+uTime*.25))
 float sw=SWF(q),sx=SWF((q+vec2(.02,0.))),sz=SWF((q+vec2(0.,.02)));
 vec3 c=mix(vec3(.50,.28,.14),vec3(.21,.095,.045),smoothstep(.0,.6,d));c=mix(c,vec3(.62,.38,.2),smoothstep(.6,1.1,sw)*.4);c*=1.-.15*smoothstep(-.4,-1.,sw);
 c=mix(c,vec3(.90,.60,.26),(1.-smoothstep(0.,.04+fwidth(sw),abs(sw-.25)))*.55*step(.12,d));
 vec3 n=normalize(vec3(-(sx-sw)*2.,1.,-(sz-sw)*2.)),v=normalize(cameraPosition-vW),hv=normalize(uSunDir+v);float sp=pow(max(dot(n,hv),0.),110.);
 float fr=.04+.96*pow(1.-max(dot(n,v),0.),5.);vec3 r=reflect(-v,n),sky=mix(uSkyHor,uSkyTop,clamp(r.y,0.,1.));
 float fo=1.-smoothstep(.0,.04,d+(hn2(vW.xz*80.)-.5)*.02);c=mix(c,vec3(.97,.92,.84),fo*.9);
 vec3 lt=uAmb*1.8+uSunCol*max(uSunDir.y,0.)*1.05,col=pow(c,vec3(2.2))*lt;col=mix(col,sky*.5,fr*.4*(1.-fo))+uSunCol*sp*(1.-fo)*.9;
 vec2 gq=floor(vW.xz*300.);float gr=fract(sin(dot(gq,vec2(12.9898,78.233)))*43758.5);col+=vec3(1.,.9,.75)*step(.99,gr)*pow(max(0.,sin(uTime*(1.5+gr*2.)+gr*40.)),14.)*smoothstep(.45,0.,length(fract(vW.xz*300.)-.5))*(1.-fo)*(1.-smoothstep(.3,.8,fwidth(vW.x*300.)));
 col+=uHoloCol*smoothstep(.06,0.,uReveal-vW.y)*2.;
 gl_FragColor=vec4(col,smoothstep(.5,.62,m));
#include <tonemapping_fragment>
#include <encodings_fragment>
 return;}
if(uStyle>1.5){/* paper sea: stacked sheets of blue paper, deepest at the bottom; each sheet has a torn white edge and throws a soft shadow onto the sheet below, with printed wave marks */
 float d=clamp(max((mk.g-.5)*2.2,(mk.b-.5)*1.1),0.,1.),tn=(hn2(vW.xz*38.)-.5)*.5+(hn2(vW.xz*150.)-.5)*.22+(hn2(vW.xz*600.)-.5)*.1;
 float bd=d*5.+tn*.6,band=clamp(floor(bd),0.,4.),fb=bd-band,w=fwidth(bd)*1.2+.004;
 vec3 c=mix(vec3(.30,.80,.88),vec3(.04,.26,.66),band/4.)*(.96+.08*fract(sin(band*91.7)*437.5));
 float fw2=.05+.08*hn2(vW.xz*700.),torn=smoothstep(1.-fw2-w,1.-fw2+w,fb)*step(band,3.5),shd=(1.-smoothstep(0.,.22,fb))*step(.5,band);
 c*=1.-.3*shd;c=mix(c,vec3(.97,.97,.95),torn*.92);
 vec2 q=vW.xz*13.;float row=floor(q.y+.5*sin(q.x*.4));float wx=fract(q.x*.5+row*.37+uTime*.05*(mod(row,2.)*2.-1.));
 float arc=smoothstep(.06,.0,abs(fract(q.y+.5*sin(q.x*.4))-.5-.18*sin(wx*6.2832)))*step(.45,wx)*step(wx,.85)*step(.35,d);
 c=mix(c,vec3(.95,.97,.98),arc*.7*(1.-torn));float fo=1.-smoothstep(.0,.05,d);c=mix(c,vec3(.98,.97,.93),fo*(.7+.3*sin(uTime*1.5+vW.x*40.)));
 vec3 fbr=texture2D(uFib,vW.xz*4.).rgb;c*=1.+(fbr.r-.5)*.2+(fbr.b-.5)*.12;c=pow(c,vec3(2.2));vec3 col=c*(uAmb*1.8+uSunCol*max(uSunDir.y,0.)*1.05);col+=uHoloCol*smoothstep(.06,0.,uReveal-vW.y)*2.;
 gl_FragColor=vec4(col,smoothstep(.5,.62,m));
#include <tonemapping_fragment>
#include <encodings_fragment>
 return;}
vec2 q=vW.xz*1500.;float e=1.5,h0=wv(q);float fw=clamp(1.-length(fwidth(q))/8.,0.,1.)*.4;vec3 n=normalize(vec3(-(wv(q+vec2(e,0.))-h0)/e*.45*fw,1.,-(wv(q+vec2(0.,e))-h0)/e*.45*fw));
vec3 v=normalize(cameraPosition-vW);vec3 im=texture2D(uImg,vUv).rgb;float il=dot(im,vec3(.3,.59,.11));
/* reclaimed islands, sandbanks and beaches the coastline data still counts as sea: warm, bright pixels in the photo are land, not lagoon */
vec3 imb=texture2D(uImg,vUv,1.).rgb;float ib=dot(imb,vec3(.3,.59,.11));float land=(1.-smoothstep(.9,.97,mk.g))*smoothstep(-.025,.015,imb.r-imb.b)*smoothstep(.15,.24,ib)*smoothstep(uWL.y*1.5,uWL.y*2.6,ib);land=max(land,smoothstep(.02,.06,im.r-im.b)*smoothstep(.2,.32,il)*smoothstep(uWL.y*1.5,uWL.y*2.6,il));
/* graded sea: depth from the satellite's brightness and the distance to shore, then a per-region colour ramp */
float ilb=dot(texture2D(uImg,vUv,3.).rgb,vec3(.3,.59,.11)),shore=smoothstep(.02,.5,1.-mk.g),sImg=smoothstep(uWL.x*.95,uWL.y*1.6,mix(ilb,il,.35)),sh=clamp(max(sImg*(.35+.65*uClear),shore*.8*uClear),0.,1.);sh=uFloor+(1.-uFloor)*sh;
vec3 ramp=sh<.5?mix(uDeep2,uMid,smoothstep(0.,.5,sh)):mix(uMid,uShal,smoothstep(.5,1.,sh));
float dl=max(dot(uDeep,vec3(.3,.59,.11)),.02),det=clamp(il/dl,.55,2.6);ramp*=mix(1.,.72+.28*det,.55-uClear*.15);
vec3 bed=pow(clamp(im*vec3(.92,1.04,1.06)*1.25,0.,1.),vec3(.9));ramp=mix(ramp,bed,sh*sh*.32*uClear);
vec3 base=pow(ramp,vec3(2.2));
/* sunlight ripples on the sand in shallow water */
{vec2 cp=vW.xz*uMs*.06;float t=uTime*.6,c=0.;vec2 p2=cp;for(int i=0;i<3;i++){p2+=vec2(sin(p2.y*1.3+t),cos(p2.x*1.1-t*.8))*.55;c+=.012/(abs(sin(p2.x)*sin(p2.y))+.012);}c=clamp(c/3.-.15,0.,1.);
 float fwC=clamp(1.-length(fwidth(cp))*2.5,0.,1.);base+=base*c*uCaus*sh*(1.-sh*.35)*fwC*max(uSunDir.y,0.)*.9;}
float foam=uFoam*smoothstep(.6,.92,1.-mk.b)*(.55+.45*sin(uTime*1.3+vW.x*uMs*.02+vW.z*uMs*.017));

foam*=1.-land;/* a low warm sun on turquoise water reads green: light the sea with a less tinted sun and a little sky */vec3 wSun=mix(uSunCol,vec3(dot(uSunCol,vec3(.3,.59,.11))),.6);vec3 lit=base*(uAmb*1.6+wSun*max(uSunDir.y,0.)*1.1)+base*uSkyTop*.25*(1.-max(uSunDir.y,0.));vec3 lc=pow(im,vec3(2.2));if(uFan>.5){float nz=fract(sin(dot(floor(vW.xz*uMs*.3),vec2(12.9898,78.233)))*43758.5);lc=mix(vec3(.32,.22,.1),vec3(.5,.36,.17),nz*.5+.25)*(.85+.3*il);if(uFanDesert<.5)lc=mix(lc,vec3(.04,.14,.05),.5);}lit=mix(lit,lc*(uAmb*1.8+uSunCol*max(uSunDir.y,0.)*1.05),land);vec3 r=reflect(-v,n);vec3 sky=mix(uSkyHor,uSkyTop,clamp(r.y,0.,1.));
float fr=.02+.98*pow(1.-max(dot(n,v),0.),5.);fr*=1.-land;vec3 col=mix(lit,sky,fr*.7)+uSunCol*pow(max(dot(r,uSunDir),0.),600.)*.22;col=mix(col,vec3(.92,.9,.85)*(uAmb*1.6+uSunCol*max(uSunDir.y,0.)*1.1),clamp(foam,0.,1.)*.85);
if(uFan>.5){m*=smoothstep(.18,.34,mk.g);col=mix(col,col*vec3(.7,1.08,1.3)+vec3(0.,.012,.035),.6);vec2 cq=floor(vW.xz*uMs*.05);float sp=fract(sin(dot(cq,vec2(12.9898,78.233)))*43758.5);
 float tw=step(.965,sp)*pow(max(0.,sin(uTime*(1.5+sp*2.)+sp*60.)),10.)*smoothstep(.5,0.,length(fract(vW.xz*uMs*.05)-.5));col+=vec3(.35,1.,.9)*tw*1.8+vec3(.25,.85,1.)*clamp(foam,0.,1.)*.6;
 col+=vec3(.1,.5,.7)*sh*sh*.06*(.6+.4*sin(uTime*.8+vW.x*20.));}
col+=uHoloCol*smoothstep(.06,0.,uReveal-vW.y)*2.;
gl_FragColor=vec4(col,smoothstep(.5,.62,m)*(1.-land));
#include <tonemapping_fragment>
#include <encodings_fragment>
}`});

/* ---------- sky, sun, reflections ---------- */
function probeFloatFBO(samples){
 try{
  const gl=renderer.getContext(),w2=renderer.capabilities.isWebGL2;
  if(samples>0&&!w2)return false;
  const ext=w2?(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float')):gl.getExtension('EXT_color_buffer_half_float');
  if(!ext)return false;
  const hf=w2?gl.HALF_FLOAT:(gl.getExtension('OES_texture_half_float')||{}).HALF_FLOAT_OES;
  if(!hf)return false;
  const fb=gl.createFramebuffer(),prev=gl.getParameter(gl.FRAMEBUFFER_BINDING);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
  let att=null,ok=false;
  if(samples>0){
   att=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,att);
   gl.renderbufferStorageMultisample(gl.RENDERBUFFER,Math.min(samples,gl.getParameter(gl.MAX_SAMPLES)||0),gl.RGBA16F,4,4);
   gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,att);
  }else{
   att=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,att);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
   gl.texImage2D(gl.TEXTURE_2D,0,w2?gl.RGBA16F:gl.RGBA,4,4,0,gl.RGBA,hf,null);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,att,0);
  }
  ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE&&gl.getError()===gl.NO_ERROR;
  gl.bindFramebuffer(gl.FRAMEBUFFER,prev);
  if(samples>0)gl.deleteRenderbuffer(att);else gl.deleteTexture(att);
  gl.deleteFramebuffer(fb);
  while(gl.getError()!==gl.NO_ERROR){}
  return ok;
 }catch(e){return false}
}
const canPMREM=!Q.nopmrem&&!safeMode&&probeFloatFBO(0);
const SK={uTop:{value:C(0)},uHor:{value:C(0)},uGnd:{value:C(0)},uSun:{value:C(0)},uSunDir:{value:new V3(0,1,0)}};
const skyScene=new T.Scene();skyScene.add(new T.Mesh(new T.SphereGeometry(5,32,16),new T.ShaderMaterial({side:T.BackSide,uniforms:SK,vertexShader:`varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform vec3 uTop,uHor,uGnd,uSun,uSunDir;varying vec3 vD;void main(){vec3 d=normalize(vD);vec3 c=d.y>0.?mix(uHor,uTop,pow(max(d.y,1e-4),.5)):mix(uHor,uGnd,pow(max(-d.y,1e-4),.35));float s=max(dot(d,uSunDir),1e-4);c+=uSun*(pow(s,900.)*40.+pow(s,10.)*.35);gl_FragColor=vec4(c,1.);}`})));
let pmrem=canPMREM?new T.PMREMGenerator(renderer):null,envRT=null;
const TOD={day:{e:40,a:35,s:0xfff3e2,si:2.15,top:0x3a78d0,hor:0xc5dcf0,g:0x5b5244,hi:.42,n:0},
 sunset:{e:8,a:205,s:0xff9a55,si:2.6,top:0x2b4677,hor:0xf4a46c,g:0x3b2c26,hi:.45,n:.3},
 night:{e:42,a:60,s:0x8ea6ff,si:.45,top:0x02050d,hor:0x1a2848,g:0x060606,hi:.18,n:1},
 fan:{e:30,a:250,s:0xffe6c4,si:2.35,top:0x5d63c9,hor:0xd9c4ff,g:0x2f2a4a,hi:.75,n:.3}};
let todMode='live',todKey='',cur=null,act=null,realSky=null;
function localHour(){try{const p=new Intl.DateTimeFormat('en-GB',{hour:'numeric',minute:'numeric',hourCycle:'h23',timeZone:V(cur).tz}).formatToParts(new Date());const g=t=>+p.find(x=>x.type==t).value;return g('hour')+g('minute')/60}catch(e){return 12}}
function solar(){const v=V(cur),lon=act&&act.meta&&act.meta.lon!=null?act.meta.lon:null,d=new Date();
 const doy=(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate())-Date.UTC(d.getUTCFullYear(),0,0))/864e5,B=2*PI*(doy-81)/364,eot=9.87*Math.sin(2*B)-7.53*Math.cos(B)-1.5*Math.sin(B);
 const st=lon==null?localHour():(((d.getUTCHours()+d.getUTCMinutes()/60+lon/15+eot/60)%24)+24)%24;
 const dec=-23.44*Math.cos(2*PI*(doy+10)/365)*PI/180,H=(st-12)*15*PI/180,la=(v.lat||0)*PI/180;
 return {st,el:Math.asin(Math.sin(la)*Math.sin(dec)+Math.cos(la)*Math.cos(dec)*Math.cos(H))*180/PI}}
function applyTod(){if(!cur)return;let p,k=todMode,hr;const south=V(cur).lat<0;
 if(k=='live'){/* live light follows the real sun over this place today: its height from the date, latitude and longitude, so a Cape Town summer evening is still daylight at 6 pm */
  const sn=solar();hr=sn.st;if(sn.el>=10){p={...TOD.day,e:clamp(sn.el,20,62)};k='day'}else if(sn.el>-5){p={...TOD.sunset};k='sunset'}else{p={...TOD.night};k='night';hr=22}}
 else{p={...TOD[k]};hr=k=='day'?10.5:k=='sunset'?18.6:22}
 if(typeof style!='undefined'&&style==3){p={...TOD.fan};k='fan';hr=17.2}
 if(typeof style!='undefined'&&(style==2||style==4)&&k!='night'){p.si*=1.22;p.hi*=.7;p.e=Math.min(p.e,32)}
  if(typeof style!='undefined'&&style==5&&k!='night'){p.s=0xffd29e;p.si*=1.18;p.hi*=.9;p.e=Math.min(p.e,24);p.hor=0xffd4b0;p.top=0x6f6a9a;p.g=0x4a3a2a}if(typeof style!='undefined'&&style==4&&k!='night'){p.si/=1.12;p.hi*=1.3;p.top=0x8a5a5a;p.hor=0xf2d2b6;p.g=0x4a2a1a}
 /* compass azimuth of the sun: east in the morning, north at noon south of the equator (south in the north), west in the evening */
 const az=(90+(south?-1:1)*(hr-6)/12*180)*PI/180,el=p.e*PI/180;
 const dir=new V3(Math.sin(az)*Math.cos(el),Math.sin(el),-Math.cos(az)*Math.cos(el));
 sun.position.copy(dir).multiplyScalar(10);sun.color.set(p.s);sun.intensity=p.si;hemi.color.set(p.hor);hemi.groundColor.set(p.g);hemi.intensity=pmrem?p.hi:p.hi*1.35;
 U.uNight.value=p.n;W.uSunDir.value.copy(dir);W.uSunCol.value.set(p.s).multiplyScalar(p.si/3);W.uSkyTop.value.set(p.top);W.uSkyHor.value.set(p.hor);W.uAmb.value.set(p.hor).multiplyScalar(p.hi*.5);
 MAT.glow.emissiveIntensity=p.n*2.2;
 const key=k+p.e.toFixed(0)+p.a.toFixed(0);if(key!==todKey){todKey=key;{const c=document.createElement('canvas');c.width=2;c.height=256;const x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,256);const t=C(p.top),h=C(p.hor);g.addColorStop(0,'#'+t.clone().multiplyScalar(.55).getHexString());g.addColorStop(.62,'#'+t.clone().lerp(h,.6).multiplyScalar(.7).getHexString());g.addColorStop(1,'#'+h.clone().multiplyScalar(.75).getHexString());x.fillStyle=g;x.fillRect(0,0,2,256);if(realSky)realSky.dispose();realSky=new T.CanvasTexture(c);realSky.encoding=T.sRGBEncoding;if(style==0)scene.background=safeMode?C(k=='night'?0x060b16:0x101d2e):realSky}SK.uTop.value.set(p.top);SK.uHor.value.set(p.hor);SK.uGnd.value.set(p.g);SK.uSun.value.set(p.s).multiplyScalar(p.si/3);SK.uSunDir.value.copy(dir);
  if(pmrem){try{const rt=pmrem.fromScene(skyScene,.02);if(envRT)envRT.dispose();envRT=rt;scene.environment=rt.texture}catch(e){pmrem=null;scene.environment=null}}else{if(envRT){envRT.dispose();envRT=null}scene.environment=null}}
 dirtyShadow();
}

/* ---------- final grade ---------- */
let comp=null;
try{const wantBloom=qs.has('bloom')&&!safeMode;if(!wantBloom||!probeFloatFBO(4))throw new Error('bloom disabled or unsupported');const rt=new T.WebGLRenderTarget(2,2,{type:T.HalfFloatType,samples:4});comp=new T.EffectComposer(renderer,rt);comp.addPass(new T.RenderPass(scene,cam));
 comp.addPass(new T.UnrealBloomPass(new T.Vector2(256,256),.4,.45,1.7));
 comp.addPass(new T.ShaderPass({uniforms:{tDiffuse:{value:null}},vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform sampler2D tDiffuse;varying vec2 vUv;vec3 aces(vec3 x){x*=.74;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  void main(){vec3 c=aces(texture2D(tDiffuse,vUv).rgb);c=pow(max(c,0.),vec3(1./2.2));gl_FragColor=vec4(c,1.);}`}))}
catch(e){comp=null;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.outputEncoding=T.sRGBEncoding}
function renderInfo(){const m=renderer.info&&renderer.info.memory||{};return{safe:safeMode,safeReason:safeReason||'',pr:+PR.toFixed(2),shadows:!!renderer.shadowMap.enabled,shadowSize:renderer.shadowMap.enabled?shadowSize:0,pmrem:!!pmrem,comp:!!comp,noglass:!!Q.noglass,gl:renderer.capabilities.isWebGL2?'WebGL2':'WebGL1',geoms:m.geometries||0,texs:m.textures||0}}
let safeApplied=safeMode;
function enterSafeMode(reason){if(safeApplied)return;safeApplied=true;safeMode=true;safeReason=reason||'watchdog';
 try{sessionStorage.setItem('holo-atlas-safe','1');sessionStorage.setItem('holo-atlas-safe-why',safeReason)}catch(_){}
 if(comp){try{comp.renderTarget1&&comp.renderTarget1.dispose();comp.renderTarget2&&comp.renderTarget2.dispose()}catch(_){}comp=null;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.outputEncoding=T.sRGBEncoding}
 if(envRT){envRT.dispose();envRT=null}if(pmrem){pmrem.dispose();pmrem=null}scene.environment=null;
 shadowSize=0;renderer.shadowMap.enabled=false;sun.castShadow=false;if(sun.shadow&&sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}
 PR=1;renderer.setPixelRatio(1);PU.uPR.value=1;
 const c=STY[style]||STY[0];scene.background=C(style==0?0x101d2e:c.bg);todKey='';applyTod();
 if(typeof resize=='function')resize();
 try{renderer.render(scene,cam)}catch(_){}
 if(typeof toast=='function')toast('Compatibility graphics mode enabled',3500)}

/* ---------- loading a baked view ---------- */
const V=id=>A.views.find(v=>v.id==id);
const root=new T.Group();root.position.y=.06;scene.add(root);if(window.FANTASY){FANTASY.init({T,root,scene,U,RAD});A.info=Object.assign(A.info||{},FANTASY.info());A.desc=Object.assign(A.desc||{},FANTASY.desc())}
const cache={},lru=[];
const SHARED_MATS=new Set([...Object.values(MAT),terrMat,waterMat,boatMat,paperMat,DEPTH,DEPTHB,DEPTHX]);
function freeView(id){const d=cache[id];if(!d)return;delete cache[id];d.g.traverse(o=>{if(o.geometry&&o.geometry!==BOAT[0]&&o.geometry!==BOAT[1])o.geometry.dispose();if(o.material){const ms=Array.isArray(o.material)?o.material:[o.material];for(const m of ms)if(m&&!SHARED_MATS.has(m)){if(m.map&&m.map!==d.tex&&m.map!==d.mask&&m.map!==d.lights)m.map.dispose();m.dispose()}}if(o.isInstancedMesh&&o.dispose)o.dispose()});[d.tex,d.mask,d.lights].forEach(t=>t&&t.dispose&&t.dispose());if(renderer&&renderer.renderLists)renderer.renderLists.dispose()}
function touchView(id){const i=lru.indexOf(id);if(i>=0)lru.splice(i,1);lru.push(id);while(lru.length>2){const o=lru.shift();if(o!==cur)freeView(o);else lru.push(o)}}
const loadImg=u=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=u});
let demWorker=null,demSeq=0;const demPend=new Map();
try{if(window.Worker&&location.protocol!=='file:'){demWorker=new Worker('worker.js?v='+(A.build||'r3'));demWorker.onmessage=e=>{const d=e.data,cb=demPend.get(d.id);if(cb){demPend.delete(d.id);cb(d)}};demWorker.onerror=()=>{demWorker=null;for(const cb of demPend.values())cb(null);demPend.clear()}}}catch(e){demWorker=null}
function processDemInline(demB,n){const dem=new Int16Array(demB);
 for(let it=0;it<2;it++){const c=dem.slice();for(let i=1;i<n-1;i++)for(let j=1;j<n-1;j++){const o=i*n+j;if(c[o]<=4)continue;let l=0;for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++)if(c[o+di*n+dj]>4)l++;if(l<=3)dem[o]=0}}
 let a=Float32Array.from(dem,v=>v/10);const r=Math.max(2,Math.round(n/128));for(let pass=0;pass<3;pass++){const t=new Float32Array(n*n);for(let y=0;y<n;y++)for(let x=0;x<n;x++){let s2=0,c2=0;for(let d=-r;d<=r;d++){const xx=x+d;if(xx>=0&&xx<n){s2+=a[y*n+xx];c2++}}t[y*n+x]=s2/c2}
  const o=new Float32Array(n*n);for(let x=0;x<n;x++)for(let y=0;y<n;y++){let s2=0,c2=0;for(let d=-r;d<=r;d++){const yy=y+d;if(yy>=0&&yy<n){s2+=t[yy*n+x];c2++}}o[y*n+x]=s2/c2}a=o}
 return{dem,demS:a}}
function processDem(demB,n){if(!demWorker)return Promise.resolve(processDemInline(demB,n));
 return new Promise(res=>{const id=++demSeq;demPend.set(id,d=>{if(!d)res(processDemInline(demB,n));else res({dem:new Int16Array(d.demBuf),demS:new Float32Array(d.demSBuf)})});
  try{demWorker.postMessage({id,demBuf:demB,n},[demB])}catch(e){demPend.delete(id);demWorker=null;res(processDemInline(demB,n))}})}
async function load(id){const VV=V(id);
 if(cache[id])return cache[id];
 const base=`data/${id}/`,mr=await fetch(base+'meta.json');if(!mr.ok)throw new Error('HTTP '+mr.status+' meta.json');const meta=await mr.json();
 const loadBin=async name=>{const r=await fetch(base+name+'.bin');if(r.ok)return r.arrayBuffer();
  const r2=await fetch(base+name+'.b64.txt');if(!r2.ok)throw new Error(base+name+'.bin');
  const s=atob((await r2.text()).trim()),a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);return a.buffer};
 const [demB,img,bldB]=await Promise.all([loadBin('dem'),loadImg(base+'img.jpg'),meta.nb?loadBin('bld'):null]);
 const S=meta.size,n=meta.dem_px,k=(2*RAD/.985)/S,ex=meta.exag||1;
 const {dem,demS}=await processDem(demB,n);
 const H=(i,j)=>dem[clamp(i,0,n-1)*n+clamp(j,0,n-1)]/10;
 const groundS=(x,z)=>{const fi=clamp((z+S/2)/S*n-.5,0,n-1.001),fj=clamp((x+S/2)/S*n-.5,0,n-1.001),i=fi|0,j=fj|0,a=fi-i,b=fj-j,HS=(i,j)=>demS[clamp(i,0,n-1)*n+clamp(j,0,n-1)];return (HS(i,j)*(1-a)+HS(i+1,j)*a)*(1-b)+(HS(i,j+1)*(1-a)+HS(i+1,j+1)*a)*b};
 const ground=(x,z)=>{const fi=clamp((z+S/2)/S*n-.5,0,n-1.001),fj=clamp((x+S/2)/S*n-.5,0,n-1.001),i=fi|0,j=fj|0,a=fi-i,b=fj-j;return (H(i,j)*(1-a)+H(i+1,j)*a)*(1-b)+(H(i,j+1)*(1-a)+H(i+1,j+1)*a)*b};
 const g=new T.Group(),ctxTicks=[];
 /* terrain: cap GPU texture resolution on mobile/safe mode to stay within iOS WKWebView VRAM budgets */
 const texCap=safeMode?1024:(isMob?2048:4096);let tex;
 if(img.width>texCap||img.height>texCap){const tc=document.createElement('canvas');tc.width=Math.min(img.width,texCap);tc.height=Math.min(img.height,texCap);tc.getContext('2d').drawImage(img,0,0,tc.width,tc.height);tex=new T.CanvasTexture(tc)}
 else tex=new T.Texture(img);
 tex.needsUpdate=true;tex.anisotropy=Math.min(safeMode?2:8,renderer.capabilities.getMaxAnisotropy());tex.encoding=T.LinearEncoding;
 const gn=(isMob||safeMode)&&n>256?256:n;
 const pg=new T.PlaneGeometry(S*k,S*k,gn-1,gn-1).rotateX(-PI/2),pa=pg.attributes.position,del=new Float32Array(pa.count);
 const sm=new Float32Array(pa.count);
 for(let i=0;i<pa.count;i++){const gy2=gn===n?i:(Math.round(((i/gn)|0)*(n-1)/(gn-1))*n+Math.round((i%gn)*(n-1)/(gn-1)));const h=dem[gy2]/10,x=pa.getX(i),z=pa.getZ(i),y=h<=.4?-.0025-Math.min(.004,-h*k*.2):h*k;pa.setY(i,y);sm[i]=y>0?Math.max(demS[gy2],.5)*k:y;del[i]=Math.hypot(x,z)*.12}
 pg.setAttribute('aSm',new T.BufferAttribute(sm,1));
 pg.computeVertexNormals();pg.setAttribute('aBase',new T.BufferAttribute(new Float32Array(pa.count),1));pg.setAttribute('aDelay',new T.BufferAttribute(del,1));
 const tm=new T.Mesh(pg,terrMat);tm.userData.base=1;tm.receiveShadow=tm.castShadow=true;tm.customDepthMaterial=DEPTHX;tm.frustumCulled=false;g.add(tm);
 /* edge of the cut-out: a band showing the real height profile */
 {const sg=new T.CylinderGeometry(RAD-.002,RAD-.002,1,360,1,true),sp=sg.attributes.position,cs=[];
  for(let i=0;i<sp.count;i++){const x=sp.getX(i),z=sp.getZ(i),top=sp.getY(i)>0,h=ground(x/k,z/k);sp.setY(i,top?Math.max(h*k,0):-.05);const c=C(h>.4?0x5a4a3a:0x0d4a6e).multiplyScalar(top?1:.35);cs.push(c.r,c.g,c.b)}
  sg.computeVertexNormals();sg.setAttribute('color',new T.Float32BufferAttribute(cs,3));sg.setAttribute('aBase',new T.BufferAttribute(new Float32Array(sp.count),1));sg.setAttribute('aDelay',new T.BufferAttribute(new Float32Array(sp.count).fill(.3),1));
  const sm=new T.Mesh(sg,patch(new T.MeshStandardMaterial({vertexColors:true,roughness:.9}),{EXAG:'',EDGE:''}));sm.userData.base=1;sm.frustumCulled=false;g.add(sm)}
 /* sea mask: where the real elevation is at sea level */
 const md=new Uint8Array(n*n*4);
 {/* low ground only counts as sea where the photo also looks like water: reclaimed land, roads and plots at sea level stay land */
  const cw=document.createElement('canvas');cw.width=cw.height=n;const xw=cw.getContext('2d');xw.drawImage(img,0,0,n,n);const pw=xw.getImageData(0,0,n,n).data;cw.width=cw.height=0;
  const low=new Float32Array(n*n);for(let i=0;i<n*n;i++)low[i]=dem[i]/10<=.4?1:0;
  const bl=(src,rr)=>{const t=new Float32Array(n*n),o=new Float32Array(n*n);for(let y=0;y<n;y++){let a=0;for(let x=-rr;x<=rr;x++)a+=src[y*n+clamp(x,0,n-1)];for(let x=0;x<n;x++){t[y*n+x]=a/(2*rr+1);a+=src[y*n+Math.min(n-1,x+rr+1)]-src[y*n+Math.max(0,x-rr)]}}
   for(let x=0;x<n;x++){let a=0;for(let y=-rr;y<=rr;y++)a+=t[clamp(y,0,n-1)*n+x];for(let y=0;y<n;y++){o[y*n+x]=a/(2*rr+1);a+=t[Math.min(n-1,y+rr+1)*n+x]-t[Math.max(0,y-rr)*n+x]}}return o};
  /* open sea: low ground with almost nothing but low ground around it is water whatever colour the photo has there */
  const open=bl(low,Math.max(3,Math.round(n/40)));
  const wet=new Float32Array(n*n);for(let i=0;i<n*n;i++){if(!low[i])continue;if(open[i]>.93){wet[i]=1;continue}const r=pw[i*4]/255,g=pw[i*4+1]/255,b=pw[i*4+2]/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=r*.3+g*.59+b*.11;
   wet[i]=(b-r>.025&&mx-mn>.05)||(l<.16&&b>=r-.01)||(b-r>.0&&g-r>.04)?1:0}
  /* majority filter, then drop tiny wet specks that are not part of a real body of water */
  const sm=new Float32Array(n*n);for(let y=0;y<n;y++)for(let x=0;x<n;x++){let a=0,c=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const yy=y+dy,xx=x+dx;if(yy<0||xx<0||yy>=n||xx>=n)continue;a+=wet[yy*n+xx];c++}sm[y*n+x]=a/c>=.5?1:0}
  const lab=new Int32Array(n*n).fill(-1),minA=Math.max(12,n*n*.0004),st=[];
  for(let i=0;i<n*n;i++){if(!sm[i]||lab[i]>=0)continue;const comp=[];st.push(i);lab[i]=i;while(st.length){const j=st.pop();comp.push(j);const y=(j/n)|0,x=j%n;for(const k2 of [x>0?j-1:-1,x<n-1?j+1:-1,y>0?j-n:-1,y<n-1?j+n:-1])if(k2>=0&&sm[k2]&&lab[k2]<0){lab[k2]=i;st.push(k2)}}
   const edge=comp.some(j=>{const y=(j/n)|0,x=j%n;return x==0||y==0||x==n-1||y==n-1});if(comp.length<minA&&!edge)for(const j of comp)sm[j]=0}
  for(let i=0;i<n*n;i++){md[i*4]=sm[i]?255:0;md[i*4+3]=255}}
 const imgS=(()=>{const w=512,c=document.createElement('canvas');c.width=c.height=w;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0,w,w);const d=x.getImageData(0,0,w,w).data;c.width=c.height=0;return{w,d}})();
 const seaA=new Uint8Array(n*n);for(let i=0;i<n*n;i++)seaA[i]=md[i*4]>127?1:0;
 {/* blurred copies of the sea mask = distance from the shore, used by the Sand and Paper seas */
  const box=(src,r)=>{const t=new Float32Array(n*n),o=new Float32Array(n*n);for(let y=0;y<n;y++){let a=0;for(let x=-r;x<=r;x++)a+=src[y*n+clamp(x,0,n-1)];for(let x=0;x<n;x++){t[y*n+x]=a/(2*r+1);a+=src[y*n+Math.min(n-1,x+r+1)]-src[y*n+Math.max(0,x-r)]}}
   for(let x=0;x<n;x++){let a=0;for(let y=-r;y<=r;y++)a+=t[clamp(y,0,n-1)*n+x];for(let y=0;y<n;y++){o[y*n+x]=a/(2*r+1);a+=t[Math.min(n-1,y+r+1)*n+x]-t[Math.max(0,y-r)*n+x]}}return o};
  const m0=new Float32Array(n*n);for(let i=0;i<n*n;i++)m0[i]=md[i*4]/255;const r1=Math.max(3,Math.round(n/48));let a=box(box(m0,r1),r1),b=box(m0,Math.max(1,r1>>2));
  for(let i=0;i<n*n;i++){md[i*4+1]=Math.round(a[i]*255);md[i*4+2]=Math.round(b[i]*255)}}
 /* flip rows: DataTexture row 0 is the bottom (south) */
 const mf=new Uint8Array(n*n*4);for(let r=0;r<n;r++)mf.set(md.subarray(r*n*4,(r+1)*n*4),(n-1-r)*n*4);
 const mask=new T.DataTexture(mf,n,n);mask.magFilter=mask.minFilter=T.LinearFilter;mask.needsUpdate=true;
 let deep=null,wl=null;{const c2=document.createElement('canvas');c2.width=c2.height=256;const x2=c2.getContext('2d');x2.drawImage(img,0,0,256,256);const d2=x2.getImageData(0,0,256,256).data;c2.width=c2.height=0;const L=[];
  for(let r=0;r<256;r++)for(let q=0;q<256;q++){const i=Math.min(n-1,Math.floor(r/256*n))*n+Math.min(n-1,Math.floor(q/256*n));if(dem[i]<=4){const o=(r*256+q)*4;L.push([(d2[o]*.3+d2[o+1]*.59+d2[o+2]*.11)/255,d2[o],d2[o+1],d2[o+2]])}}
  if(L.length>500){L.sort((a,b)=>a[0]-b[0]);const lo=L.slice(Math.floor(L.length*.1),Math.floor(L.length*.5));let r=0,g2=0,b=0;for(const p of lo){r+=p[1];g2+=p[2];b+=p[3]}deep=C().setRGB(r/lo.length/255,g2/lo.length/255,b/lo.length/255);const md=L[Math.floor(L.length*.5)][0];wl=[md*1.12,md*1.9]}}
 {/* toy boats for the Sand and Paper looks, placed on open water */const bg=new T.Group(),Rb=s=>{s=Math.sin(s*12.9898+meta.size)*43758.5453;return s-Math.floor(s)},bs=[];
  for(let t=0;t<4000&&bs.length<9;t++){const r=Math.floor(Rb(t)*n),c=Math.floor(Rb(t+.5)*n),i=r*n+c;if(md[i*4]<255||md[i*4+1]<200)continue;const x=(c/(n-1)-.5)*S*k,z=(r/(n-1)-.5)*S*k;if(Math.hypot(x,z)>RAD*.86)continue;if(bs.some(b=>Math.hypot(b[0]-x,b[1]-z)<.5))continue;bs.push([x,z])}
  bs.forEach(([x,z],i)=>{const b=new T.Group(),h=new T.Mesh(BOAT[0],boatMat),sl=new T.Mesh(BOAT[1],paperMat);h.castShadow=sl.castShadow=true;b.add(h,sl);b.position.set(x,0,z);b.rotation.y=Rb(i+9)*6.28;b.userData={x,z,p:Rb(i+3)*6.28};bg.add(b)});
   {/* Wine look: corks bob on the wine instead of boats */const cg=new T.Group(),cgeo=new T.CylinderGeometry(.008,.0085,.03,14).rotateZ(PI/2),cm=new T.MeshStandardMaterial({color:0xc99a60,roughness:.95}),ce=new T.MeshStandardMaterial({color:0x7a1f2e,roughness:.8});
    bs.forEach(([x,z],i)=>{for(let j=0;j<3;j++){const a=Rb(i*3+j+40)*6.28,r=.05+Rb(i+j*7)*.12,c=new T.Mesh(cgeo,[cm,ce,cm]);c.castShadow=true;c.userData={x:x+Math.cos(a)*r,z:z+Math.sin(a)*r,p:Rb(i*5+j)*6.28};cg.add(c)}});
    g.add(cg);ctxTicks.push(t=>{const on=U.uWine.value>.5&&P.mode=='live';cg.visible=on;for(const b of bg.children)b.visible=!(U.uWine.value>.5);if(!on)return;for(const c of cg.children){const u=c.userData;c.position.set(u.x+Math.sin(t*.04+u.p)*.1,.003+Math.sin(t*1.4+u.p)*.0025,u.z+Math.cos(t*.04+u.p)*.1);c.rotation.set(Math.sin(t*1.1+u.p)*.15,u.p+t*.03,0)}})}
  g.add(bg);ctxTicks.push(t=>{bg.visible=U.uStyle.value>.5&&P.mode=='live';if(!bg.visible)return;for(const b of bg.children){const u=b.userData;b.position.set(u.x+Math.sin(t*.05+u.p)*.12,.002+Math.sin(t*1.6+u.p)*.003,u.z+Math.cos(t*.05+u.p)*.12);b.rotation.z=Math.sin(t*1.3+u.p)*.08;b.rotation.y=u.p-t*.05}})}
 const wm=new T.Mesh(new T.PlaneGeometry(S*k,S*k,2,1).rotateX(-PI/2),waterMat);wm.position.y=-.0004;wm.frustumCulled=false;wm.renderOrder=2;wm.userData.base=1;g.add(wm);
 /* buildings: real footprints, real heights where mapped, roof colour taken from the 512px satellite sample */
 let nb=0,lights=null;
 if(bldB){const px=imgS.d,iw=imgS.w;
  const samp=(x,z)=>{const u=clamp((x+S/2)/S),v=clamp((z+S/2)/S);let r=0,gg=0,b=0,c=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const ii=((clamp(Math.round(v*iw)+dy,0,iw-1))*iw+clamp(Math.round(u*iw)+dx,0,iw-1))*4;r+=px[ii];gg+=px[ii+1];b+=px[ii+2];c++}return [r/c/255,gg/c/255,b/c/255]};
  const dv=new DataView(bldB);const cnt=dv.getUint32(0,true);let o=4;const q=meta.bq||.5;
  const LC=document.createElement('canvas');LC.width=LC.height=1024;const lx=LC.getContext('2d');lx.fillStyle='#000';lx.fillRect(0,0,1024,1024);lx.fillStyle='rgba(255,255,255,.55)';
  const bmN=(isMob||safeMode)?1024:2048,BMc=document.createElement('canvas');BMc.width=BMc.height=bmN;const bmx=BMc.getContext('2d',{willReadFrequently:true});bmx.fillStyle='#fff';
  const P=[],Cc=[],Bb=[],Dd=[],Ix=[],Hh=[],Gg=[],Id=[],Mm=[];const v2=meta.bv==2;const BK=[0xe0588c,0xa7cf4c,0x3fb4ac,0xf2c943,0x5aa2dc,0xef8a3c,0x9b6cc4,0x6ccf9a],R=s=>{s=Math.sin(s*12.9898)*43758.5453;return s-Math.floor(s)};
  const pal=A.wall||0xe8e2d6;const LM=meta.lm||null;
  for(let b=0;b<cnt;b++){const nv=dv.getUint16(o,true),h=dv.getUint16(o+2,true)/10,mh=dv.getUint16(o+4,true)/10,fl=dv.getUint16(o+6,true);o+=8;let rw=null,bm=0;if(v2){rw=[dv.getUint8(o),dv.getUint8(o+1),dv.getUint8(o+2),dv.getUint8(o+3),dv.getUint8(o+4),dv.getUint8(o+5)];bm=dv.getUint8(o+6);o+=8}
   const pts=[];let sx=0,sz=0;for(let i=0;i<nv;i++){const x=dv.getInt16(o,true)*q,z=dv.getInt16(o+2,true)*q;o+=4;pts.push(new T.Vector2(x,z));sx+=x;sz+=z}
   sx/=nv;sz/=nv;let gmin=1e9;for(const p of pts)gmin=Math.min(gmin,ground(p.x,p.y));gmin=Math.max(gmin,0);
   const bid=R(b*1.31+.7),gS=Math.max(groundS(sx,sz),.5)*k*ex,y0=(gmin+mh)*k*ex,y1=(gmin+h)*k*ex,yb=mh>0?y0:gmin*k*ex-.0006;
   const rc=samp(sx,sz);let roof=C().setRGB(rc[0],rc[1],rc[2]).convertSRGBToLinear(),wall;
   if(rw){/* real colours from the data (Overture facade/roof colour and material where mapped, otherwise satellite roof and typed palettes) */wall=C().setRGB(rw[0]/255,rw[1]/255,rw[2]/255).convertSRGBToLinear();roof=C().setRGB(rw[3]/255,rw[4]/255,rw[5]/255).convertSRGBToLinear();bm=bm||1}
   else if(fl&1){wall=C(BK[Math.floor(R(b+.3)*BK.length)]).convertSRGBToLinear();roof=C(0xd9d6d0).convertSRGBToLinear()}
   else if(fl&2){wall=C(0xf4f2ee).convertSRGBToLinear();roof=C(0xeeeeea).convertSRGBToLinear()}
   else if(h>110){wall=C(R(b)<.5?0x9fb4c4:0xb8c4cc).convertSRGBToLinear().lerp(roof,.12)}
   else{wall=C(pal).convertSRGBToLinear().lerp(roof,.25);wall.multiplyScalar(.92+R(b)*.14)}
   /* round 7: landmarks in their real facade colours (meta.lm: x, z, radius, wall rgb, roof rgb, material), checked against named sources */
   if(LM)for(const l of LM)if((sx-l[0])**2+(sz-l[1])**2<l[2]*l[2]){wall=C().setRGB(l[3]/255,l[4]/255,l[5]/255).convertSRGBToLinear();roof=C().setRGB(l[6]/255,l[7]/255,l[8]/255).convertSRGBToLinear();bm=l[9];break}
   {const r=Math.max(1.2,Math.sqrt(Math.abs(T.ShapeUtils.area(pts)))/S*1024*.9);lx.fillRect((sx/S+.5)*1024-r/2,(sz/S+.5)*1024-r/2,r,r)}
   const d=Math.hypot(sx,sz)*k*.12+.15+R(b*1.7)*.25,base=P.length/3;
   bmx.beginPath();pts.forEach((p,i)=>{const X=(p.x/S+.5)*bmN,Y=(p.y/S+.5)*bmN;i?bmx.lineTo(X,Y):bmx.moveTo(X,Y)});bmx.fill();
   /* small houses get a hipped roof (inset polygon), coloured from the satellite photo */
   const area=Math.abs(T.ShapeUtils.area(pts));let top=pts,ye=y1;
   if(VV.roofs&&h<=14&&area>30&&area<500&&nv>=4&&nv<=10&&!(fl&2)){const sg=T.ShapeUtils.area(pts)>0?1:-1;let per=0;for(let i=0;i<nv;i++)per+=pts[i].distanceTo(pts[(i+1)%nv]);let dd=Math.min(1.5*area/per,7);
    for(let tr=0;tr<5;tr++){const ins=inset(pts,dd*sg);if(ins&&Math.sign(T.ShapeUtils.area(ins))==sg&&Math.abs(T.ShapeUtils.area(ins))<area*.6){top=ins;break}dd*=.75}
    if(top!==pts){const rh=clamp(Math.sqrt(area)*.22,1.4,3.2);ye=Math.max(yb+2.2*k*ex,y1-rh*k*ex)}}
   for(let i=0;i<nv;i++){const a=pts[i],c=pts[(i+1)%nv],vi=P.length/3;
    P.push(a.x*k,yb,a.y*k,c.x*k,yb,c.y*k,c.x*k,ye,c.y*k,a.x*k,ye,a.y*k);for(let t=0;t<4;t++){Cc.push(wall.r,wall.g,wall.b);Bb.push(yb);Gg.push(gS);Id.push(bid);Mm.push(bm);Dd.push(d);Hh.push(h)}Ix.push(vi,vi+1,vi+2,vi,vi+2,vi+3)}
   if(top!==pts){for(let i=0;i<nv;i++){const a=pts[i],c=pts[(i+1)%nv],ta=top[i],tc=top[(i+1)%nv],vi=P.length/3;
     P.push(a.x*k,ye,a.y*k,c.x*k,ye,c.y*k,tc.x*k,y1,tc.y*k,ta.x*k,y1,ta.y*k);for(let t=0;t<4;t++){const sh=1-.07*(i%2);Cc.push(roof.r*sh,roof.g*sh,roof.b*sh);Bb.push(yb);Gg.push(gS);Id.push(bid);Mm.push(bm);Dd.push(d);Hh.push(0)}Ix.push(vi,vi+1,vi+2,vi,vi+2,vi+3)}}
   const tris=T.ShapeUtils.triangulateShape(top,[]),rb=P.length/3;
   for(const p of top){P.push(p.x*k,y1,p.y*k);Cc.push(roof.r,roof.g,roof.b);Bb.push(yb);Gg.push(gS);Id.push(bid);Mm.push(bm);Dd.push(d);Hh.push(0)}
   for(const t of tris)Ix.push(rb+t[0],rb+t[1],rb+t[2]);nb++}
  const bg=new T.BufferGeometry();bg.setAttribute('position',new T.Float32BufferAttribute(P,3));bg.setAttribute('color',new T.Float32BufferAttribute(Cc,3));
  bg.setAttribute('aBase',new T.Float32BufferAttribute(Bb,1));bg.setAttribute('aH',new T.Float32BufferAttribute(Hh,1));bg.setAttribute('aG',new T.Float32BufferAttribute(Gg,1));bg.setAttribute('aId',new T.Float32BufferAttribute(Id,1));bg.setAttribute('aM',new T.Float32BufferAttribute(Mm,1));bg.setAttribute('aDelay',new T.Float32BufferAttribute(Dd,1));bg.setIndex(new T.Uint32BufferAttribute(new Uint32Array(Ix),1));bg.computeVertexNormals();
  {const bm2=mesh(bg,MAT.build);bm2.customDepthMaterial=DEPTHB;g.add(bm2)}
   {/* wall coordinates for the toy looks: position along each wall (0..1) and the wall's length in metres; roofs get -1 and their building's height */const Ww=new Float32Array(Hh.length*2);let hc=0;for(let v=0;v<Hh.length;){if(Hh[v]>0&&v+3<Hh.length){const l=Math.hypot(P[v*3+3]-P[v*3],P[v*3+5]-P[v*3+2])/k;hc=Hh[v];Ww.set([0,l,1,l,1,l,0,l],v*2);v+=4}else{Ww[v*2]=-1;Ww[v*2+1]=hc;v++}}bg.setAttribute('aW',new T.Float32BufferAttribute(Ww,2))}
   {/* Wine look: the towers become bottles. A shoulder, neck, foil capsule and cork are added on top of each tall building, shown only in the Wine look */
    const prof=[[1,0],[.99,.1],[.9,.34],[.68,.6],[.46,.8],[.38,.95],[.37,1.5],[.38,1.53],[.43,1.56],[.43,1.97],[.38,2],[0,2.02]].map(p=>new T.Vector2(p[0],p[1])),lat=new T.LatheGeometry(prof,14).toNonIndexed(),lp=lat.attributes.position,lnn=lat.attributes.normal,nL=lp.count;
    const cp=[],cn=[],cb=[],cgg=[],ci=[],cd=[],cr=[];
    for(let v=0;v<Hh.length;){if(!(Hh[v]>0)){v++;continue}const h0=Hh[v],b0=Bb[v],at=v;let e=v,sx=0,sz=0,m=0;while(e<Hh.length&&Hh[e]==h0&&Bb[e]==b0){sx+=P[e*3]+P[e*3+3];sz+=P[e*3+2]+P[e*3+5];m+=2;e+=4}v=e;
     if(h0<45||m<6)continue;sx/=m;sz/=m;let ri=1e9;for(let s=at;s<e;s+=4){const ax=P[s*3],az=P[s*3+2],dx=P[s*3+3]-ax,dz=P[s*3+5]-az,l=Math.hypot(dx,dz)||1;ri=Math.min(ri,Math.abs((sx-ax)*dz-(sz-az)*dx)/l)}
     const top=P[at*3+7],rb=Math.min(ri*.94,(top-b0)*.14);if(rb/k<2.5)continue;
     for(let i=0;i<nL;i++){cp.push(sx+lp.getX(i)*rb,top+lp.getY(i)*rb*1.2,sz+lp.getZ(i)*rb);cn.push(lnn.getX(i),lnn.getY(i),lnn.getZ(i));cb.push(b0);cgg.push(Gg[at]);ci.push(Id[at]);cd.push(Dd[at]+.08);cr.push(lp.getY(i)/2.02)}}
    lat.dispose();
    if(cp.length){const cgm=new T.BufferGeometry(),F=(a,n)=>new T.Float32BufferAttribute(a,n);cgm.setAttribute('position',F(cp,3));cgm.setAttribute('normal',F(cn,3));cgm.setAttribute('aBase',F(cb,1));cgm.setAttribute('aG',F(cgg,1));cgm.setAttribute('aId',F(ci,1));cgm.setAttribute('aDelay',F(cd,1));cgm.setAttribute('aCr',F(cr,1));cgm.setAttribute('aH',F(new Float32Array(cb.length),1));
     const cmh=mesh(cgm,MAT.crown);cmh.customDepthMaterial=DEPTHB;cmh.visible=false;g.add(cmh);ctxTicks.push(()=>{cmh.visible=U.uWine.value>.5})}}
  /* trees: planted where the satellite photo shows green canopy (not on roofs, not on steep slopes) */
  if(S<=10000&&VV.trees!==false){const bm=bmx.getImageData(0,0,bmN,bmN).data,step=S<=4000?6:S<=7000?8:10,N=Math.floor(S/step),mats=[],cols=[],dl=[],M4=new T.Matrix4(),q4=new T.Quaternion(),cap=(isMob||safeMode)?Math.min(VV.maxTrees||26000,10000):(VV.maxTrees||26000),crScale=(isMob||safeMode)?1.15:1;let cntT=0;
   for(let a=0;a<N&&cntT<cap;a++)for(let b2=0;b2<N&&cntT<cap;b2++){const x=(b2+R(a*7.1+b2)*.9)*step-S/2,z=(a+R(b2*3.3+a)*.9)*step-S/2;if(x*x+z*z>(S*.49)**2)continue;
    const ii=(clamp(Math.floor((z/S+.5)*iw),0,iw-1)*iw+clamp(Math.floor((x/S+.5)*iw),0,iw-1))*4,r=px[ii]/255,gg=px[ii+1]/255,bb=px[ii+2]/255,exg=2*gg-r-bb;
    if(exg<.07||gg>.62||gg<.09)continue;if(R(a*1.37+b2*2.11)>clamp((exg-.05)*7,0,.85))continue;
    if(bm[((Math.floor((z/S+.5)*bmN))*bmN+Math.floor((x/S+.5)*bmN))*4]>0)continue;
    const gy=ground(x,z);if(gy<1||Math.abs(ground(x+8,z)-gy)>7||Math.abs(ground(x,z+8)-gy)>7)continue;
    const th=4+R(a+b2*.37)*8,cr=(1.6+R(b2+a*.71)*2.4)*crScale;M4.compose(new V3(x*k,gy*k*ex,z*k),q4.setFromEuler(new T.Euler(0,R(a*b2)*6,0)),new V3(cr*k,th*k*ex,cr*k));mats.push(M4.clone());
    const c=C().setRGB(r*.8,gg*.85,bb*.7).convertSRGBToLinear();cols.push(c);dl.push(Math.hypot(x,z)*k*.12+.25+R(a+b2)*.3);cntT++}
   if(cntT){const im=new T.InstancedMesh(TREE,MAT.tree,cntT);mats.forEach((m4,i)=>{im.setMatrixAt(i,m4);im.setColorAt(i,cols[i])});
    im.geometry=TREE.clone();im.geometry.setAttribute('aBase',new T.InstancedBufferAttribute(new Float32Array(cntT),1));im.geometry.setAttribute('aDelay',new T.InstancedBufferAttribute(new Float32Array(dl),1));
    im.castShadow=im.receiveShadow=true;im.customDepthMaterial=DEPTH;im.frustumCulled=false;g.add(im)}}
  BMc.width=BMc.height=0;
  const L2=document.createElement('canvas');L2.width=L2.height=1024;const l2=L2.getContext('2d');l2.filter='blur(1.5px)';l2.drawImage(LC,0,0);LC.width=LC.height=0;lights=new T.CanvasTexture(L2)}
 /* hand-modelled landmarks */
 const ctx={k,ex,S,ground,g,meta,ticks:ctxTicks};
 for(const m of meta.models||[])if(MODELS[m.type]){try{MODELS[m.type](m,ctx)}catch(e){console.warn(m.type,e)}}
 const marks=(meta.marks||[]).map(m=>({...m,gy:(m.g||0)*k*ex,p:[m.x*k,(m.g||0)*k*ex+(m.k=='peak'?.012:.02)+(m.lift||0)*k,m.z*k]}));
 return cache[id]={meta,g,tex,mask,lights,deep,wl,k,ex,marks,ground,ticks:ctx.ticks,maxY:meta.maxh*k*ex,sea:seaA,n,S,imgS}}

/* ---------- landmark models, sized from published dimensions ---------- */
const at=(ctx,m,yoff=0,peak=0)=>{let gy=ctx.ground(m.x,m.z);if(peak)for(let a=0;a<8;a++)gy=Math.max(gy,ctx.ground(m.x+Math.cos(a)*peak,m.z+Math.sin(a)*peak));return gy};
function place(ctx,m,grp,gy,ry=0){const k=ctx.k;grp.scale.setScalar(k);grp.position.set(m.x*k,gy*k*ctx.ex,m.z*k);grp.rotation.y=ry;ctx.g.add(grp);return grp}
function stripeTex(){const c=document.createElement('canvas');c.width=64;c.height=256;const x=c.getContext('2d');x.fillStyle='#f4f1ea';x.fillRect(0,0,64,256);x.fillStyle='#c8242c';
 for(let i=-4;i<12;i++){x.beginPath();x.moveTo(0,i*32);x.lineTo(64,i*32-48);x.lineTo(64,i*32-30);x.lineTo(0,i*32+18);x.fill()}const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;return t}
function beam(ctx,len,y,col=0xfff1c8){/* rotating lighthouse beam, visible at night */
 const g=new T.ConeGeometry(len*.08,len,24,1,true).translate(0,-len/2,0).rotateZ(PI/2);
 const m=new T.Mesh(g,new T.ShaderMaterial({uniforms:{uN:U.uNight,uRev:U.uReveal,uC:{value:C(col)}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
  vertexShader:`varying float vT;varying vec3 vW;void main(){vT=position.x;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:`uniform float uN,uRev;uniform vec3 uC;varying float vT;varying vec3 vW;void main(){if(length(vW.xz)>2.985||vW.y>uRev)discard;gl_FragColor=vec4(uC,smoothstep(.45,1.,uN)*.22*smoothstep(.03,.25,length(vW-cameraPosition))*exp(-vT*${(3/len).toFixed(5)}));}`}));
 m.position.y=y;m.frustumCulled=false;return m}
const MODELS={
 /* Table Mountain Aerial Cableway: lower station 363 m, upper station 1,067 m, ~1.2 km of cable; Rotair cabin (rotating floor) */
 cable(m,ctx){const k=ctx.k,g1=at(ctx,m),g2=at(ctx,{x:m.x2,z:m.z2},0,25),grp=new T.Group();
  const A=new V3(m.x,g1+12,m.z),B=new V3(m.x2,g2+14,m.z2);const kit=new Kit(0,1.2);
  const ry=Math.atan2(B.x-A.x,B.z-A.z);
  kit.add('matte',BOX,0x8d8a84,Mx(A.x,g1,A.z,ry,22,12,16)).add('matte',BOX,0xb9b3a8,Mx(B.x,g2,B.z,ry,26,14,20));
  const pts=[];for(let i=0;i<=40;i++){const t=i/40,p=A.clone().lerp(B,t);p.y-=Math.sin(PI*t)*28;pts.push(p)}
  const curve=new T.CatmullRomCurve3(pts);
  for(const off of[-3,3]){const c2=new T.CatmullRomCurve3(pts.map(p=>p.clone().add(new V3(Math.cos(ry)*off,0,-Math.sin(ry)*off))));kit.add('metal',new T.TubeGeometry(c2,80,.9,4,false),0x2a2a2a)}
  const grp2=kit.build();grp2.scale.setScalar(k);grp2.position.y=0;ctx.g.add(grp2);
  grp2.position.set(0,0,0);grp2.children.forEach(c=>{c.geometry.scale(k,k*ctx.ex,k);c.geometry.attributes.aBase.array.fill(g1*k*ctx.ex)});grp2.scale.setScalar(1);
  /* cabin: real Rotair cabin is ~4.6 m tall and ~8 m wide; drawn 3x larger so it reads at this scale */
  const cab=new Kit(0,1.4);cab.add('matte',CYL,0xd8261c,Mx(0,-14,0,0,8,1.4,8)).add('glass',CYL,0x9fc6d8,Mx(0,-12.6,0,0,7.6,3,7.6)).add('matte',CYL,0xe8e6e0,Mx(0,-9.6,0,0,8.2,1.2,8.2)).add('metal',BOX,0x333333,Mx(0,-8.4,0,0,.8,8.4,.8));
  const cg=cab.build();cg.scale.setScalar(k*3);ctx.g.add(cg);
  ctx.ticks.push(t=>{const s=(Math.sin(t*.09)*.5+.5);const p=curve.getPoint(s);cg.position.set(p.x*k,p.y*k*ctx.ex,p.z*k);cg.rotation.y=t*.4})},
 /* Green Point Lighthouse, 1824: square 16 m tower with red-and-white diagonal bands rising from a one-storey keeper's house */
 gp_light(m,ctx){const gy=at(ctx,m),kit=new Kit(gy*ctx.k*ctx.ex,1);
  kit.add('matte',BOX,0xf1eee6,Mx(0,0,4,0,14,4.2,8)).add('matte',BOX,0x6d6a66,Mx(0,4.2,4,0,14.4,.4,8.4));
  kit.add('glass',CYL,0x99b7c6,Mx(0,16,0,0,3,2.4,3)).add('matte',SPH,0x2c2c2c,Mx(0,18.4,0,0,3.2,2,3.2)).add('matte',BOX,0x333333,Mx(0,15.6,0,0,5.2,.4,5.2));
  const grp=kit.build();
  const tw=new T.Mesh(prep(new T.BoxGeometry(4.4,15.6,4.4).translate(0,7.8,0),0xffffff,gy*ctx.k*ctx.ex,1),patch(new T.MeshStandardMaterial({map:stripeTex(),vertexColors:true,roughness:.7}),{SNAP:''}));
  tw.castShadow=tw.receiveShadow=true;tw.customDepthMaterial=DEPTH;tw.frustumCulled=false;grp.add(tw);
  const lamp=new T.Mesh(prep(new T.SphereGeometry(1.1,10,8).translate(0,17,0),0xfff4d0,gy*ctx.k*ctx.ex,1),MAT.glow);grp.add(lamp);
  const bm=beam(ctx,520,17);grp.add(bm);ctx.ticks.push(t=>bm.rotation.y=t*.9);
  place(ctx,m,grp,gy)},
 /* Cape Point: old lighthouse (1860) – white round cast-iron tower about 9 m; new lighthouse (1919) – 9 m square unpainted stone tower with a white lantern */
 lighthouse(m,ctx){const gy=at(ctx,m,0,6),kit=new Kit(gy*ctx.k*ctx.ex,1);
  if(m.v=='old'){kit.add('matte',CYL,0xf2f0ea,Mx(0,0,0,0,4.4,9,4.4)).add('matte',CYL,0x2f2f2f,Mx(0,9,0,0,5.6,.35,5.6)).add('glass',CYL,0xa9c3cf,Mx(0,9.35,0,0,3.2,2.4,3.2)).add('matte',SPH,0xe9e7e2,Mx(0,11.7,0,0,3.4,2,3.4));}
  else{kit.add('matte',BOX,0x9b8f7e,Mx(0,0,0,0,4.2,9,4.2)).add('matte',BOX,0xeeeeea,Mx(0,9,0,0,5.4,.35,5.4)).add('glass',CYL,0xb9d2dc,Mx(0,9.35,0,0,3,2.6,3)).add('matte',SPH,0xf2f2ee,Mx(0,11.9,0,0,3.2,2,3.2))}
  const grp=kit.build();
  if(m.v=='new'){grp.add(new T.Mesh(prep(new T.SphereGeometry(1,10,8).translate(0,10.6,0),0xfff4d0,gy*ctx.k*ctx.ex,1),MAT.glow));const bm=beam(ctx,900,10.6);grp.add(bm);ctx.ticks.push(t=>bm.rotation.y=-t*.7)}
  place(ctx,m,grp,gy)},
 /* Huguenot Monument, Franschhoek (1948): three arches for the Trinity under the sun of righteousness and a cross, the figure of Religious Freedom in front, a reflecting pool and a semicircular colonnade.
    Published sources give no dimensions, so proportions follow photographs and the overall height (~12 m) is approximate. */
 huguenot(m,ctx){const gy=at(ctx,m),kit=new Kit(gy*ctx.k*ctx.ex,1.1),W=0xf3f1ea;
  kit.add('matte',BOX,0xd9d4c8,Mx(0,0,0,0,26,.8,16));
  for(const [x,w,h] of[[-3.4,3,9.5],[0,3.4,11],[3.4,3,9.5]]){
   kit.add('matte',BOX,W,Mx(x-w/2+.35,.8,0,0,.7,h-w/2,1.2)).add('matte',BOX,W,Mx(x+w/2-.35,.8,0,0,.7,h-w/2,1.2));
   const arc=new T.TorusGeometry(w/2-.35,.36,6,16,PI).scale(1,1,1.6);kit.add('matte',arc,W,Mx(x,.8+h-w/2,0))}
  kit.add('matte',new T.TorusGeometry(1.1,.22,8,28),0xf6f4ee,Mx(0,13.2,0)).add('matte',BOX,0xf6f4ee,Mx(0,14.2,0,0,.35,2.6,.35)).add('matte',BOX,0xf6f4ee,Mx(0,15.6,0,0,1.6,.35,.35));
  kit.add('matte',BOX,0xe6e2d8,Mx(0,.8,4.2,0,2.4,1.6,2.4)).add('matte',new T.ConeGeometry(.55,2.6,10).translate(0,1.3,0),0xf8f6f0,Mx(0,2.4,4.2)).add('matte',new T.SphereGeometry(.32,10,8),0xf8f6f0,Mx(0,5.25,4.2));
  const col=new T.CylinderGeometry(.22,.22,4.5,8).translate(0,2.25,0);
  for(let i=0;i<=14;i++){const a=PI*(i/14);kit.add('matte',col,W,Mx(Math.cos(a)*11,.8,-Math.sin(a)*8-1))}
  kit.add('matte',new T.TorusGeometry(10,.4,4,40,PI).rotateX(PI/2).scale(1.1,1,.8),W,Mx(0,5.3,-1,0,1,1,1));
  kit.add('glass',BOX,0x4c7f96,Mx(0,.02,11,0,9,.3,7));
  const grp=kit.build();const ry=Math.atan2(-1,-.9);place(ctx,m,grp,gy,ry)},
 /* Burj Al Arab (1999): V-shaped plan taken from the mapped footprint, the sail curving up to the mast; occupied top ~198 m, helipad 210 m,
    Al Muntaha cantilevered 27 m either side of the mast at ~200 m, mast top 321 m. The sail curve is approximate. */
 baa(m,ctx){const P=m.xz.map(([x,z])=>new T.Vector2(x-m.x,z-m.z)),ap=P[0],t1=P[1],t2=P[2],mid=P[3].clone().add(P[4]).multiplyScalar(.5);
  const ctl=mid.clone().multiplyScalar(2).sub(t1.clone().add(t2).multiplyScalar(.5)),out=[ap];
  for(let i=0;i<=14;i++){const t=i/14,a=t1.clone().multiplyScalar((1-t)*(1-t)).add(ctl.clone().multiplyScalar(2*t*(1-t))).add(t2.clone().multiplyScalar(t*t));out.push(a)}
  const gy=Math.max(at(ctx,m),3),NS=28,H=200,pos=[],idx=[],nv=out.length;
  for(let j=0;j<=NS;j++){const h=H*j/NS,sc=Math.max(.06,Math.sqrt(1-Math.pow(h/(H*1.04),2.2)));for(const p of out){const q=ap.clone().add(p.clone().sub(ap).multiplyScalar(sc));pos.push(q.x,h,q.y)}}
  for(let j=0;j<NS;j++)for(let i=0;i<nv;i++){const a=j*nv+i,b=j*nv+(i+1)%nv,c=a+nv,d=b+nv;idx.push(a,b,d,a,d,c)}
  const top=pos.length/3;for(const p of out){const q=ap.clone().add(p.clone().sub(ap).multiplyScalar(.06));pos.push(q.x,H,q.y)}
  for(let i=1;i<nv-1;i++)idx.push(top,top+i,top+i+1);
  let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();g=g.toNonIndexed();g.computeVertexNormals();
  const kit=new Kit(gy*ctx.k*ctx.ex,1.3);kit.add('matte',g,0xf3f2ee);
  const dir=ap.clone().sub(mid).normalize(),per=new T.Vector2(-dir.y,dir.x);
  kit.add('metal',new T.CylinderGeometry(1.2,4.5,321,10).translate(0,160.5,0),0xe8e8e8,Mx(ap.x,0,ap.y));
  const ry=Math.atan2(per.x,per.y);
  kit.add('glass',new T.CapsuleGeometry?new T.CapsuleGeometry(5.5,54,4,12).rotateZ(PI/2):new T.CylinderGeometry(5.5,5.5,60,12).rotateZ(PI/2),0x6f8796,Mx(ap.x,200,ap.y,ry+PI/2));
  kit.add('matte',new T.CylinderGeometry(12,12,1.2,28),0xdedcd6,Mx(ap.x+dir.x*16,210,ap.y+dir.y*16));
  const grp=kit.build();place(ctx,m,grp,gy)},
 /* Museum of the Future (2022): a 77 m stainless-steel torus standing on a green mound; the ring's long axis follows the mapped footprint */
 motf(m,ctx){const [a,b]=m.xz,ax=new V3(b[0]-a[0],0,b[1]-a[1]),L=ax.length(),c=new V3((a[0]+b[0])/2-m.x,0,(a[1]+b[1])/2-m.z);ax.normalize();
  const gy=at(ctx,{x:(a[0]+b[0])/2,z:(a[1]+b[1])/2}),A=L/2-9,B=77/2-9,pos=[],idx=[],NU=72,NV=14,side=new V3(-ax.z,0,ax.x);
  for(let i=0;i<=NU;i++){const u=i/NU*PI*2,cu=new V3().addScaledVector(ax,Math.cos(u)*A).add(new V3(0,B+Math.sin(u)*B+9,0)),nrm=new V3().addScaledVector(ax,Math.cos(u)/A).add(new V3(0,Math.sin(u)/B,0)).normalize();
   const th=9+5*Math.abs(Math.sin(u));
   for(let j=0;j<=NV;j++){const v=j/NV*PI*2,p=cu.clone().addScaledVector(nrm,Math.cos(v)*th).addScaledVector(side,Math.sin(v)*15);pos.push(p.x+c.x,p.y,p.z+c.z)}}
  for(let i=0;i<NU;i++)for(let j=0;j<NV;j++){const a1=i*(NV+1)+j,b1=a1+NV+1;idx.push(a1,b1,a1+1,b1,b1+1,a1+1)}
  let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
  const kit=new Kit(gy*ctx.k*ctx.ex,1.2);kit.add('metal',g,0xd7dade);
  kit.add('matte',new T.SphereGeometry(1,24,10,0,PI*2,0,PI/2).scale(L*.62,10,28),0x5f8f45,Mx(c.x,-1,c.z,Math.atan2(ax.x,ax.z)+PI/2));
  const grp=kit.build();place(ctx,m,grp,gy)},
 /* Abu Dhabi landmarks, sized from published dimensions; footprints come from Overture, these add the shapes footprints can't carry */
 /* Sheikh Zayed Grand Mosque (2007): main dome 32.8 m across with its top at about 85 m, two 65 m domes beside it, 82 domes in all, four 107 m minarets at the corners of the courtyard */
 mosque(m,ctx){const gy=Math.max(at(ctx,m),1),kit=new Kit(gy*ctx.k*ctx.ex,1.25),W=0xf6f5f0,GO=0xd8b45a,roof=24;
  const onion=(r,h)=>{const pts=[];for(let i=0;i<=24;i++){const t=i/24,y=t*h,rr=r*Math.sin(Math.min(PI,(t*.92+.04)*PI))*(1+.18*Math.sin(t*PI*.9))*(1-Math.pow(t,6));pts.push(new T.Vector2(Math.max(.01,rr),y))}return new T.LatheGeometry(pts,36)};
  const dome=(x,z,r,drum,h,fin)=>{kit.add('matte',new T.CylinderGeometry(r*1.02,r*1.06,drum,36).translate(0,roof+drum/2,0),W,Mx(x,0,z));kit.add('matte',onion(r,h),W,Mx(x,roof+drum,z));
   if(fin){kit.add('metal',new T.CylinderGeometry(.25,r*.06,fin,8).translate(0,fin/2,0),GO,Mx(x,roof+drum+h-1,z));kit.add('metal',new T.SphereGeometry(r*.06,10,8),GO,Mx(x,roof+drum+h+fin*.35,z))}};
  kit.add('matte',new T.BoxGeometry(70,roof,190).translate(0,roof/2,0),W);
  dome(0,0,16.4,20,33,8);dome(0,46,12,12,23,6);dome(0,-46,12,12,23,6);
  for(const z of[-82,-68,68,82])dome(0,z,6,4,10,3);
  /* arcades around the courtyard, a small dome over each bay */
  const cx0=35,cx1=205,cz=82;kit.add('matte',new T.BoxGeometry(cx1-cx0,12,10).translate((cx0+cx1)/2,6,cz),W).add('matte',new T.BoxGeometry(cx1-cx0,12,10).translate((cx0+cx1)/2,6,-cz),W).add('matte',new T.BoxGeometry(10,12,2*cz+10).translate(cx1,6,0),W);
  for(let x=cx0+8;x<cx1;x+=12){for(const z of[-cz,cz])kit.add('matte',onion(3.6,6),W,Mx(x,12,z))}for(let z=-cz+10;z<cz;z+=12)kit.add('matte',onion(3.6,6),W,Mx(cx1,12,z));
  /* courtyard: white marble with a flower pattern, and the reflecting pools along the arcades */
  kit.add('matte',new T.BoxGeometry(cx1-cx0-10,.6,2*cz-10).translate((cx0+cx1)/2,.3,0),0xf1efe8);
  for(let i=0;i<6;i++)kit.add('matte',new T.CylinderGeometry(9-i*.8,9-i*.8,.7,24),i%2?0x6f9a62:0xe3c36f,Mx(cx0+30+i*22,0,i%2?28:-28));
  for(const z of[-cz-14,cz+14])kit.add('glass',new T.BoxGeometry(cx1-cx0+30,.5,12).translate((cx0+cx1)/2,.25,z),0x1f4f7a);
  /* minarets: square base, three octagonal stages with balconies, gold crescent finial */
  for(const [x,z] of[[cx0-4,-cz-6],[cx0-4,cz+6],[cx1+6,-cz-6],[cx1+6,cz+6]]){kit.add('matte',new T.BoxGeometry(10,30,10).translate(0,15,0),W,Mx(x,0,z));
   kit.add('matte',new T.CylinderGeometry(3.6,4.2,40,8).translate(0,50,0),W,Mx(x,0,z)).add('matte',new T.CylinderGeometry(5.2,5.2,1.6,8).translate(0,70,0),W,Mx(x,0,z));
   kit.add('matte',new T.CylinderGeometry(3,3.4,22,8).translate(0,82,0),W,Mx(x,0,z)).add('matte',new T.CylinderGeometry(4.4,4.4,1.4,8).translate(0,93,0),W,Mx(x,0,z));
   kit.add('matte',onion(3,8),W,Mx(x,94,z)).add('metal',new T.CylinderGeometry(.18,.5,6,6).translate(0,3,0),GO,Mx(x,101,z))}
  const grp=kit.build();place(ctx,m,grp,gy,m.ry||0)},
 /* Louvre Abu Dhabi (2017): a 180 m dome of eight layers of star-shaped lattice, resting on four hidden piers, its top about 36 m up */
 louvre(m,ctx){const gy=Math.max(at(ctx,m),1),kit=new Kit(gy*ctx.k*ctx.ex,1.2),R0=90,sag=11,R=(R0*R0+sag*sag)/(2*sag),th=Math.asin(R0/R),top=36;
  const cap=(rr,y,col,kind,seg=96)=>kit.add(kind,new T.SphereGeometry(R,seg,10,0,PI*2,0,th).scale(rr/R0,1,rr/R0).translate(0,y-R,0),col);
  cap(R0,top,0xc9ccce,'metal');cap(R0-.8,top-1.6,0xe7e8e6,'matte');
  /* the lattice: rings and spokes standing proud of the cap, so the pattern catches the sun */
  for(let i=1;i<=9;i++){const r=i*R0/9.4,y=top-(R-Math.sqrt(R*R-r*r));kit.add('metal',new T.TorusGeometry(r,.45,4,96).rotateX(PI/2),0xa9adb0,Mx(0,y+.4,0))}
  for(let i=0;i<48;i++){const a=i/48*PI*2,pts=[];for(let j=0;j<=10;j++){const r=j/10*R0,y=top-(R-Math.sqrt(R*R-r*r))+.45;pts.push(new V3(Math.cos(a+j*.06)*r,y,Math.sin(a+j*.06)*r))}
   kit.add('metal',new T.TubeGeometry(new T.CatmullRomCurve3(pts),10,.35,3),0xa9adb0)}
  for(const [x,z] of[[60,0],[-60,0],[0,60],[0,-60]])kit.add('matte',new T.BoxGeometry(6,top-6,22).translate(0,(top-6)/2,0),0xe7e6e1,Mx(x,0,z,Math.atan2(x,z)));
  kit.add('glass',new T.CircleGeometry(R0+28,64).rotateX(-PI/2).translate(0,.35,0),0x2f6f86);
  const grp=kit.build();place(ctx,m,grp,gy)},
 /* palace domes (Emirates Palace's 60 m main dome, Qasr Al Watan's 37 m dome) */
 dome(m,ctx){const gy=Math.max(at(ctx,m),1),kit=new Kit(gy*ctx.k*ctx.ex,1.2),r=m.r||18,y=m.y||30;
  kit.add('matte',new T.CylinderGeometry(r*1.04,r*1.1,8,40).translate(0,y+4,0),m.col||0xf0eee8);
  kit.add('matte',new T.SphereGeometry(r,40,16,0,PI*2,0,PI/2).scale(1,1.12,1).translate(0,y+8,0),m.col||0xf0eee8);
  if(m.fin){kit.add('metal',new T.CylinderGeometry(.4,r*.08,r*.5,10).translate(0,y+8+r*1.12+r*.2,0),0xd8b45a);kit.add('metal',new T.SphereGeometry(r*.09,12,8),0xd8b45a,Mx(0,y+8+r*1.12+r*.5,0))}
  const grp=kit.build();place(ctx,m,grp,gy)},
 /* W Abu Dhabi – Yas Island (2009): a 217 m steel-and-glass gridshell veil arching over the hotel and the track */
 gridshell(m,ctx){const gy=Math.max(at(ctx,m),1),kit=new Kit(gy*ctx.k*ctx.ex,1.3),L=217,pos=[],idx=[],NU=60,NV=24;
  for(let i=0;i<=NU;i++){const u=i/NU,x=(u-.5)*L;for(let j=0;j<=NV;j++){const v=j/NV,a=v*PI,w=58+14*Math.sin(u*PI),hgt=38+8*Math.sin(u*PI*2.1);
    pos.push(x,Math.sin(a)*hgt+4*Math.sin(u*PI*3+v*4),Math.cos(a)*w)}}
  for(let i=0;i<NU;i++)for(let j=0;j<NV;j++){const a1=i*(NV+1)+j,b1=a1+NV+1;idx.push(a1,b1,a1+1,b1,b1+1,a1+1)}
  let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
  kit.add('glass',g,0xbfd2dc);const grp=kit.build();place(ctx,m,grp,gy,m.ry||-.35)},
 /* Ain Dubai (2021): about 250 m tall, four legs of ~126 m, 48 cabins; the wheel turns slowly. Rim diameter here ~236 m (sources disagree). */
 wheel(m,ctx){const gy=Math.max(at(ctx,m),2),hub=130,R=118,kit=new Kit(gy*ctx.k*ctx.ex,1.3),ry=m.ry||0;
  for(const s of[-1,1])for(const f of[-1,1]){const foot=new V3(f*55,0,s*38),top=new V3(0,hub,s*6),d=top.clone().sub(foot),len=d.length();
   const leg=new T.CylinderGeometry(3,3.6,len,10).translate(0,len/2,0);const q=new T.Quaternion().setFromUnitVectors(new V3(0,1,0),d.normalize());kit.add('metal',leg,0xe9e9e9,new T.Matrix4().compose(foot,q,new V3(1,1,1)))}
  const grp=kit.build();const wk=new Kit(gy*ctx.k*ctx.ex,1.5);
  wk.add('metal',new T.TorusGeometry(R,2.6,8,120),0xf0f0f0).add('metal',new T.TorusGeometry(R-9,1.2,6,120),0xdddddd).add('metal',new T.CylinderGeometry(9,9,14,20).rotateX(PI/2),0xcfcfcf);
  for(let i=0;i<32;i++){const a=i/32*PI*2,sp=new T.CylinderGeometry(.35,.35,R,4).translate(0,R/2,0).rotateZ(a);wk.add('metal',sp,0xbbbbbb,Mx(0,0,(i%2?1:-1)*5))}
  for(let i=0;i<48;i++){const a=i/48*PI*2;wk.add('glass',new T.SphereGeometry(4.2,10,8).scale(1.5,1,1),0x9fb8c6,Mx(Math.cos(a)*(R+5),Math.sin(a)*(R+5),0))}
  const wg=wk.build();wg.position.y=hub;const piv=new T.Group();piv.add(wg);grp.add(piv);
  ctx.ticks.push(t=>wg.rotation.z=t*2*PI/(38*60));place(ctx,m,grp,gy,ry)},
 /* African penguin colony on Boulders Beach: stylized colony clustered among coastal boulders (scaled for visibility) */
 penguins(m,ctx){const gy=Math.max(at(ctx,m),1),grp=new T.Group(),bM=new T.MeshStandardMaterial({color:0x171b22,roughness:.75}),wM=new T.MeshStandardMaterial({color:0xf3f1ec,roughness:.85}),oM=new T.MeshStandardMaterial({color:0xe58a3c,roughness:.6});
  const bodyG=new T.CylinderGeometry(1.1,1.45,4.2,8).translate(0,2.1,0),bellyG=new T.SphereGeometry(1.08,8,6).scale(.85,1.45,.7).translate(0,2.0,.45),headG=new T.SphereGeometry(1.0,8,6).translate(0,4.55,0),beakG=new T.ConeGeometry(.38,1.15,5).rotateX(PI/2).translate(0,4.5,1.15);
  const R=s=>{s=Math.sin(s*91.7+13.3)*43758.5453;return s-Math.floor(s)};const birds=[];
  for(let i=0;i<18;i++){const pg=new T.Group(),a=R(i*3.1)*PI*2,r=6+R(i*7.3)*34;
   pg.add(new T.Mesh(bodyG,bM),new T.Mesh(bellyG,wM),new T.Mesh(headG,bM),new T.Mesh(beakG,oM));
   const sc=.75+R(i*5.9)*.45;pg.scale.setScalar(sc);pg.position.set(Math.cos(a)*r,0,Math.sin(a)*r);pg.rotation.y=R(i*11.1)*PI*2;
   pg.userData={ph:R(i*2.7)*PI*2,sp:2.2+R(i*4.3)*1.6,y0:pg.rotation.y};grp.add(pg);birds.push(pg)}
  grp.scale.setScalar(ctx.k);grp.position.set(m.x*ctx.k,gy*ctx.k*ctx.ex,m.z*ctx.k);ctx.g.add(grp);
  ctx.ticks.push(t=>{for(const b of birds){const u=b.userData;b.rotation.z=Math.sin(t*u.sp+u.ph)*.14;b.rotation.y=u.y0+Math.sin(t*.4+u.ph)*.35}})},
};

/* ---------- camera + controls ---------- */
const des={az:.4,el:.55,dist:8,tgt:new V3(0,.5,0)},cam_={az:.4,el:.2,dist:14,tgt:new V3(0,.5,0)};
let fit=8,idle=99,focused=-1;/* after a touch the model stops turning by itself, so labels stay where the finger expects them */let stillT=0;addEventListener('pointerdown',e=>{if(e.pointerType!='mouse')stillT=1},true);const vo={x:0,y:0,set:0};if(A.debug)window._des=des;
function resize(){const w=innerWidth,h=innerHeight;cam.aspect=w/h;cam.updateProjectionMatrix();renderer.setSize(w,h,false);if(comp){comp.setPixelRatio(PR);comp.setSize(w,h)}
 checkFold()}
function fitNow(){const vf=cam.fov*PI/360,hf=Math.atan(Math.tan(vf)*cam.aspect);const ve=act&&act.el0!==undefined?act.el0:des.el,vk=.42+.58*Math.sin(clamp(ve,.2,1.4));fit=Math.max(3.45/(Math.tan(hf)*(Z.fw||1)),2.7*vk/(Math.tan(vf)*(Z.free||1)));if(focused<0)des.dist=fit}
const ptr=new Map();let pin0=0,dist0=0;
cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);ptr.set(e.pointerId,{x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY});idle=0;if(ptr.size==2){const[a,b]=[...ptr.values()];pin0=Math.hypot(a.x-b.x,a.y-b.y);dist0=des.dist}});
cv.addEventListener('pointermove',e=>{const p=ptr.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;idle=0;
 if(ptr.size==1){if(Math.abs(p.x-p.sx)+Math.abs(p.y-p.sy)>30)seen('orbit');if(e.shiftKey||e.buttons==2){pan(dx,dy)}else if(H.on&&!H.orbit){H.drag=1;H.tx=clamp((p.x-p.sx)/innerWidth*3.2,-1,1);H.ty=clamp(-(p.y-p.sy)/innerHeight*3.2,-1,1)}else{des.az-=dx*.006;des.el=clamp(des.el+dy*.004,.08,1.4)}}
 else if(ptr.size==2){seen('zoom');const[a,b]=[...ptr.values()];des.dist=clamp(dist0*pin0/Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),.018,18);pan(dx/2,dy/2)}});
function pan(dx,dy){const s=des.dist*.0016,c=Math.cos(des.az),sn=Math.sin(des.az);des.tgt.x-=(dx*c-dy*sn)*s;des.tgt.z-=(-dx*sn-dy*c)*s;const r=Math.hypot(des.tgt.x,des.tgt.z);if(r>2.8){des.tgt.x*=2.8/r;des.tgt.z*=2.8/r}}
cv.addEventListener('contextmenu',e=>e.preventDefault());
const up=e=>{ptr.delete(e.pointerId);if(H.drag){H.drag=0;H.tx=H.ty=0}};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
cv.addEventListener('wheel',e=>{e.preventDefault();idle=0;seen('zoom');des.dist=clamp(des.dist*(1+e.deltaY*.0012),.018,18)},{passive:false});
/* ---------- hologram: head-coupled off-axis view ---------- */
const H={pop:1.45,z:1,on:0,x:0,y:0,tx:0,ty:0,hov:-99,tilt:-99,tx0:0,ty0:0,box:null};
try{H.on=localStorage.getItem(A.key+'-holo')==='1'?1:0}catch(e){}if(A.debug)window._H=H;
addEventListener('pointermove',e=>{if(!H.on||e.pointerType!='mouse'||e.buttons)return;H.tx=clamp((e.clientX/innerWidth-.5)*2.2,-1,1);H.ty=clamp(-(e.clientY/innerHeight-.5)*2.2,-1,1);H.hov=performance.now()});
addEventListener('deviceorientation',e=>{if(!H.on||e.gamma==null||window.HOLO&&HOLO.ok)return;if(H.tilt<0){H.b0=e.beta}H.tilt=performance.now();H.tx=clamp(e.gamma/22,-1,1);H.ty=clamp((e.beta-H.b0)/-22,-1,1)});
function holoBox(){const g=[],n=6,P=(a,b)=>g.push(...a,...b);
 for(let i=0;i<=n;i++){const t=-1+2*i/n,z=-i/n;
  P([t,-1,0],[t,-1,-1]);P([t,1,0],[t,1,-1]);P([-1,t,0],[-1,t,-1]);P([1,t,0],[1,t,-1]);
  P([-1,-1,z],[1,-1,z]);P([-1,1,z],[1,1,z]);P([-1,-1,z],[-1,1,z]);P([1,-1,z],[1,1,z]);
  P([t,-1,-1],[t,1,-1]);P([-1,t,-1],[1,t,-1])}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(g,3));
 const m=new T.LineBasicMaterial({color:0x7fe9ff,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,fog:false});
 const o=new T.LineSegments(geo,m);o.frustumCulled=false;o.renderOrder=-1;scene.add(o);return o}
function holoUI(){const b=$('#holo');if(b){b.setAttribute('aria-pressed',!!H.on);b.classList.toggle('on',!!H.on)}document.body.classList.toggle('holo',!!H.on)}

/* ---------- HUD ---------- */
const lbl=$('#labels'),card=$('#card');let marks=[],lbEls=[];let LBS=0;
const G=id=>A.groups.find(g=>g.views.includes(id))||A.groups.find(g=>id.startsWith(g.id))||A.groups[0];
/* places are grouped as country, then city or region (its overview map shows the whole of it), then the landmark views inside it */
const CT=A.countries||A.groups.map(g=>({id:g.id,name:g.name,cities:[{name:g.name,ov:g.views[0],views:g.views.slice(1)}]}));
const CITY=id=>{for(const c of CT)for(const t of c.cities)if(t.ov==id||t.views.includes(id))return[c,t];return[CT[0],CT[0].cities[0]]};
let openOv=null;
const pBtn=(x,id,cls='')=>`<button data-k="${x}" class="${cls}" aria-current="${x==id}"><img src="photos/th/${x}.jpg" alt="" decoding="async" draggable="false" onerror="this.style.visibility='hidden'"><span>${V(x).nav}</span>`;
function places(id){const [c]=CITY(id);$('#places').innerHTML=c.cities.map(t=>{const on=openOv==t.ov,n=t.views.length;
  return pBtn(t.ov,id,'ov'+(on?' open':''))+(n?`<i class="n" aria-hidden="true">${on?'':n}</i>`:'')+`</button>`+(on&&n?`<div class="kids" role="group" aria-label="${esc(t.name)}">${t.views.map(x=>pBtn(x,id)+'</button>').join('')}</div>`:'')}).join('');
 $('#places').querySelectorAll('button.ov').forEach(b=>{const t=CITY(b.dataset.k)[1];if(t.views.length)b.setAttribute('aria-expanded',openOv==t.ov);b.setAttribute('aria-label',V(b.dataset.k).nav+(t.views.length?`, overview with ${t.views.length} places`:''))})}
function hud(id){requestAnimationFrame(()=>requestAnimationFrame(zones));const v=V(id),g=G(id);$('#ttl').textContent=v.name;$('#sub').textContent=v.sub;if(v.acc)document.documentElement.style.setProperty('--acc',v.acc);
 const [cc,ct]=CITY(id);$('#dest').querySelectorAll('button').forEach(b=>b.setAttribute('aria-current',b.dataset.c==cc.id));
 openOv=ct.ov;places(id);const gp=$('#grp');if(gp)gp.textContent=cc.name;
 const cb=$('#places').querySelector('[aria-current=true]');if(cb)cb.scrollIntoView({block:'nearest',inline:'center',behavior:reduce?'auto':'smooth'});tick()}
function setMarks(){const src=style==3&&window.FANTASY&&FANTASY.marks?FANTASY.marks():act.marks;marks=src.map((m,i)=>({...m,pri:m.cre?3:m.k=='pin'?3-(i>5?1:0):m.k=='peak'?1:0}));
 lbl.innerHTML=marks.map((m,i)=>{const L=creLabel(m);return `<div class="lb ${m.k||'pin'}${m.cre?' cre':''}${L&&!isFound(m.cre)?' unk':''}"${L?` style="--e1:${L.c1};--e2:${L.c2}"`:''}><i></i><button data-i="${i}" ${m.k=='area'?'tabindex="-1"':''}${L?` aria-label="${esc(L.a)}"`:''}>${L?L.h:esc(m.t)}${m.go&&m.k!='area'?' <span aria-hidden="true">›</span>':''}</button></div>`}).join('');lbEls=[...lbl.children];
 lbEls.forEach(e=>{const b=e.querySelector('button');e._w=b.offsetWidth||e.textContent.length*7+24;e._h=b.offsetHeight||30});
 const ex=$('#exag');ex.hidden=!(act.meta.exag>1);ex.setAttribute('aria-pressed',exT>1);ex.textContent=exT>1?`Relief ×${act.meta.exag}`:'True relief'}
const esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function focus(i){const m=marks[i];if(!m||m.k=='area')return;if(i===focused){unfocus();return}
 focused=i;if(m.cre){huntFound(m);if(m.p&&m.p[0]<1e3&&Math.abs(m.p[2])<1e3){des.tgt.set(m.p[0],root.position.y+(m.fly?m.p[1]*.5:m.p[1]-.05),m.p[2]);des.dist=Math.max(m.zd*(m.fly?2.6:2),fit*.3);des.el=Math.max(des.el,.42)}idle=0;fillCard(m);$('#cgo').hidden=true;card.classList.add('on');document.body.classList.add('carded');card.querySelector('.cbd').scrollTop=0;mark();ping(660);return}
 des.tgt.set(m.p[0],root.position.y+m.p[1]-(m.k=='peak'?.012:.02)+(m.zoom?m.zoom*act.k*.08:.01),m.p[2]);{const d0=Math.max(.03,(m.zoom||Math.min(700,act.meta.size*.09))*act.k);des.dist=document.body.classList.contains('folded')?Math.max(d0*1.6,fit*.42):Math.max(d0*1.15,fit*.22)}des.el=Math.max(des.el,.35);idle=0;
 fillCard(m);
 const gb=$('#cgo');gb.hidden=!m.go;if(m.go)gb.textContent='Open '+V(m.go).nav+' in 3D';gb.onclick=()=>go(m.go);
 card.classList.add('on');document.body.classList.add('carded');card.querySelector('.cbd').scrollTop=0;mark();ping(660);seen('tap')}
/* creatures: a page of the traveller's field journal, not a photo card */
function creLabel(m){return m.cre&&window.FANTASY&&FANTASY.label?FANTASY.label(m.cre,isFound(m.cre)):null}
function isFound(k){try{return found.has(k)}catch(e){return false}}
function fillCard(m){const inf=(A.info&&A.info[m.t])||{},d=(A.desc&&A.desc[m.t])||'',im=$('#cimg'),ph=$('#cph');
 $('#cn').textContent=m.t;$('#ck').textContent=m.s||'';
 $('#cw').textContent=inf.x||d;const fk=$('#cfk');fk.hidden=!(inf.x&&d);$('#cd').textContent=d;
 im.classList.remove('ok');im.onload=()=>im.classList.add('ok');im.onerror=()=>{ph.hidden=true};
 if(inf.p){ph.hidden=false;im.alt='Photo of '+m.t;if(im.getAttribute('src')!==inf.p)im.src=inf.p;else if(im.complete)im.classList.add('ok');$('#ccr').textContent='Photo: '+(inf.c||'Wikimedia Commons')+(inf.l?' · '+inf.l:'')+' · Wikimedia Commons'}else{ph.hidden=true;im.removeAttribute('src')}
 $('#csrc').textContent=inf.own?'':inf.x?'Text: Wikipedia, “'+inf.t+'” (CC BY-SA 4.0)':'';
 if(inf.own)$('#ccr').textContent='Portrait rendered from this map’s own 3D model';if(inf.cap)$('#ccr').textContent=inf.cap;
 const J=!!(m.cre&&window.FANTASY&&FANTASY.journal),jn=$('#cjn'),je=$('#jent');card.classList.toggle('jm',J);jn.hidden=je.hidden=!J;$('#cw').hidden=J;if(J){ph.hidden=true;jn.innerHTML=FANTASY.stamp(m.cre);je.innerHTML=FANTASY.journal(m.cre,{found:found.size,total:HUNT_ALL.length});$('#cfk').hidden=true;$('#csrc').textContent=''}else{jn.innerHTML=je.innerHTML=''}
 card.classList.toggle('noph',!J&&ph.hidden);
 const f3=$('#c3d');if(f3){f3.hidden=!m.cre;if(window.FANTASY&&FANTASY.figure)FANTASY.figure(m.cre||null,f3.querySelector('canvas'))}}
function unfocus(){focused=-1;if(window.FANTASY&&FANTASY.figure)FANTASY.figure(null);if(act&&act.az0!==undefined&&!act.azSet){des.az=act.az0;des.el=act.el0;act.azSet=1}des.tgt.set(0,act?Math.min(.5,act.maxY*.35):.4,0);des.dist=fit;card.classList.remove('on');document.body.classList.remove('carded');mark()}
function mark(){lbEls.forEach((e,i)=>e.classList.toggle('act',i===focused))}
/* bulletproof single-tap landmark picking: freeze label movement while finger is down and resolve on pointerup with 16px hysteresis */
let lblTap=null,lblLastTap=0,lblFreezeUntil=0;
lbl.addEventListener('pointerdown',e=>{const b=e.target.closest('button');if(!b||b.closest('.area'))return;lblFreezeUntil=performance.now()+360;if(e.pointerType!='mouse'){e.stopPropagation();lblTap={i:+b.dataset.i,x:e.clientX,y:e.clientY,id:e.pointerId}}});
lbl.addEventListener('pointerup',e=>{if(!lblTap||e.pointerId!==lblTap.id)return;const t=lblTap;lblTap=null;lblFreezeUntil=0;if(Math.hypot(e.clientX-t.x,e.clientY-t.y)<=16){lblLastTap=performance.now();focus(t.i)}});
lbl.addEventListener('pointercancel',()=>{lblTap=null;lblFreezeUntil=0});
lbl.addEventListener('click',e=>{if(performance.now()-lblLastTap<500)return;const b=e.target.closest('button');if(b&&!b.closest('.area'))focus(+b.dataset.i)});
$('#x').onclick=unfocus;
$('#dest').innerHTML=CT.map(c=>`<button data-c="${c.id}">${esc(c.name)}</button>`).join('');
$('#dest').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(CO.classList.contains('on')){document.body.classList.remove('point-places');coach(false)}const c=CT.find(x=>x.id==b.dataset.c);if(c&&CITY(cur)[0]!==c)go(c.cities[0].ov)});
$('#places').addEventListener('click',e=>{const b=e.target.closest('button');if(b&&b.classList.contains('ov')&&b.dataset.k==cur){const t=CITY(cur)[1];if(t.views.length){openOv=openOv==t.ov?null:t.ov;places(cur);ping(openOv?600:480);const k=$('#places .kids');if(k)k.scrollIntoView({block:'nearest',inline:'nearest',behavior:reduce?'auto':'smooth'})}return}if(b){if(CO.classList.contains('on')){document.body.classList.remove('point-places');coach(false)}go(b.dataset.k);seen('places')}});
const TODS=['live','day','sunset','night'],TODN={live:'Live light',day:'Day',sunset:'Sunset',night:'Night'};
function todUI(){const b=$('#tod');b.dataset.t=todMode;b.setAttribute('aria-label','Lighting: '+TODN[todMode]);$('#todL').textContent=TODN[todMode]}
$('#tod').onclick=()=>{todMode=TODS[(TODS.indexOf(todMode)+1)%4];try{localStorage.setItem(A.key+'-tod',todMode)}catch(_){}applyTod();todUI();toast(TODN[todMode]);ping(520)};
try{const t=localStorage.getItem(A.key+'-tod');if(t&&(t=='live'||TOD[t]))todMode=t}catch(e){}todUI();
let exT=1;const exB=$('#exag');exB.onclick=()=>{const on=exT<1.01;exT=on?act.meta.exag:1;exB.setAttribute('aria-pressed',on);exB.textContent=on?`Relief ×${act.meta.exag}`:'True relief';toast(on?`Heights stretched ×${act.meta.exag} to show the relief`:'True-scale heights');ping(520)};
{const hb=$('#holo');if(hb)hb.onclick=()=>{H.on=H.on?0:1;try{localStorage.setItem(A.key+'-holo',H.on?'1':'0')}catch(_){}holoUI();ping(H.on?760:420);
 if(H.on)faceOn();else{faceOff();toast('Hologram off')}fitNow()};holoUI();if(window.HOLO)HOLO.init({T,scene,cam,renderer,comp,U,E,H,cam_,des,A,vo,table,rimM,root,fitNow,fitV:()=>fit,faceOn,faceOff,holoUI,renderInfo,toast:(t,ms)=>toast(t,ms),ping:f=>ping(f)});else if(H.on)faceOn(true)}
function longToast(t,ms){toast(t);const e=$('#toast');clearTimeout(tt);tt=setTimeout(()=>e.classList.remove('on'),ms||4500)}
async function faceOn(quiet){const FT=window.FaceTrack,fc=$('#fcam');if(!quiet){try{const D=window.DeviceOrientationEvent;if(D&&D.requestPermission)D.requestPermission().catch(()=>{})}catch(e){}}if(!FT)return;if(!quiet)longToast('Hologram on · starting the front camera for face tracking…',3000);
 const ok=await FT.start();if(!H.on){FT.stop();return}
 if(ok){fc.hidden=false;FT.attach(fc.querySelector('canvas'));longToast('Face tracking on · move your head to look around the map. Tap the camera preview to switch cameras',4500)}
 else{fc.hidden=true;const inFrame=window.top!==window;
  /* the hologram panel already says when the camera can't be used, so only the old path shows a toast */
  if(!(quiet&&window.HOLO&&HOLO.ok))longToast(FT.state=='denied'&&inFrame?'This in-app browser blocks camera access. Open Holo Atlas directly in Safari or Chrome, or drag to peek':FT.state=='denied'?'Camera permission was refused. Allow it in browser settings, or drag to peek':'Face tracking unavailable ('+FT.err+'). Drag to peek instead',6000)}}
function faceOff(){const FT=window.FaceTrack;if(FT)FT.stop();$('#fcam').hidden=true}
$('#fcam').onclick=async()=>{const FT=window.FaceTrack;if(!FT)return;if(FT.devs.length>1){await FT.next();longToast('Camera: '+(FT.label||'next'),2500)}else{FT.recenter();toast('Re-centred')}};
{const lk=$('#facelink');if(lk){lk.href=location.href.split('#')[0]+'#'+(location.hash.slice(1)||'');lk.hidden=window.top===window}}
$('#compass').onclick=()=>{des.az=0;unfocus();des.az=0;toast('North up');ping(600)};
const STN=['Real terrain','','Paper town','Fantasy world','Chocolate town','Wine country'];
$('#style').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const st=+b.dataset.s;if(st===style)return;try{localStorage.setItem(A.key+'-style',st)}catch(_){}toast(STN[st]);ping(560+st*120);
 if(!busy&&act&&(P.mode=='live'||P.mode=='pop'))collapse(()=>{applyStyle(st);startPop()});else applyStyle(st)});
const HUDR=[$('#style'),$('#hunt')];let hudR=[],hudT=-9;
let tt=0;function toast(t,ms=1600){const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>e.classList.remove('on'),ms)}
/* the field journal: every creature you tap is recorded; accessible from every style via #hunt -> #jourS */
const HUNT=Object.fromEntries(Object.entries((window.FANTASY&&FANTASY.HUNT)||{}).filter(([g])=>A.groups.some(x=>x.id==g))),HUNTN={sey:'Seychelles',cape:'Cape Town',dxb:'Dubai',abu:'Abu Dhabi'},HUNT_ALL=Object.values(HUNT).flat();
const HUNT_OV={sey:'sey',cape:'capetown',dxb:'dxb',abu:'abu'};
let found=new Set();try{found=new Set(JSON.parse(localStorage.getItem('atlas-journal')||'[]').filter(k=>HUNT_ALL.includes(k)))}catch(e){}
function huntUI(){const h=$('#hunt');if(!h)return;hudT=-9;h.hidden=!HUNT_ALL.length;const fan=style==3;h.classList.toggle('subtle',!fan);h.querySelector('b').textContent=found.size;h.querySelector('em').textContent=fan?`/ ${HUNT_ALL.length} recorded`:`/ ${HUNT_ALL.length} journal`;h.setAttribute('aria-label',`Open field journal: ${found.size} of ${HUNT_ALL.length} creatures recorded`);h.classList.toggle('all',found.size==HUNT_ALL.length)}
function huntFound(m){if(found.has(m.cre)||!HUNT_ALL.includes(m.cre))return;found.add(m.cre);try{localStorage.setItem('atlas-journal',JSON.stringify([...found]))}catch(e){}
 const i=marks.indexOf(m),e=lbEls[i],L=creLabel(m);if(e&&L){e.classList.remove('unk');const b=e.querySelector('button');b.innerHTML=L.h;b.setAttribute('aria-label',L.a);e._w=b.offsetWidth||e._w}
 const h=$('#hunt');huntUI();h.classList.remove('pop');void h.offsetWidth;h.classList.add('pop');
 if(found.size==HUNT_ALL.length){toast(`Your field journal is complete: all ${HUNT_ALL.length} creatures recorded.`,4200);[523,659,784,1047].forEach((f,i)=>setTimeout(()=>ping(f),i*170))}
 else{toast(`New journal entry: ${m.t} · ${found.size} of ${HUNT_ALL.length}`,2600);setTimeout(()=>ping(988),120);setTimeout(()=>ping(1319),260)}}
let jourTab='all';
function renderJournal(){const js=$('#jourS');if(!js||!window.FANTASY||!FANTASY.J)return;
 const tot=HUNT_ALL.length,n=found.size;
 $('#jourH').textContent='Field Journal';
 $('#jourSub').textContent=`${n} of ${tot} creatures recorded across ${Object.keys(HUNT).length} regions`;
 $('#jourFill').style.width=(tot?Math.round(n/tot*100):0)+'%';
 const tabs=[['all','All',tot,n],...Object.entries(HUNT).map(([g,a])=>[g,HUNTN[g]||g,a.length,a.filter(k=>found.has(k)).length])];
 $('#jourTabs').innerHTML=tabs.map(([id,nm,t2,f2])=>`<button type="button" data-t="${id}" aria-pressed="${jourTab==id}">${esc(nm)} (${f2}/${t2})</button>`).join('');
 const list=jourTab=='all'?HUNT_ALL:(HUNT[jourTab]||[]);
 const J=FANTASY.J,HM=FANTASY.HOME||{},mkSvg=FANTASY.svg||(d=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`);
 $('#jourGrid').innerHTML=list.map(k=>{const e=J[k];if(!e)return '';const ok=found.has(k),no=String(e.no||0).padStart(2,'0'),hv=HM[k]||HUNT_OV[e.grp]||'sey',vn=(V(hv)&&V(hv).nav)||HUNTN[e.grp]||'';
  return `<button type="button" class="jitem${ok?'':' unk'}" data-k="${k}" data-v="${hv}" style="--e1:${e.a};--e2:${e.b}"><i class="sig" aria-hidden="true">${mkSvg(ok?e.sig:'M12 3v3M12 18v3M3 12h3M18 12h3M12 9a3 3 0 1 0 .01 0')}</i><span class="jt"><b>${ok?esc(e.t):'#'+no+' · Uncharted'}</b><small>${esc(ok?e.s:vn+' · '+(e.hab||'Explore in Fantasy'))}</small></span></button>`}).join('');
 const gb=$('#jourGoFan');if(gb){gb.textContent=style==3?'Back to map':'Switch to Fantasy';gb.hidden=false}}
function openJournal(){const js=$('#jourS');if(!js)return;renderJournal();js.classList.add('on');setTimeout(()=>{const x=$('#jourX');x&&x.focus({preventScroll:true})},40)}
function jumpToCreature(k,hv){const js=$('#jourS');if(js)js.classList.remove('on');
 const switchFan=()=>{if(style!==3){try{localStorage.setItem(A.key+'-style',3)}catch(_){}applyStyle(3);if(P.mode=='live')startPop()}};
 const tryFocus=()=>{const vn=(V(hv)&&V(hv).name)||'this place';
  if(!found.has(k)){toast(`Explore ${vn} in Fantasy mode — look for the glowing uncharted sigil`,3400);return}
  const idx=marks.findIndex(m=>m.cre===k);if(idx>=0&&marks[idx].p&&marks[idx].p[0]<1e3){focus(idx)}
  else if(window.FANTASY&&FANTASY.J&&FANTASY.J[k]){const e=FANTASY.J[k];fillCard({cre:k,t:e.t,s:e.s});$('#cgo').hidden=true;card.classList.add('on');document.body.classList.add('carded')}};
 if(hv&&hv!==cur){if(style!==3){style=3;try{localStorage.setItem(A.key+'-style',3)}catch(_){}applyStyle(3)}go(hv).then(()=>setTimeout(tryFocus,450))}
 else{switchFan();setTimeout(tryFocus,120)}}
$('#hunt').onclick=openJournal;
if($('#jourX'))$('#jourX').onclick=()=>$('#jourS').classList.remove('on');
if($('#jourTabs'))$('#jourTabs').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;jourTab=b.dataset.t;renderJournal()});
if($('#jourGrid'))$('#jourGrid').addEventListener('click',e=>{const b=e.target.closest('button.jitem');if(!b)return;jumpToCreature(b.dataset.k,b.dataset.v)});
if($('#jourGoFan'))$('#jourGoFan').onclick=()=>{$('#jourS').classList.remove('on');if(style!==3){try{localStorage.setItem(A.key+'-style',3)}catch(_){}if(!busy&&act&&(P.mode=='live'||P.mode=='pop'))collapse(()=>{applyStyle(3);startPop()});else applyStyle(3)}};
applyStyle(style);
const srEl=$('#srLive');function announce(t){if(srEl&&t){srEl.textContent='';requestAnimationFrame(()=>{srEl.textContent=t})}}
/* info sheet */
$('#info').onclick=()=>{if(!act)return;const m=act.meta,sc=(m.scenes||[]).map(d=>d.slice(0,4)+'-'+d.slice(4,6)).filter((x,i,a)=>a.indexOf(x)==i);
 $('#iv').textContent=`${V(cur).name}: ${Math.round(m.size/1000)} km across. ${m.exag>1?`Relief can be stretched ×${m.exag}. `:'Heights are true to scale. '}Satellite passes: ${sc.slice(0,4).join(', ')||'n/a'}.${m.nb?` ${m.nb.toLocaleString()} mapped buildings.`:''}`;
 $('#infoS').classList.add('on');$('#infoS').querySelector('button').focus()};
$('#ix').onclick=()=>$('#infoS').classList.remove('on');
addEventListener('keydown',e=>{
 if(e.key=='Escape'){unfocus();$('#infoS').classList.remove('on');coach(false);return}
 const modal=document.querySelector('#setS.on,#infoS.on,#jourS.on,#coach.on');
 if(modal||e.target.closest&&e.target.closest('input,select,textarea'))return;
 const onCanvas=document.activeElement===cv;
 const k=e.key.toLowerCase();
 if(k=='+'||k=='='){e.preventDefault();idle=0;des.dist=clamp(des.dist*.84,.018,18);return}
 if(k=='-'||k=='_'){e.preventDefault();idle=0;des.dist=clamp(des.dist*1.18,.018,18);return}
 if(k=='r'||k=='0'){e.preventDefault();des.az=0;unfocus();des.az=0;toast('North up');announce('Compass reset to north up');ping(600);return}
 if(k=='w'||(onCanvas&&e.key=='ArrowUp')){e.preventDefault();idle=0;des.el=clamp(des.el+.12,.08,1.4);return}
 if(k=='s'||(onCanvas&&e.key=='ArrowDown')){e.preventDefault();idle=0;des.el=clamp(des.el-.12,.08,1.4);return}
 if(k=='a'||(onCanvas&&e.key=='ArrowLeft')){e.preventDefault();idle=0;des.az+=.18;return}
 if(k=='d'||(onCanvas&&e.key=='ArrowRight')){e.preventDefault();idle=0;des.az-=.18;return}
 const ids=CT.flatMap(c=>c.cities.flatMap(t=>[t.ov,...t.views])),i=ids.indexOf(cur);
 if(e.key=='ArrowRight'||e.key==']'){go(ids[(i+1)%ids.length]);announce('Loading '+V(ids[(i+1)%ids.length]).name)}
 if(e.key=='ArrowLeft'||e.key=='['){go(ids[(i+ids.length-1)%ids.length]);announce('Loading '+V(ids[(i+ids.length-1)%ids.length]).name)}
});
function tick(){}
setInterval(()=>{if(todMode=='live')applyTod()},30000);
/* first-run guide: animated gestures, then live hints that disappear once each gesture has been used */
const CO=$('#coach');let cstep=0;const steps=[...CO.querySelectorAll('.step')];
function coachFit(){if(!CO.classList.contains('on'))return;const st=$('#style').getBoundingClientRect(),bt=$('#bottom').getBoundingClientRect();
 let t=Math.max(12,st.bottom+12),b=Math.max(12,innerHeight-bt.top+12);if(innerHeight-t-b<260){t=Math.max(12,st.bottom+6);b=Math.max(12,innerHeight-bt.top+6)}
 CO.style.setProperty('--ct',t+'px');CO.style.setProperty('--cb',b+'px')}
addEventListener('resize',()=>requestAnimationFrame(coachFit));
function coach(on){CO.classList.toggle('on',!!on);document.body.classList.toggle('coaching',!!on);if(on)requestAnimationFrame(coachFit);if(on){cstep=0;showStep()}else{try{localStorage.setItem(A.key+'-coach','1')}catch(e){}hintsOn()}}
function showStep(){steps.forEach((s,i)=>s.hidden=i!==cstep);CO.querySelectorAll('.dots i').forEach((d,i)=>d.classList.toggle('on',i==cstep));$('#cnext').textContent=cstep==steps.length-1?'Start exploring':'Next';
 document.body.classList.toggle('point-places',steps[cstep].dataset.k=='places');requestAnimationFrame(coachFit)}
$('#cnext').onclick=()=>{if(cstep<steps.length-1){cstep++;showStep();ping(700)}else{document.body.classList.remove('point-places');coach(false)}};
$('#cskip').onclick=()=>{document.body.classList.remove('point-places');coach(false)};
$('#help').onclick=()=>coach(true);
const used={};function seen(k){used[k]=1;const h=$('#hint');if(h&&h.dataset.k==k)nextHint()}
const HINTS=[['orbit','Drag to turn the model'],['zoom','Pinch to zoom in for detail'],['tap','Tap a label to learn more']];let hi=-1;
function hintsOn(){hi=-1;nextHint()}
function nextHint(){const h=$('#hint');do{hi++}while(hi<HINTS.length&&used[HINTS[hi][0]]);if(hi>=HINTS.length){h.classList.remove('on');return}h.dataset.k=HINTS[hi][0];h.querySelector('span').textContent=HINTS[hi][1];h.className='on '+HINTS[hi][0]}
/* ---------- sound ---------- */
let ac=null,snd=true;try{snd=localStorage.getItem(A.key+'-snd')!=='0'}catch(e){}
const sb=$('#snd');const sndUI=()=>{sb.setAttribute('aria-pressed',snd);sb.setAttribute('aria-label',snd?'Sound on':'Sound off')};sndUI();
sb.onclick=()=>{snd=!snd;sndUI();toast(snd?'Sound on':'Sound off');try{localStorage.setItem(A.key+'-snd',snd?'1':'0')}catch(e){}};
addEventListener('pointerdown',()=>{try{if(!ac)ac=new(window.AudioContext||window.webkitAudioContext)();if(ac.state=='suspended')ac.resume().catch(()=>{})}catch(e){}},true);
function ping(f){if(!ac||!snd||ac.state!='running')return;const t=ac.currentTime,o=ac.createOscillator(),g=ac.createGain();o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.05,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+.5);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+.6)}
function whoosh(){if(!ac||!snd||ac.state!='running')return;const t=ac.currentTime,o=ac.createOscillator(),g=ac.createGain(),f=ac.createBiquadFilter();o.type='sawtooth';o.frequency.setValueAtTime(48,t);o.frequency.exponentialRampToValueAtTime(190,t+1.8);
 f.type='lowpass';f.Q.value=7;f.frequency.setValueAtTime(160,t);f.frequency.exponentialRampToValueAtTime(2600,t+1.5);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.09,t+.35);g.gain.exponentialRampToValueAtTime(.0001,t+2.6);
 o.connect(f).connect(g).connect(ac.destination);o.start(t);o.stop(t+2.7);[0,1,2,3,4].forEach(i=>setTimeout(()=>ping(880*[1,1.5,1.25,2,1.5][i]),1100+i*170))}

/* ---------- unfold → projection ---------- */
const P={mode:"cover",t:0};if(A.debug)window._P=P;let opened=null,busy=false;
const isOpen=()=>{const w=innerWidth,h=innerHeight,mn=Math.min(w,h),mx=Math.max(w,h);let seg=false;try{seg=matchMedia('(horizontal-viewport-segments: 2)').matches}catch(e){}return seg||mn>=600||(mn/mx>.66&&mn>=520)};
let reduceFast=0;function startPop(){P.mode='pop';P.t=reduce||reduceFast?3.55:0;whoosh();lbEls.forEach(e=>e.style.opacity=0)}
function collapse(cb){P.mode='collapse';P.t=0;P.from=Math.min(U.uReveal.value,3.9);P.cb=cb;lbEls.forEach(e=>e.style.opacity=0)}
/* folded = compact phone layout (the model stays live); unfolding replays the rise-up */
let wasOpen=null;
const Z={top:60,bot:1e9,tl:1e9,tb:0,free:1,cy:0,fw:1,cx:0};
function zones(){const B=document.body,w=innerWidth,h=innerHeight;B.classList.toggle('compact',B.classList.contains('folded')||h<600||w<480);B.classList.toggle('short',h<520&&w>h);
 const st=$('#style').getBoundingClientRect(),htEl=$('#hunt'),ht=(htEl&&!htEl.hidden&&!B.classList.contains('holo')&&!B.classList.contains('short'))?htEl.getBoundingClientRect().bottom:0,tl=document.querySelector('#hud .tools').getBoundingClientRect(),ti=$('#ttl').getBoundingClientRect();let bt=$('#bottom').getBoundingClientRect();
 {const hb=document.querySelector('#holoBar.on');if(hb&&B.classList.contains('holo')){const q=hb.getBoundingClientRect();if(q.height)bt={top:q.top-6}}}
 /* on a phone held upright the hologram panel is a sheet at the bottom: fit the map above it */
 {const hp=document.querySelector('#holoP.on');if(hp&&h>w&&w<=600){const q=hp.getBoundingClientRect();if(q.top>h*.3&&q.top<bt.top)bt={top:q.top-4}}}
 const bh=Math.max(0,h-bt.top);document.documentElement.style.setProperty('--bh',Math.round(bh-((parseFloat(getComputedStyle(B).getPropertyValue('--sb'))||0)+8))+'px');
 Z.top=Math.max(st.bottom,ti.bottom,ht)+6;Z.bot=bt.top-6;Z.tl=tl.left-6;Z.tb=tl.bottom+6;
 const cmp=B.classList.contains('compact'),sh=B.classList.contains('short')&&cmp;Z.stand=false;
 /* the Relief button floats just above the strip: keep the map's rim clear of it too */
 {const ex=$('#exag');if(ex&&!ex.hidden&&!sh){const q=ex.getBoundingClientRect();if(q.height&&q.top<bt.top)bt={top:q.top}}}
 /* phone or folded phone on its side: styles in a rail on the left, countries at the top right, places along the bottom, so the map gets the whole middle */
 let top=Math.max(st.bottom,ht)+4,hb=cmp?36:26;
 if(sh){const ds=$('#dest').getBoundingClientRect(),pl=$('#places').getBoundingClientRect();top=Math.max(ti.bottom,ds.bottom)+2;bt={top:pl.top};hb=4;Z.top=top+4;Z.bot=pl.top-6}
 Z.free=Math.max(.35,Math.min(1,(bt.top-hb-top)/h));Z.cy=(top+bt.top-hb)/2-h/2;
 /* stand view: phone half-open like a small laptop, the map on the upper half and the controls on the lower half */
 /* upright: the tool rail reaches down beside the map, so the map fits in the width left of it */
 Z.fw=1;Z.cx=0;if(h>w&&tl.width&&tl.bottom>Z.top+20&&tl.left>w*.6){const aw=tl.left-10;Z.fw=Math.max(.7,aw/w);Z.cx=(w-aw)/2}
 if(sh&&tl.width){const l=st.right+8,r=tl.left-8;Z.fw=Math.max(.5,(r-l)/w);Z.cx=w/2-(l+r)/2}
 /* hologram panel beside the map when the screen is wide: the map fits in what is left */
 {const hp=document.querySelector('#holoP.on');if(hp&&w>h){const q=hp.getBoundingClientRect();if(q.width){const l=sh?st.right+8:8,r=q.left-8;Z.fw=Math.max(.35,Math.min(Z.fw,(r-l)/w));Z.cx=w/2-(l+r)/2}}}
 if(B.classList.contains('stand')){Z.stand=true;const hy=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hinge'))||h/2,t2=ti.bottom+6;Z.top=t2;Z.bot=hy-6;Z.tl=tl.left-6;Z.tb=tl.bottom+6;Z.free=Math.max(.3,Math.min(1,(hy-t2)/h));Z.cy=(t2+hy)/2-h/2}
 hudT=-9;lblSig='';
 if(typeof fitNow=='function')fitNow()}
window._zones=zones;
addEventListener('resize',()=>requestAnimationFrame(zones));
function checkFold(){const o=isOpen();document.body.classList.toggle('folded',!o);requestAnimationFrame(zones);if(!cur){wasOpen=o;return}
 if(opened===null){opened=true;wasOpen=o;return}if(o===wasOpen)return;const grew=o&&wasOpen===false;wasOpen=o;
 if(grew&&act&&P.mode=='live'&&focused<0)startPop()}
let pend=null;
async function go(id){if(busy){if(id!==cur){pend=id;hud(id)}return}if(id===cur)return;busy=true;pend=null;const prevId=cur;const first=!cur;cur=id;if(!first)document.body.classList.add('switching');hud(id);if(act)unfocus();
 const ld=$('#load');ld.classList.remove('err');ld.removeAttribute('role');ld.textContent='Loading…';ld.classList.add('on');
 let data;try{const [d]=await Promise.all([load(id),new Promise(r=>{if(first||!(P.mode=='pop'||P.mode=='live'))r();else collapse(r)})]);data=d}
 catch(e){console.error(e);document.body.classList.remove('switching');if(first)$('#boot').classList.add('gone');ld.classList.add('err');ld.setAttribute('role','alert');ld.innerHTML=`<span>Could not load ${esc(V(id)?V(id).name:'this place')}.</span><button class="retry" type="button">Retry</button>`;ld.querySelector('.retry').onclick=()=>{ld.classList.remove('on','err');ld.removeAttribute('role');go(id)};busy=false;delete cache[id];cur=prevId;if(prevId)hud(prevId);return}
 ld.classList.remove('on','err');ld.removeAttribute('role');
 try{localStorage.setItem(A.key+'-place',id);history.replaceState(null,'',location.pathname+location.search+'#'+id)}catch(_){}
 if(act)root.remove(act.g);act=data;root.add(act.g);TM.uImg.value=act.tex;TM.uAlb.value=V(id).alb||.7;if(act.deep){TM.uDeep.value.copy(act.deep);TM.uWL.value.set(act.wl[0],act.wl[1])}{const g=G(id).id,P={sey:[0x6ff2e2,0x14b4d2,0x1a62b0,1,1,.45,0],dxb:[0x82d6dc,0x2a9ec2,0x1d6c9e,.7,.5,.35,.42],abu:[0x88d8da,0x2ca4c2,0x1c6e9c,.75,.55,.35,.45],cape:[0x4fae9f,0x24788a,0x1d5a7e,.35,.18,.8,.22]}[g]||[0x5ee8dc,0x0e9cc4,0x0a3a78,.7,.6,.5,0];WG.uShal.value.set(P[0]);WG.uMid.value.set(P[1]);WG.uDeep2.value.set(P[2]);WG.uClear.value=P[3];WG.uCaus.value=P[4];WG.uFoam.value=P[5];WG.uFloor.value=P[6]}TM.uLights.value=act.lights||act.tex;TM.uHasL.value=act.lights?1:0;TM.uWater.value=act.mask;waterMat.uniforms.uImg.value=act.tex;waterMat.uniforms.uMask.value=act.mask;
 setPaper(G(id).id);
 if(window.FANTASY&&FANTASY.setView){const a=act;fanPending={grp:G(id).id,id,opts:{img:a.imgS,n:a.n,S:a.S,k:a.k,ex:a.ex,sea:a.sea,mask:a.mask,maxY:a.maxY,marks:a.marks,lon:a.meta.lon,lat:a.meta.lat,roofU:U.uFanRoof,gy:(x,z)=>Math.max(0,a.ground(x/a.k,z/a.k))*a.k*U.uExag.value}};fanLoadedId=null;syncFantasy()}
 U.uMs.value=1/act.k;U.uTerr.value=Math.max(act.meta.maxh/10,8)*act.k;U.uEx.value=act.ex||1;const vv=V(id);act.az0=vv.az!==undefined?vv.az:PI;act.el0=vv.el||.55;act.azSet=0;exT=G(id).id=='cape'?1:(act.meta.exag||1);U.uExag.value=exT;U.uRR.value=G(id).id=='cape'?1:0;
 const v=V(id);U.uHoloCol.value.set(v.acc||'#5ff7e4');rimM.color.set(v.acc||'#5ff7e4').multiplyScalar(2);setMarks();applyTod();unfocus();busy=false;touchView(id);dirtyShadow();lblSig='';
 if(pend&&pend!==id){const n=pend;pend=null;go(n);return}
 document.body.classList.remove('switching');opened=true;startPop()}
addEventListener('resize',resize);
/* Safari can fire 'resize' before the new size is known (turning the phone, folding or unfolding it,
   the address bar sliding), which left the map drawn at the old size with a black strip and the labels
   off their places. Check the real size every frame and every time the screen settles. */
const _rs=new THREE.Vector2();function sizeCheck(){renderer.getSize(_rs);if(_rs.x!==innerWidth||_rs.y!==innerHeight){resize();zones()}}
addEventListener('orientationchange',()=>[60,250,600,1200].forEach(t=>setTimeout(sizeCheck,t)));
if(window.visualViewport)visualViewport.addEventListener('resize',()=>setTimeout(sizeCheck,60));

const easeO=x=>1-Math.pow(1-clamp(x),3);
let last=performance.now(),accT=0,frames=0,time=0,wdKey='',wdAt=0,lblSig='',compDeg=9999;const compSvg=document.querySelector('#compass svg'),pv=new V3(),wdPx=new Uint8Array(4);
function runWatchdog(now){if(safeMode||!act||P.mode!='live'||U.uNight.value>.8||(window.HOLO&&HOLO.ok&&HOLO.multi()))return;
 const wk=cur+'|'+style;if(wk===wdKey)return;if(!wdAt){wdAt=now+600;return}if(now<wdAt)return;
 wdKey=wk;wdAt=0;
 try{const gl=renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;if(w<16||h<16)return;
  const err0=gl.getError();if(err0===gl.INVALID_FRAMEBUFFER_OPERATION){enterSafeMode('fbo-error');return}
  let lit=0;for(let gy=1;gy<=3&&!lit;gy++)for(let gx=1;gx<=3;gx++){gl.readPixels((w*gx/4)|0,(h*gy/4)|0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,wdPx);if(wdPx[0]>3||wdPx[1]>3||wdPx[2]>3){lit=1;break}}
  if(!lit)enterSafeMode('black-frame')}catch(_){}}
function frame(now){requestAnimationFrame(frame);if(document.hidden)return;const dt=Math.min(.05,(now-last)/1000);last=now;time+=dt;U.uTime.value=time;idle+=dt;
 sizeCheck();accT+=dt;frames++;if(accT>2.0){window._fps=frames/accT;if(frames/accT<42&&PR>1.05){PR=Math.max(1,+(PR-.25).toFixed(2));renderer.setPixelRatio(PR);PU.uPR.value=PR;resize()}accT=0;frames=0}
 if(P.mode=='pop'){const t=P.t+=dt;E.uOn.value=easeO(t/.7);E.uPulse.value=t*2.6;U.uReveal.value=-.05+easeO((t-.45)/2.1)*3.95;U.uPop.value=(t-.4)*1.15;if((++shFrame&1)===0)dirtyShadow();
  if(t>2.1)lbEls.forEach((e,i)=>{if(t>2.1+i*.1)e.style.opacity='1'});if(t>3.6){P.mode='live';U.uReveal.value=10;U.uPop.value=9;dirtyShadow();if(!P.guided){P.guided=1;let c=0;try{c=localStorage.getItem(A.key+'-coach')}catch(e){}if(!c)coach(true);else hintsOn()}}}
 else if(P.mode=='collapse'){const k=clamp((P.t+=dt)/.38);U.uReveal.value=-.05+(P.from+.05)*(1-k*k*k);E.uOn.value=Math.max(.3,1-k);if((++shFrame&1)===0)dirtyShadow();if(k>=1){P.mode='off';U.uReveal.value=-1;U.uPop.value=0;const cb=P.cb;P.cb=null;cb&&cb()}}
 else if(P.mode=='cover'){E.uOn.value=.22+.08*Math.sin(time*2.2);U.uReveal.value=-1;U.uPop.value=0;E.uPulse.value=9}
 else if(P.mode=='live')E.uOn.value=1;
 E.uOn.value*=STY[style].on;SL.value+=((P.mode=='live'?1:0)-SL.value)*Math.min(1,dt*1.5);decoTick(time,P.mode=='live'||P.mode=='pop'&&P.t>2.5);
 if(deco.visible&&P.mode=='live'&&(++shFrame&3)===0)dirtyShadow();
 {const pp=style==2||style==4||style==5,kk=1-Math.exp(-dt*4),exGoal=exT*(pp?PAPX:1),hbGoal=pp?PAPB:1;
  const dex=exGoal-U.uExag.value,dhb=hbGoal-U.uHB.value;
  U.uExag.value+=dex*kk;U.uHB.value+=dhb*kk;
  if(Math.abs(dex)>.003||Math.abs(dhb)>.003)dirtyShadow()}
 U.uGlitch.value=0;
 if(idle>6&&focused<0&&!reduce&&!(stillT&&P.mode!='cover'))des.az+=dt*(P.mode=='cover'?.12:.04);
 const k=1-Math.exp(-dt*(P.mode=='pop'?2.5:5));cam_.az+=(des.az-cam_.az)*k;cam_.el+=(des.el-cam_.el)*k;cam_.dist+=(des.dist-cam_.dist)*k;cam_.tgt.lerp(des.tgt,k);
 if(compSvg){const deg=Math.round(-cam_.az*180/PI);if(deg!==compDeg){compDeg=deg;compSvg.style.transform=`rotate(${deg}deg)`}}
 cam.position.set(cam_.tgt.x+Math.sin(cam_.az)*Math.cos(cam_.el)*cam_.dist,cam_.tgt.y+Math.sin(cam_.el)*cam_.dist,cam_.tgt.z+Math.cos(cam_.az)*Math.cos(cam_.el)*cam_.dist);cam.lookAt(cam_.tgt);
 const nr=clamp(cam_.dist*.012,.0012,.05);if(Math.abs(cam.near-nr)>nr*.2){cam.near=nr;cam.updateProjectionMatrix()}
 if(act)for(const f of act.ticks)f(time);
 if(window.FANTASY&&FANTASY.tick){FANTASY.tick(time,dt,P.mode=='live',cam);if(focused>=0&&marks[focused]&&marks[focused].cre){const m=marks[focused];if(m.p[0]<1e3)des.tgt.lerp(pv.set(m.p[0],root.position.y+(m.fly?m.p[1]*.5:m.p[1]-.05),m.p[2]),Math.min(1,dt*3))}}
 {const on=card.classList.contains('on'),fd=document.body.classList.contains('folded')&&!document.body.classList.contains('short');const hp=document.querySelector('#holoP.on'),hpw=0,tx=on&&!fd?(card.offsetWidth+16)/2:hpw||(Z.cx||0),ty=on&&fd?Math.min(card.offsetHeight,innerHeight*.6)*.33:-(Z.cy||0);
  vo.x+=(tx-vo.x)*Math.min(1,dt*5);vo.y+=(ty-vo.y)*Math.min(1,dt*5);const w=innerWidth,h=innerHeight;
  if(Math.abs(vo.x)>.5||Math.abs(vo.y)>.5){cam.setViewOffset(w,h,vo.x,vo.y,w,h);vo.set=1}else if(vo.set){cam.clearViewOffset();vo.set=0}}
 if(window.HOLO&&HOLO.ok)HOLO.frame(performance.now(),dt);   /* holo.js owns the eye input and the projection */
 else{const now=performance.now(),k=1-Math.exp(-dt*6);
  const FT=window.FaceTrack,rdt=Math.min(1,(now-(H.pt||now))/1000);H.pt=now;const face=H.on&&FT&&FT.live&&now-FT.last<Math.max(1200,rdt*2500);H.face=face;
  if(face&&!H.drag){const tx_=Math.tan(cam.fov*PI/360)*cam.aspect,ty_=Math.tan(cam.fov*PI/360);H.tx=clamp(FT.ax/(.55*tx_)*.8,-1.1,1.1);H.ty=clamp(FT.ay/(.55*ty_)*.8,-1.1,1.1);const kf=1-Math.exp(-rdt*12);H.x+=(H.tx-H.x)*kf;H.y+=(H.ty-H.y)*kf}
  H.z+=(((face?clamp(FT.z,.7,1.4):1))-H.z)*(face?1-Math.exp(-rdt*8):k);
  if(H.on&&!H.drag&&!face&&!reduce&&now-H.hov>2500&&now-H.tilt>1500){const t=time;H.tx=Math.sin(t*.55)*.62;H.ty=Math.sin(t*.37+.8)*.32}
  H.amt=(H.amt||0)+((H.on?1:0)-(H.amt||0))*k;  H.x+=((H.on?H.tx:0)-H.x)*k;H.y+=((H.on?H.ty:0)-H.y)*k;
  {
  if(H.on&&!H.box)H.box=holoBox();
  if(H.box){const bm=H.box.material;bm.opacity+=((H.on?(style==2||style==4?.22:.34):0)-bm.opacity)*k;H.box.visible=bm.opacity>.01}
  if(H.on||Math.abs(H.x)+Math.abs(H.y)>.002){const w=innerWidth,h=innerHeight,d=cam_.dist,Pp=d*(1+(H.pop-1)*H.amt),hs=Pp*Math.tan(cam.fov*PI/360),ws=hs*cam.aspect;
   const ex=H.x*ws*.55,ey=H.y*hs*.55;cam.updateMatrixWorld();const R=new V3().setFromMatrixColumn(cam.matrixWorld,0),Up=new V3().setFromMatrixColumn(cam.matrixWorld,1);
   if(H.box&&H.box.visible){const bk=new V3().setFromMatrixColumn(cam.matrixWorld,2);H.box.position.copy(cam_.tgt).addScaledVector(bk,d-Pp);H.box.quaternion.copy(cam.quaternion);H.box.scale.set(ws,hs,Pp*.7)}
   const D=Pp*H.z,Bk=new V3().setFromMatrixColumn(cam.matrixWorld,2);
   cam.position.addScaledVector(R,ex).addScaledVector(Up,ey).addScaledVector(Bk,D-Pp);cam.updateMatrixWorld();
   const n=cam.near/D,sx=vo.x/w*2*ws,sy=vo.y/h*2*hs;
   cam.projectionMatrix.makePerspective((-ws-ex+sx)*n,(ws-ex+sx)*n,(hs-ey-sy)*n,(-hs-ey-sy)*n,cam.near,cam.far);cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();H.dirty=1}
  else if(H.dirty){H.dirty=0;cam.updateProjectionMatrix()}}}
 if(comp){try{comp.render()}catch(e){console.warn('post-processing disabled',e);enterSafeMode('composer-error')}}else if(!(window.HOLO&&HOLO.ok&&HOLO.render()))renderer.render(scene,cam);
 runWatchdog(now);
 if(act&&P.mode!='cover'&&P.mode!='off'&&performance.now()>=lblFreezeUntil){
  const w=innerWidth,h=innerHeight,HP=window.HOLO&&HOLO.ok&&HOLO.multi()?HOLO.project:null;
  if(hudT<0){hudT=time;hudR=[];for(const hb of [...HUDR,document.querySelector('#holoP.on'),document.querySelector('#holoBar.on'),document.querySelector('#hud .tools'),$('#exag'),$('#ttl'),$('#places'),$('#dest'),document.querySelector('#hud .brand')]){if(!hb||hb.hidden)continue;const q=hb.getBoundingClientRect();if(q.width)hudR.push({x0:q.left-6,x1:q.right+6,y0:q.top-6,y1:q.bottom+6})}}
  const sig=style==3?'':`${cur}|${style}|${focused}|${w}x${h}|${cam.position.x.toFixed(3)},${cam.position.y.toFixed(3)},${cam.position.z.toFixed(3)}|${cam.projectionMatrix.elements[8].toFixed(3)},${cam.projectionMatrix.elements[9].toFixed(3)}|${U.uExag.value.toFixed(2)}|${U.uReveal.value<9?U.uReveal.value.toFixed(2):9}`;
  if(!sig||sig!==lblSig){lblSig=sig;
   const ey=U.uExag.value/(act.ex||1),L=[];
   const tq=y=>{const q=y/U.uTerr.value;return U.uTerr.value*(Math.floor(q)+(f=>f<.78?0:f>=1?1:((f-.78)/.22)**2*(3-2*(f-.78)/.22))(q-Math.floor(q)))};
   marks.forEach((m,i)=>{let y=m.cre?m.p[1]:m.p[1]*(m.k=='peak'||!act.meta.nb?ey:1);if((style==2||style==4)&&m.gy>0)y+=(tq(m.gy/(act.ex||1))*(act.ex||1)-m.gy)*(m.k=='peak'||!act.meta.nb?ey:1);(HP?HP(pv.set(m.p[0],y+root.position.y,m.p[2])):pv.set(m.p[0],y+root.position.y,m.p[2]).project(cam));const e=lbEls[i];if(!e)return;
    const X=(pv.x*.5+.5)*w,Y=(-pv.y*.5+.5)*h,ok=pv.z<1&&U.uReveal.value>y-.1&&X>-40&&X<w+40&&Y>Z.top+14&&Y<Z.bot&&!(X>Z.tl-40&&Y<Z.tb+14);L.push({e,i,X,Y,ok,p:(i===focused?9:m.k=='area'?-9:m.pri),z:pv.z})});
   /* labels stay on the map: find the disc's outline on screen, size the stems to the map, put each
      label above its pin or, if that leaves the map or hits another label, below it; else hide it */
   let bx0=-1e9,bx1=1e9,by0=-1e9,by1=1e9,dpx=Math.min(w,h);
   const poly=[];if(!HP){bx0=by0=1e9;bx1=by1=-1e9;const ry=root.position.y,top=ry+(act.maxY||0)*ey;for(let k=0;k<24;k++){const a=k/24*PI*2,cx=Math.cos(a)*RAD,cz=Math.sin(a)*RAD;pv.set(cx,ry,cz).project(cam);if(pv.z>1)continue;const X=(pv.x*.5+.5)*w,Y=(-pv.y*.5+.5)*h;poly.push([X,Y]);bx0=Math.min(bx0,X);bx1=Math.max(bx1,X);by0=Math.min(by0,Y);by1=Math.max(by1,Y);
     pv.set(cx*.7,top,cz*.7).project(cam);if(pv.z<1)by0=Math.min(by0,(-pv.y*.5+.5)*h)}
    if(bx1<bx0){bx0=by0=-1e9;bx1=by1=1e9}else{dpx=bx1-bx0;const mg=Math.max(14,dpx*.04);bx0-=Math.max(mg,40);bx1+=Math.max(mg,40);by0-=Math.max(mg,46);by1+=mg}}
   const sl=Math.round(Math.max(10,Math.min(30,dpx*.045)));if(sl!==LBS){LBS=sl;lbl.style.setProperty('--s',sl+'px')}
   bx0=Math.max(bx0,4);bx1=Math.min(bx1,w-4);by0=Math.max(by0,Z.stand?Z.top:4);by1=Math.min(by1,Z.stand?Z.bot:h-4);
   const inDisc=(x,y)=>{if(poly.length<3)return true;let c=false;for(let a=0,b=poly.length-1;a<poly.length;b=a++){const [xa,ya]=poly[a],[xb,yb]=poly[b];if((ya>y)!=(yb>y)&&x<(xb-xa)*(y-ya)/(yb-ya)+xa)c=!c}return c};
   L.sort((a,b)=>b.p-a.p||a.z-b.z);const taken=hudR.slice(),hit=r=>{if(r.x0<bx0||r.x1>bx1||r.y0<by0||r.y1>by1)return true;for(const t of taken)if(r.x0<t.x1&&r.x1>t.x0&&r.y0<t.y1&&r.y1>t.y0)return true;return false};
   /* a label must also keep clear of every other pin, or two labels between two pins read as each other's */
   const pins=L.filter(l=>l.ok),near=(r,self)=>{for(const o of pins)if(o!==self&&o.X>r.x0-10&&o.X<r.x1+10&&o.Y>r.y0-10&&o.Y<r.y1+10)return true;return false};
   for(const l of L){let vis=l.ok,dn=false;const cl=l.e.classList,area=cl.contains('area'),lift=area?0:(cl.contains('peak')?Math.round(sl*.6):sl)+4,hw=l.e._w/2+4;
    const pin={x0:l.X-5,x1:l.X+5,y0:l.Y-5,y1:l.Y+5};
    if(vis&&!area&&(l.X<bx0||l.X>bx1||l.Y<by0||l.Y>by1))vis=false;
    let r=null,st=null;
    const lh=l.e._h||30;if(vis){r=area?{x0:l.X-hw,x1:l.X+hw,y0:l.Y-lh/2-2,y1:l.Y+lh/2+2}:{x0:l.X-hw,x1:l.X+hw,y0:l.Y-lift-lh,y1:l.Y-lift+2};st={x0:l.X-3,x1:l.X+3,y0:l.Y-lift,y1:l.Y};
     if(area?(hit(r)||!inDisc(r.x0+6,l.Y)||!inDisc(r.x1-6,l.Y)||!inDisc(l.X,l.Y-lh/2)||!inDisc(l.X,l.Y+lh/2)):(hit(r)||hit(st)||near(r,l))){if(area)vis=false;else{r={x0:l.X-hw,x1:l.X+hw,y0:l.Y+lift-2,y1:l.Y+lift+lh};st={x0:l.X-3,x1:l.X+3,y0:l.Y,y1:l.Y+lift};if(hit(r)||hit(st)||near(r,l))vis=false;else dn=true}}}
    if(vis){r={x0:r.x0-3,x1:r.x1+3,y0:r.y0-5,y1:r.y1+5};taken.push(r);if(st)taken.push(st);if(!area)taken.push(pin);
     if(l.e._x===undefined||Math.abs(l.X-l.e._x)>.35||Math.abs(l.Y-l.e._y)>.35){l.e._x=l.X;l.e._y=l.Y;l.e.style.transform=`translate3d(${l.X.toFixed(1)}px,${l.Y.toFixed(1)}px,0)`}
     const zi=Math.round((1-l.z)*1e5);if(l.e._z!==zi){l.e._z=zi;l.e.style.zIndex=zi}
     if(cl.contains('dn')!==dn)cl.toggle('dn',dn)}
    if(cl.contains('hid')===vis)cl.toggle('hid',!vis)}}}
}
if(A.debug){/* test hooks: ?debug in the address; ?fast skips the rise-up animation */
 window._atlas={go,style:st=>{try{localStorage.setItem(A.key+'-style',st)}catch(_){}applyStyle(st);if(/[?&]fast/.test(location.search)){P.mode='live';U.uReveal.value=10;U.uPop.value=9}},tod:t=>{todMode=t;applyTod();todUI()},focus:i=>focus(i),unfocus,marks:()=>marks.map(m=>m.t),cam:des,H,P,U,renderInfo,enterSafeMode,fps:()=>window._fps,ready:()=>!busy&&P.mode=='live'};
 if(/[?&]fast/.test(location.search))reduceFast=1}
resize();go(A.start||A.views[0].id).then(()=>{resize();setTimeout(()=>$('#boot').classList.add('gone'),150)});
requestAnimationFrame(t=>{last=t;frame(t)});
})();
