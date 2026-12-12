/* Holo Atlas · hologram stage.
   Head-coupled perspective ("fish-tank VR") in three layouts, all built on Kooima's generalised
   perspective projection: each physical screen rectangle gets an off-axis frustum from the viewer's eye.
     window  : the screen is a window into a box; the map sits behind the glass.
     stage   : a half-open foldable: bottom half = floor, top half = back wall (or two walls in a V
               in book posture); the map stands in the box the two screens make.
     pyramid : four mirrored views for a Pepper's-ghost pyramid reflector laid on the screen.
   The eye comes from front-camera face tracking (face.js: distance from the eyes' pixel separation,
   63 mm average IPD), falling back to device tilt or the mouse. See docs/hologram.md. */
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
/* settings, persisted under <key>-holo* */
const S={mode:get('mode','window'),hinge:+get('hinge',100),sim:get('sim','1')==='1',split:get('split','v'),
 track:get('track','0')==='1',fx:get('fx','1')==='1',pxmm:+get('pxmm',coarse?6.3:3.78)};
if(!['window','stage','pyramid'].includes(S.mode))S.mode='window';
if(!(S.hinge>=60&&S.hinge<=180))S.hinge=100;if(!(S.pxmm>=2&&S.pxmm<=12))S.pxmm=coarse?6.3:3.78;
{const kd=+get('kd',1);if(window.FaceTrack&&kd>.3&&kd<3)FaceTrack.kd=kd}
const Dnom=coarse?330:550;   /* assumed eye distance (mm) when the camera is not used */
HO.dk={obj:1,fres:1,pass:1};let auto=0,dbg=null,dirty=0,views=[],fxA=0;HO.S=S;

/* ---------- fold detection: Device Posture API + viewport segments ---------- */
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
function hingeDeg(){return posture()=='continuous'&&realSegs()?180:S.hinge}
function layout(){
 const W=innerWidth,Hh=innerHeight;let rs=realSegs();const real=!!rs;
 if(!rs)rs=S.split=='h'?[{x:0,y:0,w:W/2,h:Hh},{x:W/2,y:0,w:W/2,h:Hh}]:[{x:0,y:0,w:W,h:Hh/2},{x:0,y:Hh/2,w:W,h:Hh/2}];
 rs=rs.slice(0,2);
 if(Math.abs(rs[0].y-rs[1].y)>Math.abs(rs[0].x-rs[1].x)){rs.sort((a,b)=>a.y-b.y);return{kind:'laptop',real,a:rs[0],b:rs[1],h:(rs[0].y+rs[0].h+rs[1].y)/2}}
 rs.sort((a,b)=>a.x-b.x);return{kind:'book',real,a:rs[0],b:rs[1],h:(rs[0].x+rs[0].w+rs[1].x)/2}}
function onPosture(){
 if(!H.on)return;const f=posture()=='folded'&&realSegs();
 if(f&&S.mode=='window'){auto=1;setMode('stage',1);c.toast('Half-open: fold stage',2200)}
 else if(!f&&auto&&S.mode=='stage'){auto=0;setMode('window',1)}
 ui()}
try{if(navigator.devicePosture)navigator.devicePosture.addEventListener('change',onPosture)}catch(e){}
try{matchMedia('(device-posture: folded)').addEventListener('change',onPosture)}catch(e){}
addEventListener('resize',()=>setTimeout(onPosture,60));

/* ---------- Kooima generalised perspective projection ----------
   pa, pb, pc: lower-left, lower-right and upper-left corners of the physical screen (world space)
   pe: eye. The camera is rotated into the screen's basis and given the asymmetric frustum. */
const _vr=new V3(),_vu=new V3(),_vn=new V3(),_va=new V3(),_vb=new V3(),_vc=new V3(),_m4=new T.Matrix4();
function kooima(k,pa,pb,pc,pe,n,f){
 _vr.subVectors(pb,pa).normalize();_vu.subVectors(pc,pa).normalize();_vn.crossVectors(_vr,_vu).normalize();
 _va.subVectors(pa,pe);_vb.subVectors(pb,pe);_vc.subVectors(pc,pe);
 const d=Math.max(1e-4,-_va.dot(_vn)),s=n/d;
 k.position.copy(pe);k.quaternion.setFromRotationMatrix(_m4.makeBasis(_vr,_vu,_vn));k.updateMatrixWorld(true);
 k.projectionMatrix.makePerspective(_vr.dot(_va)*s,_vr.dot(_vb)*s,_vu.dot(_vc)*s,_vu.dot(_va)*s,n,f);
 k.projectionMatrixInverse.copy(k.projectionMatrix).invert();return d}
const vc=[0,1,2,3].map(()=>new T.PerspectiveCamera(38,1,.05,400));

/* eye input: face tracking (angles + calibrated distance), else tilt / mouse, else a debug override */
function eyeIn(face){
 const FT=window.FaceTrack;
 if(dbg)return{dx:dbg.x,dy:dbg.y,D:dbg.z,src:'debug'};
 if(face&&FT&&FT.mm>0)return{dx:clamp(FT.ax,-1.2,1.2),dy:clamp(FT.ay,-1.2,1.2),D:clamp(FT.mm,120,1500),src:'face'};
 return{dx:H.x*.5,dy:H.y*.4,D:Dnom,src:'tilt'}}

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
 float g=max(L(u.x/sp),L(u.y/sp));float ed=max(E(e.x),E(e.y));float fd=mix(1.,.28,clamp(-vP.z,0.,1.));
 float fl=vAx>.5&&vAx<1.5&&vP.y<0.?1.6:1.;gl_FragColor=vec4(uC,(g*.13*fl+ed*.3)*fd*uA);}`,{uS:{value:new V3(1,1,1)}})))})();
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
/* light column rising from the projector base, and dust drifting in the light */
const col=add(new T.Mesh(new T.CylinderGeometry(3.28,3.04,3.4,96,1,true).translate(0,1.7,0),addM(`varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 `uniform vec3 uC;uniform float uT,uA;varying vec2 vU;float h(float x){return fract(sin(x*127.1)*43758.5);}
 void main(){float a=vU.x*140.,s=h(floor(a));float w=smoothstep(.5,0.,abs(fract(a)-.5));float rise=fract(vU.y*1.3-uT*(.05+.1*s)+s*3.);
 float st=smoothstep(0.,.25,rise)*smoothstep(1.,.55,rise)*step(.62,s)*w;float b=pow(1.-vU.y,2.4);gl_FragColor=vec4(uC,(b*.045+st*b*.11)*uA);}`)));
const dust=(()=>{const n=coarse?260:420,P=new Float32Array(n*3),R=new Float32Array(n);
 for(let i=0;i<n;i++){const r=3*Math.sqrt(Math.random()),a=Math.random()*PI*2;P[i*3]=Math.cos(a)*r;P[i*3+1]=Math.random()*3.2;P[i*3+2]=Math.sin(a)*r;R[i]=Math.random()}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('aR',new T.BufferAttribute(R,1));
 return add(new T.Points(g,addM(`uniform float uT,uA,uVH,uM;attribute float aR;varying float vA;
 void main(){vec3 p=position;float t=uT*uM;p.y=mod(p.y+t*(.035+.07*aR),3.2);p.x+=sin(t*.3+aR*40.)*.12;p.z+=cos(t*.25+aR*31.)*.12;
 vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;float py=length(vec2(projectionMatrix[1][0],projectionMatrix[1][1]));
 gl_PointSize=clamp(uVH*py*.5*(.014+.018*aR)/max(-mv.z,.01),1.,9.);
 vA=uA*smoothstep(0.,.35,p.y)*smoothstep(3.2,2.,p.y)*(.3+.7*(.5+.5*sin(t*(1.+aR*2.)+aR*50.)));}`,
 `uniform vec3 uC;varying float vA;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(uC,smoothstep(.5,0.,d)*vA*.85);}`,{uVH:VH,uM:{value:1}})))})();

/* Fresnel edge glow on buildings and terrain: appended to every standard material's shader, driven by one uniform */
const HFX={value:0};
function wrap(m){if(!m||m._hfx||!m.isMeshStandardMaterial)return;m._hfx=1;const ob=m.onBeforeCompile,key=(ob?ob.toString():'')+'|hfx';
 m.onBeforeCompile=function(s,r){if(ob)ob.call(this,s,r);s.uniforms.uHFx=HFX;s.uniforms.uHFxC=HC;
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uHFx;uniform vec3 uHFxC;')
   .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\nif(uHFx>0.){float hf=1.-abs(dot(normalize(normal),normalize(vViewPosition)));totalEmissiveRadiance+=uHFxC*hf*hf*hf*uHFx;}')};
 m.customProgramCacheKey=()=>key;m.needsUpdate=true}
let wrapT=-9;function wrapAll(){scene.traverse(o=>{if(!o.material||o===floor)return;(Array.isArray(o.material)?o.material:[o.material]).forEach(wrap)})}

/* post pass: scanlines, interference shimmer, chromatic fringe, flicker and a cyan light wash */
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
const BLACK=new T.Color(0);
function drawViews(target){
 const W=innerWidth,Hh=innerHeight,tw=target?target.width:renderer.domElement.width,th=target?target.height:renderer.domElement.height,sx=tw/W,sy=th/Hh;
 const ac=renderer.autoClear,sa=renderer.shadowMap.autoUpdate,bg=scene.background,pyr=S.mode=='pyramid';
 renderer.autoClear=false;if(pyr){scene.background=BLACK;scene.scale.x=-1;renderer.setClearColor(0,1)}
 const set=(x,y,w,h,on)=>{if(target){target.viewport.set(x,y,w,h);target.scissor.set(x,y,w,h);target.scissorTest=on;renderer.setRenderTarget(target)}else{renderer.setRenderTarget(null);renderer.setViewport(x/sx,y/sy,w/sx,h/sy);renderer.setScissor(x/sx,y/sy,w/sx,h/sy);renderer.setScissorTest(on)}};
 set(0,0,tw,th,false);renderer.clear();
 views.forEach((v,i)=>{const x=Math.round(v.x*sx),y=Math.round((Hh-v.y-v.h)*sy),w=Math.round(v.w*sx),h=Math.round(v.h*sy);
  set(x,y,w,h,true);VH.value=h;if(i)renderer.shadowMap.autoUpdate=false;renderer.render(scene,v.cam)});
 renderer.shadowMap.autoUpdate=sa;set(0,0,tw,th,false);renderer.autoClear=ac;
 if(pyr){scene.background=bg;scene.scale.x=1;scene.updateMatrixWorld()}}
if(comp){const rp=comp.passes[0],orig=rp.render.bind(rp);rp.render=function(r,wb,rb,dt,mk){if(views.length)drawViews(this.renderToScreen?null:rb);else orig(r,wb,rb,dt,mk)}}
HO.render=()=>{if(!views.length)return false;if(comp)comp.render();else drawViews(null);return true};
HO.multi=()=>views.length>0;
/* HTML labels: project through whichever segment shows the point */
const _p=new V3();
HO.project=v=>{if(S.mode=='pyramid'){v.z=2;return v}
 for(const w of views){_p.copy(v).project(w.cam);if(_p.z<1&&Math.abs(_p.x)<=1&&Math.abs(_p.y)<=1){const X=w.x+(_p.x*.5+.5)*w.w,Y=w.y+(-_p.y*.5+.5)*w.h;return v.set(X/innerWidth*2-1,1-Y/innerHeight*2,_p.z)}}
 v.z=2;return v};

/* ---------- per-frame ---------- */
const _R=new V3(),_U=new V3(),_N=new V3(),_S=new V3(),_e=new V3(),_a=new V3(),_b=new V3(),_c=new V3(),_q=new T.Quaternion(),_t=new V3();
HO.frame=function(now,dt,face){
 const k=1-Math.exp(-dt*5),red=reduceQ.matches;
 const sty=U.uStyle.value,soft=sty>1.5&&sty!=3?.45:1;
 fxA+=((H.on&&S.fx?1:0)-fxA)*(red?1:k);if(fxA<.002)fxA=0;
 FA.value=fxA*soft*HO.dk.obj;HFX.value=fxA*soft*.55*HO.dk.fres;dust.material.uniforms.uM.value=red?0:1;VH.value=renderer.domElement.height;
 col.visible=dust.visible=fxA>0&&S.mode!='pyramid';
 if(fxPass){fxPass.enabled=fxA>0&&HO.dk.pass>0;fxPass.uniforms.uA.value=fxA*soft*(S.mode=='pyramid'?.5:1);fxPass.uniforms.uPR.value=renderer.getPixelRatio();fxPass.uniforms.uR.value=red?1:0}
 if(fxA>0&&now-wrapT>1500){wrapT=now;wrapAll()}
 H.orbit=H.on&&S.mode!='window'?1:0;
 const B=document.body;B.classList.toggle('holo-stage',H.on&&S.mode=='stage');B.classList.toggle('holo-pyr',H.on&&S.mode=='pyramid');
 views=[];floor.visible=back.visible=false;box.visible=false;
 if(H.on&&S.mode=='stage'){stage(face);hingeLine();return}
 if(H.on&&S.mode=='pyramid'){pyramid();hingeLine();return}
 hingeLine();
 if(!H.on&&H.amt<.01){if(dirty){dirty=0;cam.updateProjectionMatrix()}return}
 windowMode(face)};

function windowMode(face){
 cam.updateMatrixWorld();_R.setFromMatrixColumn(cam.matrixWorld,0);_U.setFromMatrixColumn(cam.matrixWorld,1);_N.setFromMatrixColumn(cam.matrixWorld,2);_q.copy(cam.quaternion);
 const d=cam_.dist,g=Math.min(2.2,d*.4),tf=Math.tan(cam.fov*PI/360),hs=(d-g)*tf,ws=hs*cam.aspect,W=innerWidth,Hh=innerHeight;
 _S.copy(cam.position).addScaledVector(_N,-(d-g));                       /* glass centre: in front of the map */
 const kw=2*ws/(W/S.pxmm);                                              /* world units per physical mm */
 const e=eyeIn(face);HO.eye=e;
 _e.copy(_N).addScaledVector(_R,e.dx).addScaledVector(_U,e.dy).normalize().multiplyScalar(e.D*kw).add(_S);
 _e.lerp(cam.position,1-H.amt);                 /* fades in from the orbit camera */
 _S.addScaledVector(_R,vo.x/W*2*ws).addScaledVector(_U,-vo.y/Hh*2*hs);   /* keep room for the open card */
 _a.copy(_S).addScaledVector(_R,-ws).addScaledVector(_U,-hs);_b.copy(_S).addScaledVector(_R,ws).addScaledVector(_U,-hs);_c.copy(_S).addScaledVector(_R,-ws).addScaledVector(_U,hs);
 const eg=_t.subVectors(_e,_S).length();kooima(cam,_a,_b,_c,_e,Math.max(cam.near,(eg-g-4)*.5),eg+40);dirty=1;   /* tight depth range: the eye can be far away */
 const op=H.amt*(U.uStyle.value>1.5&&U.uStyle.value!=3?.6:1);
 box.visible=op>.01;if(box.visible){box.position.copy(_S);box.quaternion.copy(_q);box.scale.set(ws,hs,g+3.8);box.material.uniforms.uS.value.copy(box.scale);box.material.uniforms.uA.value=op}}

function stage(face){
 const L=layout(),p=S.pxmm,th=hingeDeg()*PI/180,W=innerWidth,cx=W/2;HO.layout=L;
 let mm,Fc,rmm,Sc,n0;
 if(L.kind=='laptop'){const sn=Math.sin(th),cs=Math.cos(th),hy=L.h;
  mm=(r,x,y)=>r===L.b?_t.set((x-cx)/p,0,(y-hy)/p):_t.set((x-cx)/p,(hy-y)/p*sn,(hy-y)/p*cs);
  const Df=L.b.h/p,Wf=L.b.w/p,gap=(L.b.y-hy)/p;rmm=.46*Math.min(Wf,Df);Fc=new V3((L.b.x+L.b.w/2-cx)/p,0,gap+Df/2);
  Sc=Fc.clone();const e0=40*PI/180;n0=[new V3(0,Math.sin(e0),Math.cos(e0)),new V3(0,Math.cos(e0),-Math.sin(e0))]}
 else{const s2=Math.sin(th/2),c2=Math.cos(th/2),hx=L.h,yb=L.a.y+L.a.h;
  mm=(r,x,y)=>{const a=Math.abs(x-hx)/p,v=(yb-y)/p;return _t.set(r===L.a?-a*s2:a*s2,v,a*c2)};
  const sw=L.a.w/p,sh=L.a.h/p;rmm=.4*Math.min(sw*1.1,sh);Fc=new V3(0,sh*.22,-rmm*1.05);   /* map on a shelf behind the corner */
  Sc=Fc.clone();const e0=30*PI/180;n0=[new V3(0,Math.sin(e0),Math.cos(e0)),new V3(0,Math.cos(e0),-Math.sin(e0))]}
 const fitv=c.fitV()||8,zoom=clamp(fitv/Math.max(.02,cam_.dist),.4,40),m=rmm/3.2*zoom;   /* mm per world unit */
 const az=cam_.az,ca=Math.cos(az),sa=Math.sin(az),tx=cam_.tgt.x,tz=cam_.tgt.z;
 const toW=(v,o)=>{const x=(v.x-Fc.x)/m,z=(v.z-Fc.z)/m;return o.set(x*ca+z*sa+tx,(v.y-Fc.y)/m,-x*sa+z*ca+tz)};
 const e=eyeIn(face);HO.eye=e;
 const em=n0[0].clone().addScaledVector(new V3(1,0,0),e.dx).addScaledVector(n0[1],e.dy).normalize().multiplyScalar(e.D).add(Sc);
 toW(em,_e);const ed=e.D/m;
 (L.kind=='laptop'?[L.b,L.a]:[L.a,L.b]).forEach((r,i)=>{toW(mm(r,r.x,r.y+r.h),_a);toW(mm(r,r.x+r.w,r.y+r.h),_b);toW(mm(r,r.x,r.y),_c);
  kooima(vc[i],_a,_b,_c,_e,Math.max(.02,ed*.3),ed+140);views.push({x:r.x,y:r.y,w:r.w,h:r.h,cam:vc[i]})});
 /* the main camera follows the floor view (labels, billboards) */
 const f=views[0].cam;cam.position.copy(f.position);cam.quaternion.copy(f.quaternion);cam.updateMatrixWorld(true);cam.projectionMatrix.copy(f.projectionMatrix);cam.projectionMatrixInverse.copy(f.projectionMatrixInverse);dirty=1;
 floor.visible=true;floor.material.uniforms.uO.value.set(tx,tz);floor.material.uniforms.uK.value=.4+.6*H.amt;
 back.visible=true;back.position.set(tx-sa*7,0,tz-ca*7);back.rotation.y=az;
 HO.stageInfo={kind:L.kind,real:L.real,hinge:hingeDeg(),mmPerUnit:m,eyeMm:em.toArray().map(x=>+x.toFixed(1))}}

const NDC=[0,1,2,3].map(()=>new T.Matrix4());
function pyramid(){
 const W=innerWidth,Hh=innerHeight,q=Math.min(W,Hh)*.98/3,x0=W/2,y0=Hh/2;
 const cells=[[x0-q/2,y0+q/2,0,PI],[x0-q/2,y0-1.5*q,PI,0],[x0-1.5*q,y0-q/2,-PI/2,PI/2],[x0+q/2,y0-q/2,PI/2,-PI/2]];
 const fitv=c.fitV()||8,dist=9.2*clamp(cam_.dist/fitv,.15,3),el=.2,tg=cam_.tgt;
 cells.forEach(([x,y,da,phi],i)=>{const k=vc[i],a=cam_.az+da;
  k.fov=38;k.aspect=1;k.near=.05;k.far=100;k.updateProjectionMatrix();
  /* the world is mirrored (scene.scale.x=-1) while these draw, so mirror the camera too: the image is
     flipped left-right, and the pyramid's reflection flips it back */
  k.position.set(-(tg.x+Math.sin(a)*Math.cos(el)*dist),tg.y+Math.sin(el)*dist,tg.z+Math.cos(a)*Math.cos(el)*dist);k.lookAt(-tg.x,tg.y,tg.z);k.updateMatrixWorld(true);
  k.projectionMatrix.premultiply(NDC[i].makeRotationZ(phi));k.projectionMatrixInverse.copy(k.projectionMatrix).invert();
  views.push({x,y,w:q,h:q,cam:k})});
 dirty=1}

/* thin hinge marker for the simulated fold */
const hl=document.createElement('div');hl.id='holoHinge';hl.setAttribute('aria-hidden','true');document.body.appendChild(hl);
function hingeLine(){const L=H.on&&S.mode=='stage'?layout():null,show=!!(L&&!L.real);hl.hidden=!show;if(!show)return;
 if(L.kind=='laptop')hl.style.cssText=`left:0;right:0;top:${L.h-1}px;height:2px;width:auto;bottom:auto`;else hl.style.cssText=`top:0;bottom:0;left:${L.h-1}px;width:2px;height:auto;right:auto`}

/* ---------- panel ---------- */
const css=document.createElement('style');css.textContent=`
#holoP{position:fixed;z-index:7;top:calc(var(--st) + 72px);right:var(--sr);width:min(340px,calc(100vw - 24px));max-height:calc(100vh - var(--st) - 96px);overflow:auto;padding:14px 16px 14px;border-radius:24px;font-size:14px;opacity:0;transform:translateY(-8px) scale(.97);pointer-events:none;transition:opacity .25s,transform .45s cubic-bezier(.3,1.4,.45,1);-webkit-user-select:none;user-select:none}
#holoP.on{opacity:1;transform:none;pointer-events:auto}
#holoP.gl{background:linear-gradient(160deg,rgba(255,255,255,.16),rgba(255,255,255,.04) 45%,rgba(255,255,255,.07)),rgba(8,14,22,.62);backdrop-filter:blur(20px) saturate(1.8);-webkit-backdrop-filter:blur(20px) saturate(1.8)}
#holoP h3{font:500 18px/1.2 Sora,sans-serif;margin:0 40px 4px 0;color:#bff6ff}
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
#holoP .st{font-size:12px;color:#9fc3cc;margin:2px 0 8px 30px;min-height:16px}
#holoP .btns{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
#holoP .btns button{min-height:38px;padding:0 12px;border-radius:14px;background:rgba(255,255,255,.09);font-size:13px}
#holoP .btns button:hover{background:rgba(127,233,255,.18)}
#holoP details{margin-top:8px;color:#cfe3ea;font-size:13px}#holoP summary{cursor:pointer;min-height:32px;line-height:32px}
#holoP .ruler{height:10px;margin:6px 0 2px;border:1px solid #7fe9ff;border-top:0;background:repeating-linear-gradient(90deg,rgba(127,233,255,.7) 0 1px,transparent 1px calc(100%/5))}
#holoP [hidden]{display:none!important}
#holoHinge{position:fixed;z-index:1;pointer-events:none;background:linear-gradient(90deg,rgba(0,0,0,.9),rgba(127,233,255,.35),rgba(0,0,0,.9));box-shadow:0 0 6px rgba(0,0,0,.8)}
body.holo-pyr #labels,body.holo-pyr #hud>div:first-child,body.holo-pyr #bottom,body.holo-pyr .vig{opacity:0;pointer-events:none;transition:opacity .4s}
`;document.head.appendChild(css);
const TIP={window:'Hold the phone like a window. Move your head (or tilt it, or move the mouse) and the map stays put inside the screen.',
 stage:'Half-open the phone like a small laptop: the bottom screen is the floor, the top one the back wall. Look down at about 40° and move your head.',
 pyramid:'Lay the phone flat in a dark room and stand a clear four-sided pyramid, point down, on the centre. View it from the side.'};
const P=document.createElement('div');P.id='holoP';P.className='gl';P.setAttribute('role','dialog');P.setAttribute('aria-label','Hologram settings');
P.innerHTML=`<h3>Hologram</h3><button class="x" aria-label="Close">×</button><p class="tip"></p>
<div class="seg" role="group" aria-label="Hologram mode"><button data-m="window">Window</button><button data-m="stage">Fold stage</button><button data-m="pyramid">Pyramid</button></div>
<div class="fold"><div class="row"><span>Hinge</span><input type="range" min="60" max="180" step="1" aria-label="Hinge angle"><output>100°</output></div>
<label class="ck sim"><input type="checkbox"> Simulate fold<select aria-label="Split"><option value="v">Top / bottom</option><option value="h">Side by side</option></select></label><div class="st fs"></div></div>
<label class="ck"><input type="checkbox" class="trk"> Head tracking (front camera)</label><div class="st ts"></div>
<label class="ck"><input type="checkbox" class="fx"> Hologram light (scanlines, glow, dust)</label>
<div class="btns"><button class="re">Recenter</button><button class="cal">I'm 35 cm away</button><button class="off">Turn off</button></div>
<details><summary>Screen size</summary><div class="row"><span>px/mm</span><input type="range" min="2.5" max="10" step=".05" class="px" aria-label="Screen pixels per millimetre"><output class="pxo"></output></div><div class="ruler"></div><div>Adjust until the bar is 5 cm long. Real size makes the depth correct.</div></details>`;
document.body.appendChild(P);
const q=s=>P.querySelector(s),hin=q('.fold input[type=range]'),sim=q('.sim input'),spl=q('.sim select'),trk=q('.trk'),fxc=q('.fx'),px=q('.px');
function ui(){
 q('.tip').textContent=TIP[S.mode];P.querySelectorAll('.seg button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m==S.mode));
 const rs=realSegs();q('.fold').hidden=S.mode!='stage';hin.value=S.hinge;q('.fold output').textContent=hingeDeg()+'°';hin.disabled=hingeDeg()==180&&!!rs&&posture()=='continuous';
 sim.checked=S.sim||!rs;q('.sim').hidden=!!rs;spl.value=S.split;
 q('.fs').textContent=rs?`Fold detected${posture()?' ('+posture()+')':''}: ${rs[0].y!=rs[1].y?'floor + back wall':'two walls in a V'}`:'No fold detected, so the screen is split in two to try it.';
 trk.checked=S.track;fxc.checked=S.fx;px.value=S.pxmm;q('.pxo').textContent=S.pxmm.toFixed(2);q('.ruler').style.width=(50*S.pxmm)+'px';status()}
function status(){const FT=window.FaceTrack,e=q('.ts');if(!e)return;
 e.textContent=!S.track?(coarse?'Off: tilt the phone to look around.':'Off: move the mouse to look around.'):!FT?'':
  FT.state=='tracking'?`Tracking · your eyes are about ${Math.round((FT.mm||0)/10)} cm away`:FT.state=='denied'?'Camera refused: using tilt and mouse instead.':FT.state=='search'?'Looking for your face…':FT.state=='loading'||FT.state=='asking'?'Starting the camera…':FT.state=='failed'||FT.state=='nocam'?'Camera unavailable: using tilt and mouse.':'';
 q('.cal').hidden=!(S.track&&FT&&FT.state=='tracking')}
setInterval(()=>{if(P.classList.contains('on'))status()},700);
function show(on){P.classList.toggle('on',on);if(!on)return;ui();
 /* keep the panel on one screen of a dual-screen device, clear of the hinge */
 const rs=realSegs();P.style.maxHeight=P.style.width='';
 if(rs){const L=layout();if(L.kind=='laptop')P.style.maxHeight=Math.max(160,L.a.y+L.a.h-P.offsetTop-8)+'px';else P.style.width=Math.min(340,L.b.w-24)+'px'}}
function setMode(m,quiet){S.mode=m;if(!quiet){auto=0;put('mode',m)}if(m=='stage'&&!realSegs()&&!S.sim){S.sim=true;put('sim',1)}c.fitNow();ui()}
function setOn(on){
 H.on=on?1:0;put('',on?1:0);c.holoUI();c.ping(on?760:420);
 if(on){try{const D=window.DeviceOrientationEvent;if(D&&D.requestPermission)D.requestPermission().catch(()=>{})}catch(e){}
  if(S.track)c.faceOn();if(posture()=='folded'&&realSegs()&&S.mode=='window'){auto=1;S.mode='stage'}}
 else{c.faceOff();c.toast('Hologram off')}
 c.fitNow();ui()}
P.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 if(b.dataset.m){setMode(b.dataset.m);c.ping(600)}
 else if(b.classList.contains('x'))show(false);
 else if(b.classList.contains('off')){setOn(false);show(false)}
 else if(b.classList.contains('re')){if(window.FaceTrack)FaceTrack.recenter();H.tx=H.ty=0;H.b0=undefined;H.tilt=-99;c.toast('Re-centred')}
 else if(b.classList.contains('cal')){const FT=window.FaceTrack;if(FT&&FT.mm0>0){FT.kd=clamp(350/FT.mm0,.4,2.5);put('kd',FT.kd.toFixed(3));c.toast('Distance calibrated')}}});
hin.oninput=()=>{S.hinge=+hin.value;put('hinge',S.hinge);q('.fold output').textContent=hingeDeg()+'°'};
sim.onchange=()=>{S.sim=sim.checked;put('sim',S.sim?1:0);if(!S.sim&&!realSegs()&&S.mode=='stage')setMode('window');ui()};
spl.onchange=()=>{S.split=spl.value;put('split',S.split)};
trk.onchange=()=>{S.track=trk.checked;put('track',S.track?1:0);if(H.on){if(S.track)c.faceOn();else c.faceOff()}status()};
fxc.onchange=()=>{S.fx=fxc.checked;put('fx',S.fx?1:0)};
px.oninput=()=>{S.pxmm=+px.value;put('pxmm',S.pxmm);q('.pxo').textContent=S.pxmm.toFixed(2);q('.ruler').style.width=(50*S.pxmm)+'px'};
addEventListener('keydown',e=>{if(e.key=='Escape'&&P.classList.contains('on'))show(false)});
/* the hologram button: first tap turns it on and opens the panel, later taps open and close the panel */
const hb=$('#holo');if(hb)hb.onclick=()=>{if(!H.on){setOn(true);show(true)}else show(!P.classList.contains('on'))};
if(H.on&&S.track)c.faceOn(true);
if(H.on&&posture()=='folded'&&realSegs()&&S.mode=='window'){auto=1;S.mode='stage'}

/* test hooks (?debug): _atlas.head(dx,dy,mm) pins the eye; _atlas.holo.set({...}) changes settings */
HO.head=(x,y,z)=>{dbg=x===undefined?null:{x:+x||0,y:+y||0,z:+z||Dnom}};
HO.set=o=>{const n=Object.assign({},o);delete n.on;Object.assign(S,n);if(o.on!==undefined&&!!o.on!==!!H.on)setOn(!!o.on);c.fitNow();ui()};
HO.panel=show;
if(A.debug)setTimeout(()=>{if(window._atlas){_atlas.head=HO.head;_atlas.holo=HO}},0);
HO.ok=true};
})();
