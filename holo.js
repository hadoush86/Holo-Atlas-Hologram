/* Holo Atlas · hologram modes.
   Head-coupled perspective ("fish-tank VR") built on Kooima's generalised perspective projection: each
   physical screen rectangle gets an off-axis frustum from the viewer's eye, so the map behaves like a real
   object behind (or standing on) the glass.
     window   : "3D Window". Hold the phone like a window; the map floats in a dark room behind the glass.
     table    : "Tabletop". Flat: lay the phone on a table and look down at about 45°; the map stands on the
                screen. Half-folded (unfolded foldables only): one half is the floor, the other the back wall
                (laptop) or two walls in a V (book).
     pyramid  : four mirrored views for a Pepper's-ghost pyramid reflector laid on the screen; all buttons hide.
   Eye input, best first: front-camera face tracking (face.js), the phone's tilt (gyroscope, mapped to the
   screen's current rotation), a finger drag or the mouse, else a gentle sway so the depth is always visible.
   See docs/hologram.md. */
(function(){
'use strict';
const HO=window.HOLO={ok:false};
HO.init=function(c){
const {T,scene,cam,renderer,comp,U,H,cam_,A,vo}=c,V3=T.Vector3,PI=Math.PI,$=s=>document.querySelector(s);
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const K=A.key+'-holo';
const get=(k,d)=>{try{const v=localStorage.getItem(K+k);return v===null?d:v}catch(e){return d}};
const put=(k,v)=>{try{localStorage.setItem(K+k,String(v))}catch(e){}};
const coarse=matchMedia('(pointer: coarse)').matches;
const reduceQ=matchMedia('(prefers-reduced-motion: reduce)');
/* settings, persisted under <key>-holo* (v3 keys: the old ones described other modes) */
const S={mode:get('m3','window'),fold:get('fold','flat'),hinge:+get('hinge',110),
 track:get('trk3','1')==='1',fx:get('fx','1')==='1',pxmm:+get('pxmm3',coarse?5.6:3.78),gain:+get('gain2',1.75)};
if(S.mode=='stage')S.mode='table';
if(!['window','table','pyramid'].includes(S.mode))S.mode='window';
if(!['flat','half'].includes(S.fold))S.fold='flat';
if(!(S.hinge>=60&&S.hinge<=180))S.hinge=110;if(!(S.pxmm>=2&&S.pxmm<=12))S.pxmm=coarse?5.6:3.78;if(!(S.gain>=.4&&S.gain<=3.0))S.gain=1.75;
{const kd=+get('kd',1);if(window.FaceTrack&&kd>.3&&kd<3)FaceTrack.kd=kd}
const Dnom=coarse?320:550;   /* assumed eye distance (mm) when the camera is not used */
HO.dk={obj:1,fres:1,pass:1};let dbg=null,dirty=0,views=[],fxA=0;HO.S=S;

/* ---------- fold detection: Device Posture API + viewport segments (Safari has neither, so a fold is simulated) ---------- */
const probe=[0,1].map(()=>{const d=document.createElement('div');d.style.cssText='position:fixed;visibility:hidden;pointer-events:none;z-index:-1';document.body.appendChild(d);return d});
function realSegs(){
 try{const v=window.viewport;if(v&&v.segments&&v.segments.length>1)return[...v.segments].map(r=>({x:r.x,y:r.y,w:r.width,h:r.height}))}catch(e){}
 try{if(window.getWindowSegments){const s=window.getWindowSegments();if(s&&s.length>1)return s.map(r=>({x:r.left,y:r.top,w:r.width,h:r.height}))}}catch(e){}
 let n=null;try{n=matchMedia('(vertical-viewport-segments: 2)').matches?'v':matchMedia('(horizontal-viewport-segments: 2)').matches?'h':null}catch(e){}
 if(!n)return null;
 const ids=n=='v'?['0 0','0 1']:['0 0','1 0'];
 const out=probe.map((d,i)=>{const k=ids[i];d.style.left=`env(viewport-segment-left ${k},-1px)`;d.style.top=`env(viewport-segment-top ${k},-1px)`;d.style.width=`env(viewport-segment-width ${k},0px)`;d.style.height=`env(viewport-segment-height ${k},0px)`;const r=d.getBoundingClientRect();return{x:r.left,y:r.top,w:r.width,h:r.height}});
 return out.every(r=>r.w>1&&r.h>1)?out:null}
function posture(){try{if(navigator.devicePosture)return navigator.devicePosture.type}catch(e){}try{if(matchMedia('(device-posture: folded)').matches)return'folded'}catch(e){}return''}
/* an unfolded foldable (or a tablet): big enough to split in two */
/* judged on the whole screen, not the page: Safari's bars can leave a sideways unfolded phone under 500 px tall.
   A folded phone's screen is long and thin (about 2.2 : 1); an unfolded book-style foldable is nearly square (under 1.6 : 1). */
const bigScreen=()=>{const a=Math.min(screen.width,screen.height),b=Math.max(screen.width,screen.height);
 return Math.min(innerWidth,innerHeight)>=560||a>=560||(a>=480&&b/a<1.6)};
/* half-fold works as a laptop: the hinge must run across the screen (phone held sideways when unfolded) */
const canHalf=()=>{const L=halfLayout();return !!L&&L.kind=='laptop'};
const foldNow=()=>S.fold=='half'&&canHalf()?'half':'flat';
function hingeDeg(){return posture()=='continuous'&&realSegs()?180:S.hinge}
function halfLayout(){
 const W=innerWidth,Hh=innerHeight;let rs=realSegs();const real=!!rs;
 /* a book-style foldable's hinge runs along the screen's long side: side by side when tall, top / bottom when wide */
 if(!rs){if(!bigScreen()||Hh>=W)return null;rs=[{x:0,y:0,w:W,h:Hh/2},{x:0,y:Hh/2,w:W,h:Hh/2}]}
 rs=rs.slice(0,2);
 if(Math.abs(rs[0].y-rs[1].y)>Math.abs(rs[0].x-rs[1].x)){rs.sort((a,b)=>a.y-b.y);return{kind:'laptop',real,a:rs[0],b:rs[1],h:(rs[0].y+rs[0].h+rs[1].y)/2}}
 rs.sort((a,b)=>a.x-b.x);return{kind:'book',real,a:rs[0],b:rs[1],h:(rs[0].x+rs[0].w+rs[1].x)/2}}
HO.half=halfLayout;HO.posture=posture;HO.realSegs=realSegs;
function onPosture(){if(!H.on)return;
 if(posture()=='folded'&&realSegs()&&S.mode=='window'){S.mode='table';S.fold='half';c.toast('Half-open: tabletop stage',2200)}
 c.fitNow();ui()}
try{if(navigator.devicePosture)navigator.devicePosture.addEventListener('change',onPosture)}catch(e){}
try{matchMedia('(device-posture: folded)').addEventListener('change',onPosture)}catch(e){}
addEventListener('resize',()=>setTimeout(()=>{if(H.on){c.fitNow();if(P.classList.contains('on'))ui()}},80));

/* ---------- Kooima generalised perspective projection ----------
   pa, pb, pc: lower-left, lower-right and upper-left corners of the physical screen (world space)
   pe: eye. The camera is rotated into the screen's basis and given the asymmetric frustum. */
const _vr=new V3(),_vu=new V3(),_vn=new V3(),_va=new V3(),_vb=new V3(),_vc=new V3(),_m4=new T.Matrix4();
function kooima(k,pa,pb,pc,pe,n,f){
 _vr.subVectors(pb,pa).normalize();_vu.subVectors(pc,pa).normalize();_vn.crossVectors(_vr,_vu).normalize();
 _va.subVectors(pa,pe);_vb.subVectors(pb,pe);_vc.subVectors(pc,pe);
 const d=Math.max(1e-3,-_va.dot(_vn)),nc=Math.min(n,Math.max(.01,d*.25)),s=nc/d;
 k.position.copy(pe);k.quaternion.setFromRotationMatrix(_m4.makeBasis(_vr,_vu,_vn));k.updateMatrixWorld(true);
 k.matrixWorldInverse.copy(k.matrixWorld).invert();
 k.projectionMatrix.makePerspective(_vr.dot(_va)*s,_vr.dot(_vb)*s,_vu.dot(_vc)*s,_vu.dot(_va)*s,nc,Math.max(f,nc+50));
 k.projectionMatrixInverse.copy(k.projectionMatrix).invert();return d}
const vc=[0,1,2,3].map(()=>new T.PerspectiveCamera(38,1,.05,400));

/* ---------- gyroscope: where the eye is relative to the screen, from how the phone has turned ----------
   deviceorientation angles are in the phone's natural (portrait) frame whatever the screen does, so the
   relative rotation is computed in that frame and then turned by the screen's rotation (portrait, either
   landscape, upside down). The eye starts straight in front; the reference drifts slowly (about 16 s) to
   whatever way the phone is being held, and adapts quickly if the phone is rotated sharply. */
const G={q:new T.Quaternion(),q0:new T.Quaternion(),t:-1e9,has:0,tx:0,ty:0,n:0};
const XA=new V3(1,0,0),YA=new V3(0,1,0),ZA=new V3(0,0,1),_qx=new T.Quaternion(),_qy=new T.Quaternion(),_qr=new T.Quaternion(),_gv=new V3();
function scrAngle(){let o=typeof window.orientation=='number'?window.orientation:(screen.orientation&&screen.orientation.angle)||0;return((o%360)+360)%360}
function onOri(ev){
 if(ev.beta!=null){G.raw=(G.raw||0)+1;G.b=ev.beta;G.g=ev.gamma;G.rt=performance.now()}
 if(!H.on||ev.beta==null)return;const now=performance.now(),d=PI/180;
 G.q.setFromAxisAngle(ZA,(ev.alpha||0)*d).multiply(_qx.setFromAxisAngle(XA,ev.beta*d)).multiply(_qy.setFromAxisAngle(YA,(ev.gamma||0)*d));
 if(!G.has||now-G.t>5000){G.q0.copy(G.q);G.has=1}
 const dt=Math.min(.25,Math.max(0,(now-G.t)/1000));G.t=now;G.n++;
 _qr.copy(G.q).invert().multiply(G.q0);_gv.set(0,0,1).applyQuaternion(_qr);
 const o=scrAngle()*d,co=Math.cos(o),so=Math.sin(o),sx=_gv.x*co-_gv.y*so,sy=_gv.x*so+_gv.y*co,sz=Math.max(.45,_gv.z);
 G.tx=1.25*Math.tanh((sx/sz)*.85);G.ty=1.15*Math.tanh((sy/sz)*.85);
 G.q0.slerp(G.q,_gv.z<.35?.22:1-Math.exp(-dt/16))}
addEventListener('deviceorientation',onOri);
addEventListener('orientationchange',()=>{G.has=0});
G.live=now=>now-G.t<900&&G.n>2;
HO.gyro=G;

/* ---------- eye input: face, else tilt, else finger / mouse, else a gentle sway ---------- */
let ex=0,ey=0,eD=Dnom,src='sway';
function eye(now,dt,flat){
 const FT=window.FaceTrack,Dd=flat?380:Dnom;let tx=0,ty=0,D=Dd,s,r=3;
 if(dbg){tx=dbg.x;ty=dbg.y;D=dbg.z;s='debug';r=1e3}
 else if(H.drag){tx=H.tx*1.15;ty=H.ty*1.15;s='drag';r=16}
 else if(!flat&&S.track&&FT&&FT.ok&&FT.ok()){tx=clamp(FT.ax*S.gain,-1.6,1.6);ty=clamp(FT.ay*S.gain,-1.6,1.6);D=clamp(FT.mm,150,1200);s='face';r=20}
 else if(G.live(now)){tx=clamp(G.tx*S.gain,-1.6,1.6);ty=clamp(G.ty*S.gain,-1.6,1.6);s='tilt';r=18}
 else if(now-H.hov<2500){tx=H.tx*1.0;ty=H.ty*.8;s='mouse';r=12}
 else if(!reduceQ.matches){const t=now/1000;tx=Math.sin(t*.55)*.45;ty=Math.sin(t*.37+.8)*.22;s='sway';r=2.5}
 else s='still';
 const k=1-Math.exp(-dt*r);ex+=(tx-ex)*k;ey+=(ty-ey)*k;eD+=(D-eD)*Math.min(1,k*1.5);src=s;
 return{dx:ex,dy:ey,D:eD,src:s}}
HO.src=()=>src;

/* ---------- scene additions ---------- */
const add=o=>{o.frustumCulled=false;o.visible=false;scene.add(o);return o};
const HC=U.uHoloCol,TU=U.uTime,FA={value:0},VH={value:800};
const Lf='float L(float x){float f=max(fwidth(x),1e-4);x=abs(fract(x+.5)-.5);return 1.-smoothstep(0.,f*1.4,x);}';
const addM=(vs,fs,un,o={})=>new T.ShaderMaterial(Object.assign({uniforms:Object.assign({uC:HC,uT:TU,uA:FA},un||{}),vertexShader:vs,fragmentShader:fs,transparent:true,depthWrite:false,blending:T.AdditiveBlending,extensions:{derivatives:true},side:T.DoubleSide},o));
/* window box: screen-aligned room behind the glass (unit box, glass at z=0, back wall at z=-1) */
const box=(()=>{const P=[],X=[],q=(a,b,c2,d,ax)=>{P.push(...a,...b,...c2,...a,...c2,...d);for(let i=0;i<6;i++)X.push(ax)};
 q([-1,-1,0],[-1,-1,-1],[-1,1,-1],[-1,1,0],0);q([1,-1,0],[1,-1,-1],[1,1,-1],[1,1,0],0);
 q([-1,-1,0],[1,-1,0],[1,-1,-1],[-1,-1,-1],1);q([-1,1,0],[1,1,0],[1,1,-1],[-1,1,-1],1);
 q([-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],2);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('aAx',new T.Float32BufferAttribute(X,1));
 return add(new T.Mesh(g,addM(`attribute float aAx;varying vec3 vP;varying float vAx;void main(){vP=position;vAx=aAx;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 `uniform vec3 uC,uS;uniform float uA;varying vec3 vP;varying float vAx;${Lf}
 float E(float x){float f=max(fwidth(x),1e-4);return 1.-smoothstep(f*.6,f*2.2,1.-abs(x));}
 void main(){vec3 q=vP*uS;float sp=uS.y/3.;vec2 u=vAx<.5?vec2(q.y,q.z):vAx<1.5?vec2(q.x,q.z):q.xy;vec2 e=vAx<.5?vec2(vP.y,vP.z*2.+1.):vAx<1.5?vec2(vP.x,vP.z*2.+1.):vP.xy;
 float g=max(L(u.x/sp),L(u.y/sp));float ed=max(E(e.x),E(e.y));float fd=mix(1.,.45,clamp(-vP.z,0.,1.));
 float fl=vAx>.5&&vAx<1.5&&vP.y<0.?1.6:1.;gl_FragColor=vec4(uC,(g*.3*fl+ed*.9)*fd*uA);}`,{uS:{value:new V3(1,1,1)},uA:{value:0}})))})();
box.renderOrder=2;
/* stage floor: dark floor with a fading grid, contact shadow and the projector's base glow */
const floor=add(new T.Mesh(new T.PlaneGeometry(400,400).rotateX(-PI/2),new T.ShaderMaterial({uniforms:{uC:HC,uT:TU,uO:{value:new T.Vector2()},uK:{value:1}},extensions:{derivatives:true},
 vertexShader:`varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
 fragmentShader:`uniform vec3 uC;uniform vec2 uO;uniform float uT,uK;varying vec3 vW;${Lf}
 void main(){vec2 p=vW.xz-uO;float r=length(p);float g=max(L(p.x*2.),L(p.y*2.))*.5+max(L(p.x*.5),L(p.y*.5));
 float fade=exp(-r*.045)*smoothstep(3.15,4.6,r);float ring=exp(-abs(r-3.2)*7.)*.55+exp(-abs(r-3.2)*1.4)*.08;
 vec3 col=vec3(.004,.007,.011)+uC*(g*.05*fade*uK+ring*uK);gl_FragColor=vec4(col,1.);}`})));
floor.position.y=-.0015;floor.renderOrder=-1;
/* stage back wall: a faint vertical grid behind the map, so the box between the two screens reads as a room */
const back=add(new T.Mesh(new T.PlaneGeometry(60,24).translate(0,12,0),addM(`varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 `uniform vec3 uC;uniform float uA;varying vec2 vP;${Lf}
 void main(){float g=max(L(vP.x*.5),L(vP.y*.5));float f=exp(-vP.y*.12)*exp(-abs(vP.x)*.05);gl_FragColor=vec4(uC,g*f*.16*(.35+.65*uA)+exp(-vP.y*3.)*.04);}`)));
/* light column rising from the projector base, projector cone + rings, and dust drifting in the light */
const col=add(new T.Mesh(new T.CylinderGeometry(3.32,3.05,3.5,96,1,true).translate(0,1.75,0),addM(`varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 `uniform vec3 uC;uniform float uT,uA;varying vec2 vU;float h(float x){return fract(sin(x*127.1)*43758.5);}
 void main(){float a=vU.x*140.,s=h(floor(a));float w=smoothstep(.5,0.,abs(fract(a)-.5));float rise=fract(vU.y*1.35-uT*(.07+.12*s)+s*3.);
 float st=smoothstep(0.,.25,rise)*smoothstep(1.,.55,rise)*step(.56,s)*w;float b=pow(1.-vU.y,2.0);
 float scan=exp(-pow((fract(vU.y*.7-uT*.16)-.5)*14.,2.))*.22;
 gl_FragColor=vec4(uC,(b*.085+st*b*.18+scan*b)*uA);}`)));
const proj=add(new T.Mesh(new T.CylinderGeometry(3.16,1.25,1.55,80,1,true).translate(0,-.96,0),addM(`varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 `uniform vec3 uC;uniform float uT,uA;varying vec2 vU;
 void main(){float a=vU.x*96.,ray=.45+.55*sin(a*6.283+uT*.9)*sin(a*2.1-uT*.5);
 float ring=exp(-pow((fract(vU.y*3.-uT*.45)-.5)*10.,2.))*.35;
 float fade=smoothstep(0.,.35,vU.y)*smoothstep(1.,.7,vU.y);
 gl_FragColor=vec4(uC,(fade*(.14+.12*ray)+ring*fade)*uA);}`)));
const emitter=add(new T.Mesh(new T.PlaneGeometry(8.2,8.2).rotateX(-PI/2).translate(0,-.42,0),addM(`varying vec2 vP;void main(){vP=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 `uniform vec3 uC;uniform float uT,uA;varying vec2 vP;
 void main(){float r=length(vP),a=atan(vP.y,vP.x);
 float r1=exp(-abs(r-3.18)*12.)*.85,r2=exp(-abs(r-3.55)*16.)*.45;
 float pulse=exp(-abs(r-fract(uT*.28)*4.1)*9.)*.45*step(r,4.0);
 float sw=pow(fract(a/6.2832-uT*.12),10.)*step(r,3.8)*smoothstep(2.2,3.1,r)*.45;
 float ticks=step(.6,fract(a/6.2832*72.))*exp(-abs(r-3.36)*26.)*.55;
 gl_FragColor=vec4(uC,(r1+r2+pulse+sw+ticks)*uA);}`)));
const dust=(()=>{const n=coarse?220:420,P=new Float32Array(n*3),R=new Float32Array(n);
 for(let i=0;i<n;i++){const r=3.15*Math.sqrt(Math.random()),a=Math.random()*PI*2;P[i*3]=Math.cos(a)*r;P[i*3+1]=Math.random()*3.4;P[i*3+2]=Math.sin(a)*r;R[i]=Math.random()}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('aR',new T.BufferAttribute(R,1));
 return add(new T.Points(g,addM(`uniform float uT,uA,uVH,uM;attribute float aR;varying float vA;
 void main(){vec3 p=position;float t=uT*uM;p.y=mod(p.y+t*(.045+.09*aR),3.4);p.x+=sin(t*.35+aR*40.)*.14;p.z+=cos(t*.28+aR*31.)*.14;
 vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;float py=length(vec2(projectionMatrix[1][0],projectionMatrix[1][1]));
 gl_PointSize=clamp(uVH*py*.5*(.016+.022*aR)/max(-mv.z,.01),1.5,10.);
 vA=uA*smoothstep(0.,.35,p.y)*smoothstep(3.4,2.,p.y)*(.35+.65*(.5+.5*sin(t*(1.2+aR*2.)+aR*50.)));}`,
 `uniform vec3 uC;varying float vA;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(uC,smoothstep(.5,0.,d)*vA*.95);}`,{uVH:VH,uM:{value:1}})))})();

/* Zero-FBO hologram shader FX: Fresnel rim + rising holographic scan-wave + micro-scanline shimmer on every standard material */
const HFX={value:0};
function wrap(m){if(!m||m._hfx||!m.isMeshStandardMaterial)return;m._hfx=1;const ob=m.onBeforeCompile,key=(ob?ob.toString():'')+'|hfx2';
 m.onBeforeCompile=function(s,r){if(ob)ob.call(this,s,r);s.uniforms.uHFx=HFX;s.uniforms.uHFxC=HC;s.uniforms.uHFxT=TU;
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uHFx,uHFxT;uniform vec3 uHFxC;')
   .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\nif(uHFx>0.){float hf=1.-abs(dot(normalize(normal),normalize(vViewPosition)));float hsc=.5+.5*sin(gl_FragCoord.y*1.5-uHFxT*3.5);float hsw=exp(-pow((fract(gl_FragCoord.y/260.-uHFxT*.18)-.5)*9.,2.));totalEmissiveRadiance+=uHFxC*(pow(hf,2.3)*1.2+hsw*.24+hsc*.045)*uHFx;}')};
 m.customProgramCacheKey=()=>key;m.needsUpdate=true}
let wrapT=-9;function wrapAll(){scene.traverse(o=>{if(!o.material||o===floor)return;(Array.isArray(o.material)?o.material:[o.material]).forEach(wrap)})}

/* post pass: optional when ?bloom composer is enabled */
let fxPass=null;
if(comp&&T.ShaderPass){fxPass=new T.ShaderPass({uniforms:{tDiffuse:{value:null},uT:TU,uA:{value:0},uPR:{value:1},uR:{value:0},uC:HC},
 vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform sampler2D tDiffuse;uniform float uT,uA,uPR,uR;uniform vec3 uC;varying vec2 vUv;float hh(float n){return fract(sin(n)*43758.5453);}
 void main(){vec2 d=vUv-.5;float ca=uA*.0007*(1.+2.*dot(d,d));
 vec3 c=vec3(texture2D(tDiffuse,vUv+d*ca*3.).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv-d*ca*3.).b);
 float t=uT*(1.-uR),y=gl_FragCoord.y/uPR,scan=.5+.5*cos(y*3.14159);
 float band=(1.-uR)*exp(-pow((fract(vUv.y*.45-t*.06)-.5)*16.,2.));
 float sh=.5+.5*sin(vUv.y*760.+t*9.+sin(vUv.x*5.+t*.5)*2.5);
 float fl=1.-(1.-uR)*(.03*step(.985,hh(floor(uT*18.)))+.01*sin(uT*43.));
 float l=dot(c,vec3(.3,.59,.11));vec3 o=c*mix(1.,(.86+.14*scan)*fl*(1.+(sh-.5)*.05),uA);
 o+=uC*(l*.07+.003+band*(l+.02)*.14)*uA;gl_FragColor=vec4(o,1.);}`});
 fxPass.enabled=false;comp.insertPass(fxPass,Math.max(1,comp.passes.length-1))}

/* ---------- multi-view rendering: every segment into the composer's first target, with scissor ---------- */
const VOID=new T.Color(0x02060d);let bgKeep=null;
function drawViews(target){
 const W=innerWidth,Hh=innerHeight,tw=target?target.width:renderer.domElement.width,th=target?target.height:renderer.domElement.height,sx=tw/W,sy=th/Hh;
 const ac=renderer.autoClear,sa=renderer.shadowMap.autoUpdate,pyr=S.mode=='pyramid';
 renderer.autoClear=false;renderer.setClearColor(0,1);if(pyr){scene.scale.x=-1}
 const set=(x,y,w,h,on)=>{if(target){target.viewport.set(x,y,w,h);target.scissor.set(x,y,w,h);target.scissorTest=on;renderer.setRenderTarget(target)}else{renderer.setRenderTarget(null);renderer.setViewport(x/sx,y/sy,w/sx,h/sy);renderer.setScissor(x/sx,y/sy,w/sx,h/sy);renderer.setScissorTest(on)}};
 set(0,0,tw,th,false);renderer.clear();
 views.forEach((v,i)=>{const x=Math.round(v.x*sx),y=Math.round((Hh-v.y-v.h)*sy),w=Math.round(v.w*sx),h=Math.round(v.h*sy);
  set(x,y,w,h,true);VH.value=h;if(i)renderer.shadowMap.autoUpdate=false;renderer.render(scene,v.cam)});
 renderer.shadowMap.autoUpdate=sa;set(0,0,tw,th,false);renderer.autoClear=ac;
 if(pyr){scene.scale.x=1;scene.updateMatrixWorld()}}
if(comp){const rp=comp.passes[0],orig=rp.render.bind(rp);rp.render=function(r,wb,rb,dt,mk){if(views.length)drawViews(this.renderToScreen?null:rb);else orig(r,wb,rb,dt,mk)}}
HO.render=()=>{if(!views.length)return false;if(comp&&(!c.renderInfo||c.renderInfo().comp))comp.render();else drawViews(null);return true};
HO.multi=()=>views.length>0;
/* HTML labels: project through whichever segment shows the point */
const _p=new V3();
HO.project=v=>{if(S.mode=='pyramid'){v.z=2;return v}
 for(const w of views){_p.copy(v).project(w.cam);if(_p.z<1&&Math.abs(_p.x)<=1&&Math.abs(_p.y)<=1){const X=w.x+(_p.x*.5+.5)*w.w,Y=w.y+(-_p.y*.5+.5)*w.h;return v.set(X/innerWidth*2-1,1-Y/innerHeight*2,_p.z)}}
 v.z=2;return v};

/* ---------- per-frame ---------- */
const _R=new V3(),_U=new V3(),_N=new V3(),_S=new V3(),_e=new V3(),_a=new V3(),_b=new V3(),_c=new V3(),_q=new T.Quaternion(),_t=new V3();
HO.frame=function(now,dt){
 const k=1-Math.exp(-dt*5),red=reduceQ.matches;
 H.amt=(H.amt||0)+((H.on?1:0)-(H.amt||0))*(red?1:1-Math.exp(-dt*6));if(!H.on&&H.amt<.01)H.amt=0;
 const sty=U.uStyle.value,soft=sty>1.5&&sty!=3?.55:1;
 fxA+=((H.on&&S.fx?1:0)-fxA)*(red?1:k);if(fxA<.002)fxA=0;
 FA.value=fxA*soft*HO.dk.obj;HFX.value=fxA*soft*.85*HO.dk.fres;dust.material.uniforms.uM.value=red?0:1;VH.value=renderer.domElement.height;
 const showRig=fxA>0&&S.mode!='pyramid';
 col.visible=dust.visible=proj.visible=emitter.visible=showRig;
 if(fxPass){fxPass.enabled=fxA>0&&HO.dk.pass>0;fxPass.uniforms.uA.value=fxA*soft*(S.mode=='pyramid'?.4:1);fxPass.uniforms.uPR.value=renderer.getPixelRatio();fxPass.uniforms.uR.value=red?1:0}
 if(fxA>0&&now-wrapT>1500){wrapT=now;wrapAll()}
 /* a hologram lives in the dark: deep obsidian void instead of the sky while it is on */
 if(H.on){if(scene.background!==VOID){bgKeep=scene.background;scene.background=VOID}}else if(scene.background===VOID){scene.background=bgKeep;bgKeep=null}
 H.orbit=H.on&&S.mode!='window'?1:0;
 const B=document.body,md=H.on?S.mode:'';B.classList.toggle('holo-win',md=='window');B.classList.toggle('holo-table',md=='table');B.classList.toggle('holo-pyr',md=='pyramid');B.classList.toggle('holo-half',md=='table'&&foldNow()=='half');B.classList.toggle('holo-fx',!!(H.on&&S.fx&&S.mode!='pyramid'));
 views=[];floor.visible=back.visible=false;box.visible=false;HO.stageInfo=null;
 if(!H.on&&H.amt<.01){hingeLine(null);pyrUI(false);if(dirty){dirty=0;cam.updateProjectionMatrix()}return}
 if(H.on&&S.mode=='pyramid'){hingeLine(null);pyrUI(true);pyramid();return}
 pyrUI(false);
 if(H.on&&S.mode=='table'){const fl=foldNow()=='flat',e=eye(now,dt,fl);HO.eye=e;table_(e,fl);return}
 hingeLine(null);const e=eye(now,dt,false);HO.eye=e;windowMode(e)};

/* 3D Window: the screen is the glass of a deep holographic chamber; the map floats across the glass plane so
   tall peaks and towers physically pop OUT toward the viewer while the chamber recedes deep behind it. */
function windowMode(e){
 cam.updateMatrixWorld();_R.setFromMatrixColumn(cam.matrixWorld,0);_U.setFromMatrixColumn(cam.matrixWorld,1);_N.setFromMatrixColumn(cam.matrixWorld,2);_q.copy(cam.quaternion);
 const d=cam_.dist,g=Math.min(.45,d*.15),tf=Math.tan(cam.fov*PI/360),hs=(d-g)*tf,ws=hs*cam.aspect,W=innerWidth,Hh=innerHeight;
 _S.copy(cam.position).addScaledVector(_N,-(d-g));                      /* glass plane right across the front of the map: peaks pop OUT, chamber recedes IN, map stays centered */
 const kw=2*ws/(W/S.pxmm),De=clamp(e.D*kw,d*.75,d*1.12);                /* prevent telephoto flattening on narrow phone screens */
 const dx=clamp(e.dx,-1.25,1.25),dy=clamp(e.dy,-1.05,1.05);
 _e.copy(_S).addScaledVector(_N,De).addScaledVector(_R,dx*De).addScaledVector(_U,dy*De);
 _e.lerp(cam.position,1-H.amt);                                         /* smooth glide from the orbit camera */
 _S.addScaledVector(_R,vo.x/W*2*ws).addScaledVector(_U,-vo.y/Hh*2*hs);  /* keep room for the open card */
 _a.copy(_S).addScaledVector(_R,-ws).addScaledVector(_U,-hs);_b.copy(_S).addScaledVector(_R,ws).addScaledVector(_U,-hs);_c.copy(_S).addScaledVector(_R,-ws).addScaledVector(_U,hs);
 const depth=Math.max(ws,hs)*1.75+2.5,eg=_t.subVectors(_e,_S).length();
 kooima(cam,_a,_b,_c,_e,Math.max(.02,Math.min(cam.near*2,De*.06)),eg+depth+60);dirty=1;
 const op=H.amt*(U.uStyle.value>1.5&&U.uStyle.value!=3?.8:1);
 box.visible=op>.01;if(box.visible){box.position.copy(_S);box.quaternion.copy(_q);box.scale.set(ws,hs,depth);box.material.uniforms.uS.value.copy(box.scale);box.material.uniforms.uA.value=op*1.15}}

/* Tabletop. Physical layout in mm (x right, y up from the floor screen, z toward the viewer), then mapped
   into the world so the map's centre sits on the floor screen's centre at a size that fills it. */
function table_(e,flat){
 const p=S.pxmm,W=innerWidth,Hh=innerHeight,cx=W/2;let L,mm,Fc,rmm,n0,rects;
 if(flat){
  L={kind:'flat',real:false,a:{x:0,y:0,w:W,h:Hh}};const cy=Hh/2;
  mm=(r,x,y)=>_t.set((x-cx)/p,0,(y-cy)/p);
  rmm=.44*Math.min(W/p,Hh/p);   /* the whole map fits on the screen, with a little room round it */
  Fc=new V3(0,0,Hh>W*1.3?Hh/p*.06:0);          /* tall screen: a little toward the viewer */
  const e0=46*PI/180;n0=[new V3(0,Math.sin(e0),Math.cos(e0)),new V3(0,Math.cos(e0),-Math.sin(e0))];rects=[L.a]}
 else{
  L=halfLayout();const th=hingeDeg()*PI/180;
  if(L.kind=='laptop'){const sn=Math.sin(th),cs=Math.cos(th),hy=L.h;
   mm=(r,x,y)=>r===L.b?_t.set((x-cx)/p,0,(y-hy)/p):_t.set((x-cx)/p,(hy-y)/p*sn,(hy-y)/p*cs);
   const Df=L.b.h/p,Wf=L.b.w/p,gap=(L.b.y-hy)/p;
   /* the map floats a little above the floor, close to the hinge, so it rises into the back wall's view too
      and stays clear of the floor screen's bottom edge */
   rmm=.5*Math.min(Wf*.9,Df*1.25);Fc=new V3((L.b.x+L.b.w/2-cx)/p,Df*.16,gap+Df*.42);
   const e0=40*PI/180;n0=[new V3(0,Math.sin(e0),Math.cos(e0)),new V3(0,Math.cos(e0),-Math.sin(e0))];rects=[L.b,L.a]}
  else{const s2=Math.sin(th/2),c2=Math.cos(th/2),hx=L.h,yb=L.a.y+L.a.h;
   mm=(r,x,y)=>{const a=Math.abs(x-hx)/p,v=(yb-y)/p;return _t.set(r===L.a?-a*s2:a*s2,v,a*c2)};
   const sw=L.a.w/p,sh=L.a.h/p;rmm=.4*Math.min(sw*1.1,sh);Fc=new V3(0,sh*.22,-rmm*1.05);   /* map on a shelf behind the corner */
   const e0=30*PI/180;n0=[new V3(0,Math.sin(e0),Math.cos(e0)),new V3(0,Math.cos(e0),-Math.sin(e0))];rects=[L.a,L.b]}}
 HO.layout=L;
 const fitv=c.fitV()||8,zoom=clamp(fitv/Math.max(.02,cam_.dist),.4,40),m=rmm/3.2*zoom;   /* mm per world unit */
 const az=cam_.az,ca=Math.cos(az),sa=Math.sin(az),tx=cam_.tgt.x,tz=cam_.tgt.z;
 const toW=(v,o)=>{const x=(v.x-Fc.x)/m,z=(v.z-Fc.z)/m;return o.set(x*ca+z*sa+tx,(v.y-Fc.y)/m,-x*sa+z*ca+tz)};
 const em=n0[0].clone().addScaledVector(XA,clamp(e.dx,-1.25,1.25)).addScaledVector(n0[1],clamp(e.dy,-.68,.95)).normalize();
 /* keep eye strictly above the tabletop plane (>= ~18 deg) so tilting never dips under the floor or clips the map */
 em.y=Math.max(.32,em.y);if(!flat)em.z=Math.max(.35,em.z);
 em.normalize().multiplyScalar(e.D).add(Fc);
 toW(em,_e);const ed=e.D/m;
 rects.forEach((r,i)=>{toW(mm(r,r.x,r.y+r.h),_a);toW(mm(r,r.x+r.w,r.y+r.h),_b);toW(mm(r,r.x,r.y),_c);
  kooima(vc[i],_a,_b,_c,_e,Math.max(.02,Math.min(.2,ed*.04)),ed+140);views.push({x:r.x,y:r.y,w:r.w,h:r.h,cam:vc[i]})});
 /* the main camera follows the floor view (labels, billboards) */
 const f=views[0].cam;cam.position.copy(f.position);cam.quaternion.copy(f.quaternion);cam.updateMatrixWorld(true);cam.matrixWorldInverse.copy(f.matrixWorldInverse);cam.projectionMatrix.copy(f.projectionMatrix);cam.projectionMatrixInverse.copy(f.projectionMatrixInverse);dirty=1;
 floor.visible=true;floor.material.uniforms.uO.value.set(tx,tz);floor.material.uniforms.uK.value=.4+.6*H.amt;
 back.visible=!flat;back.position.set(tx-sa*7,0,tz-ca*7);back.rotation.y=az;
 hingeLine(flat?null:L);
 HO.stageInfo={kind:L.kind,real:L.real,hinge:flat?0:hingeDeg(),mmPerUnit:m,eyeMm:em.toArray().map(x=>+x.toFixed(1))}}

/* Pyramid: four views around a centre square for a clear four-sided pyramid (point down) on the screen.
   Each view looks at the map from one side, slightly from above, filling its cell; the world is mirrored
   so the reflection reads the right way round. */
const NDC=[0,1,2,3].map(()=>new T.Matrix4());
function pyrCells(){const W=innerWidth,Hh=innerHeight,q=Math.floor(Math.min(W,Hh)*.94/3),x0=W/2,y0=Hh/2;return{q,x0,y0}}
function pyramid(){
 const {q,x0,y0}=pyrCells();
 const cells=[[x0-q/2,y0+q/2,0,PI],[x0-q/2,y0-1.5*q,PI,0],[x0-1.5*q,y0-q/2,-PI/2,PI/2],[x0+q/2,y0-q/2,PI/2,-PI/2]];
 const fitv=c.fitV()||8,dist=11*clamp(cam_.dist/fitv,.45,2),el=.42,tg=cam_.tgt,ty=tg.y+.15;
 cells.forEach(([x,y,da,phi],i)=>{const k=vc[i],a=cam_.az+da;
  k.fov=36;k.aspect=1;k.near=.05;k.far=200;k.updateProjectionMatrix();
  /* the world is mirrored (scene.scale.x=-1) while these draw, so mirror the camera too: the image is
     flipped left-right, and the pyramid's reflection flips it back */
  k.position.set(-(tg.x+Math.sin(a)*Math.cos(el)*dist),ty+Math.sin(el)*dist,tg.z+Math.cos(a)*Math.cos(el)*dist);k.lookAt(-tg.x,ty,tg.z);k.updateMatrixWorld(true);
  k.projectionMatrix.premultiply(NDC[i].makeRotationZ(phi));k.projectionMatrixInverse.copy(k.projectionMatrix).invert();
  views.push({x,y,w:q,h:q,cam:k})});
 dirty=1}

/* thin hinge marker for a simulated fold */
const hl=document.createElement('div');hl.id='holoHinge';hl.setAttribute('aria-hidden','true');document.body.appendChild(hl);
function hingeLine(L){const show=!!(L&&!L.real);hl.hidden=!show;if(!show)return;
 if(L.kind=='laptop')hl.style.cssText=`left:0;right:0;top:${L.h-1}px;height:2px;width:auto;bottom:auto`;else hl.style.cssText=`top:0;bottom:0;left:${L.h-1}px;width:2px;height:auto;right:auto`}

/* pyramid overlay: a faint square where the pyramid's point goes, and one small exit button that fades */
const pz=document.createElement('div');pz.id='holoPyr';pz.hidden=true;
pz.innerHTML='<i class="sq"></i><button class="ex" aria-label="Leave pyramid mode">×</button><p class="pt">Stand the pyramid point-down on the square</p>';
document.body.appendChild(pz);let pyrOn=false,pyrT=0;
/* Safari can leave the bars unpainted after they come back from the black pyramid screen: make it draw them again */
function repaint(){const els=[...document.querySelectorAll('#bottom,#hud,#labels,#dest,#places,#style')];els.forEach(e=>{e.style.willChange='transform';e.style.transform='translateZ(0)'});requestAnimationFrame(()=>requestAnimationFrame(()=>els.forEach(e=>{e.style.willChange='';e.style.transform=''})));setTimeout(()=>dispatchEvent(new Event('resize')),60)}
function pyrUI(on){
 if(on!==pyrOn){pyrOn=on;pz.hidden=!on;if(on){pyrT=performance.now();pz.classList.remove('dim');show(false)}else repaint()}
 if(!on)return;const {q,x0,y0}=pyrCells(),sq=pz.querySelector('.sq');sq.style.cssText=`left:${x0-q/2}px;top:${y0-q/2}px;width:${q}px;height:${q}px`;
 if(!pz.classList.contains('dim')&&performance.now()-pyrT>4000)pz.classList.add('dim')}
pz.querySelector('.ex').onclick=()=>{setMode(prevMode||'window');show(true)};
addEventListener('pointerdown',()=>{if(pyrOn){pyrT=performance.now();pz.classList.remove('dim')}},true);

/* ---------- panel ---------- */
const css=document.createElement('style');css.textContent=`
#holoP{position:fixed;z-index:7;top:calc(var(--st) + 16px);right:calc(var(--sr) + 60px);width:min(360px,calc(100vw - var(--sr) - 72px));max-height:calc(100vh - var(--st) - 32px);overflow:auto;padding:16px 16px 14px;border-radius:28px;font-size:14px;opacity:0;transform:translateY(-8px) scale(.97);pointer-events:none;transition:opacity .25s,transform .45s cubic-bezier(.3,1.4,.45,1);-webkit-user-select:none;user-select:none}
#holoP.on{opacity:1;transform:none;pointer-events:auto}
/* the main buttons (Recenter, Turn off) come straight after the title, so they are never below the fold; the panel paints as one layer so scrolling leaves no ghost outline */
#holoP{display:flex;flex-direction:column;contain:paint;isolation:isolate;will-change:transform,opacity;overscroll-behavior:contain}#holoP>*{order:2;flex:none}#holoP>.eb.top,#holoP>h3{order:0}#holoP>.btns{order:1;margin:8px 0 2px}
@media (orientation:portrait) and (max-width:600px){html body #holoP{max-height:min(64vh,560px)}}
#holoP.gl{background:linear-gradient(160deg,rgba(255,255,255,.16),rgba(255,255,255,.04) 45%,rgba(255,255,255,.07)),rgba(8,14,22,.62);backdrop-filter:blur(20px) saturate(1.8);-webkit-backdrop-filter:blur(20px) saturate(1.8)}
#holoP h3{font:500 27px/1.05 var(--serif,Georgia,serif);margin:0 40px 2px 0;color:#f1fbff;letter-spacing:.004em}
#holoP .eb{margin:10px 0 7px;font:600 10px/1.2 Inter,sans-serif;letter-spacing:.2em;text-transform:uppercase;color:rgba(200,232,242,.62)}
#holoP .eb.top{margin:0 0 2px;color:#7fe9ff}
#holoP .x{position:absolute;top:6px;right:8px;width:40px;height:40px;min-height:40px;font-size:22px;border-radius:50%}
#holoP .tip{margin:0 0 10px;color:#cfe3ea;font-size:13px;line-height:1.4}
#holoP .seg{display:flex;gap:4px;padding:3px;border-radius:16px;background:rgba(255,255,255,.07);margin-bottom:10px}
#holoP .seg button{flex:1;min-height:38px;border-radius:13px;font-size:13px;color:#d6e6ec}
#holoP .seg button[aria-pressed=true]{background:rgba(127,233,255,.2);color:#fff;box-shadow:inset 0 0 0 1px rgba(127,233,255,.6)}
#holoP .row{display:flex;align-items:center;gap:10px;margin:6px 0;min-height:36px}
#holoP .row>span:first-child{flex:0 0 auto;color:#d6e6ec}
#holoP input[type=range]{flex:1;accent-color:#7fe9ff;min-height:32px}
#holoP output{width:44px;text-align:right;color:#bff6ff;font-variant-numeric:tabular-nums}
#holoP label.ck{display:flex;align-items:center;gap:10px;min-height:38px;cursor:pointer;color:#e6f1f4}
#holoP input[type=checkbox]{width:20px;height:20px;accent-color:#7fe9ff;margin:0}
#holoP select{background:rgba(255,255,255,.08);color:#e6f1f4;border:1px solid rgba(255,255,255,.18);border-radius:10px;padding:4px 6px;font:inherit;font-size:13px;margin-left:auto}
#holoP .st{font-size:12px;color:#9fc3cc;margin:-4px 0 8px;min-height:0}#holoP .st:empty{display:none}
#holoP .btns{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
#holoP .btns button{min-height:38px;padding:0 12px;border-radius:14px;background:rgba(255,255,255,.09);font-size:13px}
#holoP .btns button:hover{background:rgba(127,233,255,.18)}
#holoP details{margin-top:8px;color:#cfe3ea;font-size:13px}#holoP summary{cursor:pointer;min-height:40px;line-height:40px;font-weight:500;color:#e6f1f4}
#holoP .ruler{height:10px;margin:6px 0 2px;border:1px solid #7fe9ff;border-top:0;background:repeating-linear-gradient(90deg,rgba(127,233,255,.7) 0 1px,transparent 1px calc(100%/5))}
#holoP [hidden]{display:none!important}
#holoHinge{position:fixed;z-index:1;pointer-events:none;background:linear-gradient(90deg,rgba(0,0,0,.9),rgba(127,233,255,.35),rgba(0,0,0,.9));box-shadow:0 0 6px rgba(0,0,0,.8)}
#holoP .seg.sm button{min-height:34px;font-size:12.5px}
#holoP .mc{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:0 0 12px}
#holoP .mc button{display:flex;flex-direction:column;align-items:flex-start;justify-content:flex-start;gap:2px;text-align:left;min-height:104px;padding:11px 10px 10px;border-radius:18px;background:rgba(255,255,255,.075);box-shadow:inset 0 0 0 .5px rgba(255,255,255,.18);color:#e6f1f4;text-shadow:none}
#holoP .mc svg{width:26px;height:26px;margin:0 0 9px;color:#bff6ff;flex:none}
#holoP .mc button b{font-weight:600;font-size:14px;line-height:1.2}#holoP .mc button small{font-size:11.5px;line-height:1.28;color:#a9c9d2}
#holoP .mc button[aria-pressed=true]{background:linear-gradient(160deg,rgba(127,233,255,.44),rgba(127,233,255,.14));box-shadow:inset 0 0 0 1px rgba(180,244,255,.8),0 6px 18px rgba(0,0,0,.25)}
#holoP .mc button[aria-pressed=true] small{color:#e2f8fd}#holoP .mc button[aria-pressed=true] svg{color:#fff}
#holoP .mc button[aria-pressed=true] b::after{content:' ✓';color:#fff}
#holoP details.more{border-top:1px solid rgba(255,255,255,.12);margin-top:10px;padding-top:2px}
@media (orientation:landscape) and (max-height:620px){#holoP .mc button{min-height:88px;padding:9px 10px 8px}#holoP .mc svg{margin-bottom:6px}#holoP{width:min(430px,calc(100vw - var(--sr) - 72px));top:calc(var(--st) + 10px);max-height:calc(100vh - var(--st) - 20px)}}
@media (orientation:portrait) and (max-width:600px){#holoP{top:auto;bottom:calc(var(--sb) + 8px);left:8px;right:8px;width:auto;max-height:min(50vh,440px);border-radius:24px;padding:12px 14px 10px;transform:translateY(18px)}#holoP h3{font-size:22px}#holoP .eb{margin:6px 0 5px}#holoP .mc{gap:6px;margin-bottom:8px}#holoP .mc button{min-height:76px;padding:8px 9px}#holoP .mc svg{width:22px;height:22px;margin-bottom:4px}#holoP .mc button small{font-size:11px}#holoP .tip{font-size:12.5px;margin-bottom:6px}
 body:has(#holoP.on) #bottom,body:has(#holoP.on) #exag{opacity:0;pointer-events:none}body:has(#holoP.on) #bottom *{pointer-events:none}}
#holoP .src{font-size:12px;color:#7fe9ff;margin:-2px 0 8px;min-height:16px}
#holoP .hint2{font-size:12px;color:#9fc3cc;margin:-4px 0 8px;line-height:1.35}
body.holo-win #hint,body.holo-table #hint{display:none!important}
body.holo-win .vig,body.holo-table .vig,body.holo-pyr .vig{opacity:0}
body.holo-pyr{background:#000}
body.holo-pyr #labels,body.holo-pyr #hud,body.holo-pyr #bottom,body.holo-pyr #hint,body.holo-pyr #card,body.holo-pyr #fcam,body.holo-pyr #toast,body.holo-pyr #hunt,body.holo-pyr #coach,body.holo-pyr #holoBar{opacity:0!important;pointer-events:none!important}
body.holo:not(.holo-pyr) #bottom,body.holo:not(.holo-pyr) #exag,body.holo:not(.holo-pyr) #hunt{opacity:0;pointer-events:none}
body.holo:not(.holo-pyr) #bottom *{pointer-events:none}
#holoFx{position:fixed;inset:0;z-index:1;pointer-events:none;opacity:0;transition:opacity .45s;
 background:repeating-linear-gradient(0deg,rgba(127,233,255,.045) 0 1px,transparent 1px 3px);
 box-shadow:inset 0 0 64px rgba(127,233,255,.16),inset 0 0 1px rgba(127,233,255,.35)}
body.holo-fx #holoFx{opacity:1}
@media (prefers-reduced-motion:reduce){#holoFx{background:none}}
#holoBar{position:fixed;z-index:6;left:50%;bottom:calc(var(--sb) + 12px);transform:translate(-50%,16px);display:flex;flex-direction:column;align-items:center;gap:6px;max-width:calc(100vw - 16px);opacity:0;pointer-events:none;transition:opacity .3s,transform .4s cubic-bezier(.3,1.35,.45,1)}
#holoBar.on{opacity:1;transform:translate(-50%,0);pointer-events:auto}
body.holoP-on #holoBar{opacity:0;pointer-events:none}
#holoBar .hb-st{font:500 11.5px/1.2 Inter,sans-serif;letter-spacing:.03em;color:#bff6ff;padding:3px 10px;border-radius:12px;background:rgba(4,12,20,.72);box-shadow:inset 0 0 0 .5px rgba(127,233,255,.3);white-space:nowrap}
#holoBar .hb-st:empty{display:none}
#holoBar .hb-row{display:flex;align-items:center;gap:3px;padding:4px;border-radius:26px;background:rgba(6,14,22,.82);box-shadow:inset 0 1px .5px rgba(180,244,255,.42),inset 0 0 0 .5px rgba(127,233,255,.28),0 10px 28px rgba(0,0,0,.45)}
#holoBar button{min-height:38px;padding:0 11px;border-radius:20px;font:500 12.5px/1 Inter,sans-serif;color:#cfe6ee;white-space:nowrap;text-shadow:none;transition:background .25s,color .25s}
#holoBar button[aria-pressed=true]{background:linear-gradient(160deg,rgba(127,233,255,.42),rgba(127,233,255,.16));color:#fff;font-weight:600;box-shadow:inset 0 0 0 1px rgba(180,244,255,.7)}
#holoBar .hb-sep{width:1px;height:20px;background:rgba(127,233,255,.22);margin:0 2px;flex:none}
#holoBar .hb-ic{width:38px;padding:0;display:grid;place-items:center;font-size:15px}
#holoBar .hb-off{color:#ffb4b4}
@media (max-width:400px){#holoBar button{padding:0 9px;font-size:12px}#holoBar .hb-ic{width:34px}}
#holoPyr{position:fixed;inset:0;z-index:8;pointer-events:none}
#holoPyr .sq{position:absolute;border:1px dashed rgba(127,233,255,.35);border-radius:2px;box-sizing:border-box;transition:opacity .8s}
#holoPyr .sq::after{content:'';position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px 0 0 -3px;border-radius:50%;background:rgba(127,233,255,.5)}
#holoPyr .ex{position:absolute;top:calc(env(safe-area-inset-top,0px) + 10px);right:calc(env(safe-area-inset-right,0px) + 10px);width:44px;height:44px;border-radius:50%;border:1px solid rgba(127,233,255,.4);background:rgba(0,0,0,.5);color:#bff6ff;font-size:24px;line-height:40px;pointer-events:auto;transition:opacity .8s;cursor:pointer}
#holoPyr .pt{position:absolute;left:0;right:0;bottom:calc(env(safe-area-inset-bottom,0px) + 12px);margin:0;text-align:center;color:#7fe9ff;font-size:13px;transition:opacity .8s}
#holoDg{position:fixed;left:calc(env(safe-area-inset-left,0px) + 8px);bottom:calc(env(safe-area-inset-bottom,0px) + 8px);z-index:60;display:none;max-width:min(94vw,520px);opacity:.92;background:rgba(0,0,0,.78);color:#bff;border:1px solid rgba(127,233,255,.4);border-radius:10px;padding:6px 8px;font:11px/1.35 ui-monospace,Menlo,monospace;-webkit-user-select:text;user-select:text}
#holoDg.on{display:block}@media (min-width:700px){#holoDg{max-width:min(44vw,440px)}}#holoDg .hd{display:flex;gap:8px;align-items:center;margin-bottom:3px}#holoDg .hd b{flex:1}#holoDg button{background:rgba(127,233,255,.18);color:#fff;border:0;border-radius:6px;padding:4px 10px;font:inherit;min-height:28px}#holoDg pre{margin:0;white-space:pre-wrap;word-break:break-word}
@media (orientation:landscape){#holoPyr .pt{left:auto;right:calc(50vw + 47vh + 10px);bottom:auto;top:50%;transform:translateY(-50%);width:max(90px,min(220px,calc(50vw - 47vh - 24px)));text-align:right;font-size:14px;line-height:1.4;box-sizing:border-box;padding:0 6px}}
@media (orientation:landscape) and (min-width:1000px){#holoPyr .pt{left:max(12px,calc(50vw - 47vh - 250px));width:min(220px,calc(50vw - 47vh - 40px));text-align:right;font-size:15px}}
@media (orientation:portrait){#holoPyr .pt{bottom:auto;top:calc(env(safe-area-inset-top,0px) + 18px);padding:0 64px}}
#holoPyr.dim .ex{opacity:.22}#holoPyr.dim .pt,#holoPyr.dim .sq{opacity:0}
`;document.head.appendChild(css);
const fxEl=document.createElement('div');fxEl.id='holoFx';fxEl.setAttribute('aria-hidden','true');document.body.appendChild(fxEl);
const HB=document.createElement('div');HB.id='holoBar';HB.setAttribute('role','toolbar');HB.setAttribute('aria-label','Hologram controls');
HB.innerHTML='<span class="hb-st" aria-live="polite"></span><div class="hb-row"><button data-m="window" aria-pressed="true">Window</button><button data-m="table">Tabletop</button><button data-m="pyramid">Pyramid</button><i class="hb-sep" aria-hidden="true"></i><button class="hb-ic re" aria-label="Recenter" title="Recenter">⌖</button><button class="hb-ic opt" aria-label="Hologram settings" title="Hologram settings">⚙</button><button class="hb-ic hb-off off" aria-label="Turn off hologram" title="Turn off hologram">×</button></div>';
document.body.appendChild(HB);
/* words for the device in hand: a laptop or desktop has no tilt sensor, a tablet is not a phone */
const DEV=(()=>{const t=(navigator.maxTouchPoints||0)>0&&matchMedia('(pointer:coarse)').matches;if(!t)return'computer';return Math.min(screen.width,screen.height)>=700?'tablet':'phone'})(),MOB=DEV!='computer';
const TIP=MOB?{window:`Hold the ${DEV} up about an arm’s length away, then move your head or tilt the ${DEV}. The map floats across the glass so peaks pop out.`,
 flat:`Lay the ${DEV} flat with the bottom edge toward you and look down at it at about 45°. Tilt it or drag to walk round the map.`,
 half:'Stand the phone like a small laptop: the bottom half is the floor, the top half the back wall. Look into the corner.',
 pyramid:`Dark room, full brightness. Lay the ${DEV} flat and stand a clear pyramid point-down on the square, then look from the side.`}
 :{window:'Sit about an arm’s length from the screen. With the camera on, move your head; otherwise move the mouse or drag on the map. Peaks pop out through the glass.',
 flat:'Tabletop is made for a phone or tablet lying flat. On this screen, drag on the map to walk round it as if it stood on a table.',
 half:'Half-folded is for a foldable phone standing like a small laptop.',
 pyramid:'Dark room, full brightness. Stand a clear pyramid point-down on the square and look from the side. It works best on a phone or tablet lying flat.'};
const P=document.createElement('div');P.id='holoP';P.className='gl';P.setAttribute('role','dialog');P.setAttribute('aria-label','Hologram settings');
P.innerHTML=`<p class="eb top">Holo Atlas</p><h3>Hologram</h3><button class="x" aria-label="Close">×</button>
<p class="eb">Choose a view</p>
<div class="mc" role="group" aria-label="Hologram mode">
 <button data-m="window"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="2.5" width="14" height="19" rx="3"/><path d="M12 7.6l3.4 2v4L12 15.6l-3.4-2v-4zM8.6 9.6l3.4 2 3.4-2M12 11.6v4"/></svg><b>3D Window</b><small>Hold it up and look in</small></button>
 <button data-m="table"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 16.5l9.5 4.5 9.5-4.5L12 12z"/><path d="M9.6 16.2V6.5L12 5l2.4 1.5v9.7M12 5v10.8"/></svg><b>Tabletop</b><small>Lay it down, the map stands up</small></button>
 <button data-m="pyramid"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.8L3 19.5h18z"/><path d="M12 2.8l2.6 16.7M12 2.8L9.4 19.5" opacity=".7"/></svg><b>Pyramid</b><small>With a clear pyramid on the screen</small></button></div>
<div class="tb"><p class="eb">How it stands</p><div class="seg sm" role="group" aria-label="Tabletop layout"><button data-f="flat">Flat on a table</button><button data-f="half">Half-folded</button></div><p class="hint2 fh"></p>
<div class="row hr"><span>Set hinge</span><input type="range" min="60" max="180" step="1" aria-label="Hinge angle"><output>110°</output></div></div>
<p class="tip"></p>
<p class="src" aria-live="polite"></p><div class="st ts"></div>
<div class="btns"><button class="re">Recenter</button><button class="cal">I'm 35 cm away</button><button class="off">Turn off hologram</button></div>
<details class="more"><summary>More settings</summary>
<p class="eb tk">Tracking</p><label class="ck tk"><input type="checkbox" class="trk"> Follow my face (front camera)</label>
<p class="eb">Picture</p><div class="row"><span>Depth</span><input type="range" min=".5" max="3.0" step=".05" class="gn" aria-label="Strength of the 3D effect"><output class="gno"></output></div>
<label class="ck"><input type="checkbox" class="fx"> Hologram light (scanlines and glow)</label>
<p class="eb">Fit and testing</p><label class="ck"><input type="checkbox" class="dg"> Show check panel (for testing)</label>
<div class="row"><span>Screen size</span><input type="range" min="2.5" max="10" step=".05" class="px" aria-label="Screen pixels per millimetre"><output class="pxo"></output></div><div class="ruler"></div><div class="hint2">Slide until the bar above is 5 cm long. Real size makes the depth right.</div></details>`;
document.body.appendChild(P);
const q=s=>P.querySelector(s),hin=q('.hr input'),trk=q('.trk'),fxc=q('.fx'),px=q('.px'),gn=q('.gn');
const SRC={face:'Following your face',tilt:`Following the ${DEV}’s tilt`,drag:'Following your finger',mouse:'Following the mouse',sway:MOB?'Tilt or drag to look around':'Move the mouse or drag to look around',still:'Drag to look around',debug:'Test input'};
function ui(){
 const fl=foldNow(),key=S.mode=='table'?fl:S.mode;
 q('.tip').textContent=TIP[key];P.querySelectorAll('[data-m]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m==S.mode));
 HB.querySelectorAll('[data-m]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m==S.mode));
 HB.classList.toggle('on',!!(H.on&&S.mode!='pyramid'));
 q('.tb').hidden=S.mode!='table';P.querySelectorAll('[data-f]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.f==fl));
 const ch=canHalf(),rs=realSegs();q('[data-f=half]').disabled=!ch;
 q('.fh').textContent=!ch?(!MOB?'Half-folded needs a foldable phone.':DEV=='tablet'?'Half-folded needs a foldable phone. On a tablet, lay it flat on the table.':bigScreen()?'Turn the phone sideways to half-fold it like a laptop.':'Half-folded needs the phone unfolded, held sideways.'):fl=='half'?(rs?'Fold detected. Safari can’t read the hinge angle, so set it below to match your phone.':'Stand it like a laptop: fold the top half up along the line, then set the hinge angle below to match.'):'';
 q('.hr').hidden=fl!='half'||S.mode!='table';hin.value=S.hinge;q('.hr output').textContent=hingeDeg()+'°';
 {const hh=S.mode=='pyramid'||S.mode=='table'&&fl=='flat';P.querySelectorAll('.tk').forEach(e=>e.hidden=hh);q('.ts').hidden=hh}
 trk.checked=S.track;fxc.checked=S.fx;px.value=S.pxmm;q('.pxo').textContent=S.pxmm.toFixed(2);q('.ruler').style.width=(50*S.pxmm)+'px';
 gn.value=S.gain;q('.gno').textContent='×'+S.gain.toFixed(2);status()}
function status(){const FT=window.FaceTrack,e=q('.ts'),sTxt=H.on&&S.mode!='pyramid'?SRC[src]||'':'';
 q('.src').textContent=sTxt;
 const hbs=HB.querySelector('.hb-st');if(hbs)hbs.textContent=sTxt;
 if(!e)return;
 e.textContent=!S.track?'Face tracking is off.':!FT?'':
  FT.state=='tracking'?`Tracking · your eyes are about ${Math.round((FT.mm||0)/10)} cm away`:FT.state=='calibrating'?'Hold still, finding the centre…':FT.state=='denied'?'Camera not allowed here, so face tracking is off.':FT.state=='search'?'Looking for your face…':FT.state=='loading'||FT.state=='asking'?'Starting the camera…':FT.state=='failed'||FT.state=='nocam'?'No camera available, so face tracking is off.':'';
 q('.cal').hidden=!(S.track&&FT&&FT.state=='tracking')}
setInterval(()=>{if(!document.hidden&&(P.classList.contains('on')||H.on))status()},600);
function show(on){P.classList.toggle('on',on);document.body.classList.toggle('holoP-on',on);if(window._zones){requestAnimationFrame(_zones);setTimeout(_zones,420)}if(!on)return;ui();
 /* keep the panel on one screen of a dual-screen device, clear of the hinge */
 const rs=realSegs();P.style.maxHeight=P.style.width='';
 if(rs){const L=halfLayout();if(L.kind=='laptop')P.style.maxHeight=Math.max(160,L.a.y+L.a.h-P.offsetTop-8)+'px';else P.style.width=Math.min(340,L.b.w-24)+'px'}}
/* Safari (iOS 13+) only gives motion data after DeviceOrientationEvent.requestPermission() is called inside a tap.
   Returns a promise so the camera can be asked for after the motion prompt is answered (two prompts at once can lose one). */
function askMotion(){
 const D=window.DeviceOrientationEvent;
 if(!D||!MOB){HO.motion='no sensor';return Promise.resolve()}
 if(typeof D.requestPermission!='function'){if(!HO.motion)HO.motion='not needed';return Promise.resolve()}
 if(HO.motion=='granted')return Promise.resolve();
 HO.motion='asking';
 try{return D.requestPermission().then(r=>{HO.motion=r;if(r!='granted')c.toast('Motion access wasn’t allowed — drag on the map to look around.',4200)}).catch(e=>{HO.motion='error: '+(e&&e.name||e);HO.lastErr=String(e&&e.message||e)})}
 catch(e){HO.motion='error: '+(e&&e.name||e);return Promise.resolve()}}
let prevMode=S.mode=='pyramid'?'window':S.mode;
const needsFace=()=>!!(H.on&&S.track&&S.mode!='pyramid'&&!(S.mode=='table'&&foldNow()=='flat'));
function syncCam(){if(!H.on)return;if(needsFace()&&!document.hidden){if(!(window.FaceTrack&&FaceTrack.live))c.faceOn(true)}else c.faceOff()}
function setMode(m){if(S.mode!='pyramid'&&m=='pyramid')prevMode=S.mode;S.mode=m;put('m3',m);syncCam();c.fitNow();ui();if(window._zones)requestAnimationFrame(_zones);
 if(m=='pyramid')c.toast('Pyramid: tap × to leave',2600)}
function setFold(f){S.fold=f;put('fold',f);syncCam();c.fitNow();ui()}
function setOn(on){
 H.on=on?1:0;put('',on?1:0);c.holoUI();c.ping(on?760:420);
 if(on){askMotion().then(()=>{syncCam()});if(posture()=='folded'&&realSegs()&&S.mode=='window'){S.mode='table';S.fold='half'}}
 else{c.faceOff();show(false);c.toast('Hologram off')}
 c.fitNow();ui();if(window._zones)requestAnimationFrame(_zones)}
document.addEventListener('visibilitychange',()=>{if(document.hidden)c.faceOff();else if(H.on)syncCam()});
/* compact floating dock clicks */
HB.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 if(b.dataset.m){setMode(b.dataset.m);c.ping(600)}
 else if(b.classList.contains('re')){if(window.FaceTrack)FaceTrack.recenter();G.has=0;H.tx=H.ty=0;c.toast('Re-centred')}
 else if(b.classList.contains('opt')){askMotion();show(true)}
 else if(b.classList.contains('off')){setOn(false)}});
/* once a mode is picked in the full sheet, get out of the way */
let lt=0;function later(){clearTimeout(lt);lt=setTimeout(()=>{if(P.classList.contains('on')&&!P.querySelector('details.more[open]'))show(false)},900)}
P.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 if(b.dataset.m){const m=b.dataset.m;setMode(m);c.ping(600);if(m!='table')later()}
 else if(b.dataset.f){if(!b.disabled){setFold(b.dataset.f);c.ping(560);later()}}
 else if(b.classList.contains('x'))show(false);
 else if(b.classList.contains('off')){setOn(false);show(false)}
 else if(b.classList.contains('re')){if(window.FaceTrack)FaceTrack.recenter();G.has=0;H.tx=H.ty=0;c.toast('Re-centred')}
 else if(b.classList.contains('cal')){const FT=window.FaceTrack;if(FT&&FT.mm0>0){FT.kd=clamp(350/FT.mm0,.4,2.5);put('kd',FT.kd.toFixed(3));c.toast('Distance calibrated')}}});
hin.oninput=()=>{S.hinge=+hin.value;put('hinge',S.hinge);q('.hr output').textContent=hingeDeg()+'°'};
trk.onchange=()=>{S.track=trk.checked;put('trk3',S.track?1:0);if(H.on){if(S.track)c.faceOn(true);else c.faceOff()}status()};
fxc.onchange=()=>{S.fx=fxc.checked;put('fx',S.fx?1:0)};
gn.oninput=()=>{S.gain=+gn.value;put('gain2',S.gain);q('.gno').textContent='×'+S.gain.toFixed(2)};
px.oninput=()=>{S.pxmm=+px.value;put('pxmm3',S.pxmm);q('.pxo').textContent=S.pxmm.toFixed(2);q('.ruler').style.width=(50*S.pxmm)+'px'};
addEventListener('keydown',e=>{if(e.key=='Escape'){if(P.classList.contains('on'))show(false);else if(pyrOn)setMode('window')}});
/* the hologram button: first tap turns Hologram ON unobstructed with the compact floating bar;
   tapping again opens/closes the full settings drawer. */
const hb=$('#holo');if(hb)hb.onclick=()=>{if(!H.on){setOn(true)}else{askMotion();show(!P.classList.contains('on'))}};
/* hologram left on from last time: Safari needs a fresh tap before it gives motion or camera access */
if(H.on){ui();if(S.track&&!(window.DeviceOrientationEvent&&DeviceOrientationEvent.requestPermission))c.faceOn(true);
 const once=()=>{removeEventListener('touchend',once,true);removeEventListener('click',once,true);if(!H.on)return;askMotion().then(()=>{if(H.on&&S.track&&window.FaceTrack&&!FaceTrack.live)c.faceOn(true)})};addEventListener('touchend',once,true);addEventListener('click',once,true)}

/* ---------- check panel: what the hologram sees, so a test on a real phone says exactly what fails ---------- */
const DG=document.createElement('div');DG.id='holoDg';DG.setAttribute('aria-live','off');
DG.innerHTML='<div class="hd"><b>Check panel</b><button class="cp">Copy</button><button class="cx" aria-label="Close check panel">×</button></div><pre></pre>';
document.body.appendChild(DG);
const dgc=q('.dg'),dpre=DG.querySelector('pre');
let dgOn=/[?&]check\b/.test(location.search)||get('dg','0')==='1';
const f1=x=>x==null||isNaN(x)?'–':(+x).toFixed(1);
function dgText(){
 const now=performance.now(),FT=window.FaceTrack,rs=realSegs(),sz=new T.Vector2();renderer.getSize(sz);
 const errs=(window._errs||[]).slice(-4),ri=c.renderInfo?c.renderInfo():null;
 return[
 'Build   '+(A.build||'dev')+(ri?'  '+ri.gl:''),
 ...(ri?['Render  safe '+(ri.safe?'ON'+(ri.safeReason?' ('+ri.safeReason+')':''):'off')+'  pr '+ri.pr+'  sh '+(ri.shadows?ri.shadowSize:'off')+'  pmrem '+(ri.pmrem?'on':'off')+'  comp '+(ri.comp?'on':'off')+'  geo '+ri.geoms+'  tex '+ri.texs]:[]),
 'Screen  '+innerWidth+'×'+innerHeight+'  map '+sz.x+'×'+sz.y+(sz.x!==innerWidth||sz.y!==innerHeight?'  (MISMATCH)':'')+'  dpr '+devicePixelRatio,
 'Turned  '+scrAngle()+'°  fold '+(posture()||'unknown')+'  screens '+(rs?rs.length:1),
 'Holo    '+(H.on?'on':'off')+'  mode '+S.mode+(S.mode=='table'?' ('+foldNow()+')':'')+'  fps '+(dfps?dfps.toFixed(0):'–'),
 'Eye     '+src+'  x '+f1(ex)+' y '+f1(ey)+'  depth ×'+S.gain.toFixed(2),
 'Motion  '+(HO.motion||'not asked')+'  events '+(G.raw||0)+(G.rt?'  last '+((now-G.rt)/1000).toFixed(1)+'s ago':'')+'  tilt '+f1(G.b)+'° / '+f1(G.g)+'°',
 'Camera  '+(S.track?'':'(face off) ')+(FT?FT.state+(FT.err?' · '+FT.err:'')+(FT.live?'  '+(FT.dg||'?')+'  video '+(FT.vw||0)+'×'+(FT.vh||0)+'  frames '+(FT.n||0)+'  faces '+(FT.hits||0):''):'not loaded'),
 ...(FT&&FT.lastErr?['  · detector: '+FT.lastErr]:[]),
 'Errors  '+(errs.length?'':'none'),...errs.map(e=>'  · '+e),
 navigator.userAgent.replace(/^Mozilla\/5\.0 /,'').slice(0,90)].join('\n')}
let dfps=0,dfn=0,dft=performance.now(),dfRaf=0;
function fl(){if(!dgOn){dfRaf=0;return}dfRaf=requestAnimationFrame(fl);if(document.hidden)return;dfn++;const n=performance.now();if(n-dft>1000){dfps=dfn*1000/(n-dft);dfn=0;dft=n}}
function dgShow(on){dgOn=on;put('dg',on?1:0);DG.classList.toggle('on',on);if(dgc)dgc.checked=on;if(on){dpre.textContent=dgText();if(!dfRaf){dfn=0;dft=performance.now();dfRaf=requestAnimationFrame(fl)}}else if(dfRaf){cancelAnimationFrame(dfRaf);dfRaf=0}}
setInterval(()=>{if(dgOn&&!document.hidden)dpre.textContent=dgText()},300);
dgc.onchange=()=>dgShow(dgc.checked);
DG.querySelector('.cx').onclick=()=>dgShow(false);
DG.querySelector('.cp').onclick=()=>{const t=dgText(),done=()=>c.toast('Check panel copied');
 if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(done,()=>{sel()});else sel();
 function sel(){const r=document.createRange();r.selectNodeContents(dpre);const g=getSelection();g.removeAllRanges();g.addRange(r);c.toast('Selected: tap Copy')}};
dgShow(dgOn);HO.check=dgText;

/* test hooks (?debug): _atlas.head(dx,dy,mm) pins the eye; _atlas.holo.set({...}) changes settings */
HO.head=(x,y,z)=>{dbg=x===undefined?null:{x:+x||0,y:+y||0,z:+z||Dnom}};
HO.set=o=>{const n=Object.assign({},o);delete n.on;Object.assign(S,n);if(o.on!==undefined&&!!o.on!==!!H.on)setOn(!!o.on);c.fitNow();ui()};
HO.panel=show;HO.ori=onOri;
if(A.debug)setTimeout(()=>{if(window._atlas){_atlas.head=HO.head;_atlas.holo=HO}},0);
HO.ok=true};
})();
