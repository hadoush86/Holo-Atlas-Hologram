/* Fantasy world: an imagined, enchanted version of each real map.
   Twenty original creatures live here, each found in one place only and each drawn from a real animal, plant or
   legend of that place: six in the Seychelles, six around the Cape, four in Dubai and four in Abu Dhabi. Tapping one
   opens its page in the traveller's field journal, with a live 3D figure lit for the hour it is usually seen.
   They are built in code from smooth lathed bodies, rim-lit skins and glowing markings, and each carries its own
   light: a pool of glow beneath it, fireflies, the particles it sheds and, for swimmers and fliers, a trail. */
(()=>{
const F=window.FANTASY={};
let T,root,scene,U,RAD,G,ENV,V,C,FL,on=false,info=null,crs=[],region='';
const PI=Math.PI,TAU=PI*2,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),sm=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)},
 hash=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s)};

/* ---------- toolkit ---------- */
function mstd(o){return new T.MeshStandardMaterial(Object.assign({roughness:.55,metalness:.05,vertexColors:true,side:T.DoubleSide},o))}
function glowM(c,i=2.5){return new T.MeshStandardMaterial({color:0,emissive:c,emissiveIntensity:i,roughness:1})}
/* a tube whose rings are rebuilt every frame from a spine (tail -> head) */
function tube(ns,nr,mat,cf,ref){const nv=(ns+1)*nr,pos=new Float32Array(nv*3),nor=new Float32Array(nv*3),cl=new Float32Array(nv*3),ix=[],cs=[],sn=[];
 for(let i=0;i<ns;i++)for(let j=0;j<nr;j++){const a=i*nr+j,b=i*nr+(j+1)%nr;ix.push(a,a+nr,b,b,a+nr,b+nr)}
 for(let j=0;j<nr;j++){const a=j/nr*TAU;cs.push(Math.cos(a));sn.push(Math.sin(a))}
 for(let i=0;i<=ns;i++)for(let j=0;j<nr;j++){const c=cf(i/ns,sn[j],cs[j],j);cl[(i*nr+j)*3]=c.r;cl[(i*nr+j)*3+1]=c.g;cl[(i*nr+j)*3+2]=c.b}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setAttribute('color',new T.BufferAttribute(cl,3));g.setIndex(ix);
 const m=new T.Mesh(g,mat);m.frustumCulled=false;m.castShadow=true;const Fr=[];for(let i=0;i<=ns;i++)Fr.push({p:V(),t:V(),s:V(),u:V()});m.F=Fr;m.ns=ns;
 const R0=ref||V(0,1,0);
 m.upd=(P,R,SX,SY)=>{for(let i=0;i<=ns;i++){const f=Fr[i];f.p.copy(P[i]);f.t.subVectors(P[Math.min(ns,i+1)],P[Math.max(0,i-1)]);if(f.t.lengthSq()<1e-14)f.t.set(0,0,1);f.t.normalize();
   f.s.crossVectors(R0,f.t);if(f.s.lengthSq()<1e-8)f.s.copy(i?Fr[i-1].s:V(1,0,0));f.s.normalize();f.u.crossVectors(f.t,f.s).normalize();
   const r=R[i],sx=SX?SX[i]:1,sy=SY?SY[i]:1;
   for(let j=0;j<nr;j++){const o=(i*nr+j)*3,cx=cs[j]*r*sx,cy=sn[j]*r*sy;
    pos[o]=f.p.x+f.s.x*cx+f.u.x*cy;pos[o+1]=f.p.y+f.s.y*cx+f.u.y*cy;pos[o+2]=f.p.z+f.s.z*cx+f.u.z*cy;
    const nx=f.s.x*cs[j]/sx+f.u.x*sn[j]/sy,ny=f.s.y*cs[j]/sx+f.u.y*sn[j]/sy,nz=f.s.z*cs[j]/sx+f.u.z*sn[j]/sy,l=Math.hypot(nx,ny,nz)||1;nor[o]=nx/l;nor[o+1]=ny/l;nor[o+2]=nz/l}}
  g.attributes.position.needsUpdate=true;g.attributes.normal.needsUpdate=true};
 return m}
const _m=()=>new T.Matrix4();let MM;
/* put an object on a spine frame, with an offset in that frame (x side, y up, z forward) */
function fix(o,f,x=0,y=0,z=0){MM.makeBasis(f.s,f.u,f.t);o.quaternion.setFromRotationMatrix(MM);o.position.copy(f.p).addScaledVector(f.s,x).addScaledVector(f.u,y).addScaledVector(f.t,z)}
const arr=n=>Array.from({length:n+1},()=>V());
/* flat polygon (x,z) as a double-sided mesh */
function poly(pts,mat){const s=new T.Shape();pts.forEach((p,i)=>i?s.lineTo(p[0],p[1]):s.moveTo(p[0],p[1]));const g=new T.ShapeGeometry(s).rotateX(PI/2);const m=new T.Mesh(g,mat);m.castShadow=true;return m}
/* soft round particle sprite material, coloured per point */
function ptsMat(add=true){return new T.ShaderMaterial({transparent:true,depthWrite:false,blending:add?T.AdditiveBlending:T.NormalBlending,uniforms:{uPR:{value:Math.min(2,devicePixelRatio||1)}},vertexColors:true,
 vertexShader:`attribute float aSize;attribute float aA;varying float vA;varying vec3 vC;uniform float uPR;void main(){vC=color;vA=aA;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=aSize*uPR*1100./-mv.z;gl_Position=projectionMatrix*mv;}`,
 fragmentShader:`varying float vA;varying vec3 vC;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,0.,d);gl_FragColor=vec4(vC,a*a*vA);}`})}
function ptsGeo(n){const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(n*3),3));g.setAttribute('color',new T.BufferAttribute(new Float32Array(n*3),3));
 g.setAttribute('aSize',new T.BufferAttribute(new Float32Array(n),1));g.setAttribute('aA',new T.BufferAttribute(new Float32Array(n),1));return g}
/* a pool of short-lived particles (fire, spray, sparks) */
function emitter(n,add,colFn){const g=ptsGeo(n),p=new T.Points(g,ptsMat(add));p.frustumCulled=false;const P=[];for(let i=0;i<n;i++)P.push({l:0,m:1,p:V(),v:V(),s:0});let k=0;
 return{obj:p,emit(pos,vel,life,size,spread){const q=P[k];k=(k+1)%n;q.p.copy(pos);q.v.copy(vel).add(V((Math.random()-.5)*spread,(Math.random()-.5)*spread,(Math.random()-.5)*spread));q.l=life;q.m=life;q.s=size},
  tick(dt,grav=0,drag=0){const a=g.attributes,ps=a.position.array,cc=a.color.array,ss=a.aSize.array,aa=a.aA.array;
   for(let i=0;i<n;i++){const q=P[i];if(q.l>0){q.l-=dt;q.v.y-=grav*dt;q.v.multiplyScalar(1-drag*dt);q.p.addScaledVector(q.v,dt)}const u=1-Math.max(q.l,0)/q.m;
    ps[i*3]=q.p.x;ps[i*3+1]=q.p.y;ps[i*3+2]=q.p.z;const c=colFn(u);cc[i*3]=c[0];cc[i*3+1]=c[1];cc[i*3+2]=c[2];ss[i]=q.s*(c[3]||1);aa[i]=q.l>0?c[4]:0}
   a.position.needsUpdate=a.color.needsUpdate=a.aSize.needsUpdate=a.aA.needsUpdate=true}}}

/* ---------- reading the map: where the sea and the land have room ---------- */
let D={};
function fields(){const {n,sea,S,k}=info,cell=S*k/n,N=n*n,inD=new Uint8Array(N);
 for(let i=0;i<n;i++)for(let j=0;j<n;j++){const x=((j+.5)/n-.5)*S*k,z=((i+.5)/n-.5)*S*k;inD[i*n+j]=Math.hypot(x,z)<RAD*.9?1:0}
 const df=want=>{const d=new Float32Array(N);for(let i=0;i<N;i++)d[i]=inD[i]&&sea[i]==want?1e9:0;const r2=1.4142;
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){const o=i*n+j;if(!d[o])continue;let v=d[o];if(j)v=Math.min(v,d[o-1]+1);if(i){v=Math.min(v,d[o-n]+1);if(j)v=Math.min(v,d[o-n-1]+r2);if(j<n-1)v=Math.min(v,d[o-n+1]+r2)}d[o]=v}
  for(let i=n-1;i>=0;i--)for(let j=n-1;j>=0;j--){const o=i*n+j;if(!d[o])continue;let v=d[o];if(j<n-1)v=Math.min(v,d[o+1]+1);if(i<n-1){v=Math.min(v,d[o+n]+1);if(j<n-1)v=Math.min(v,d[o+n+1]+r2);if(j)v=Math.min(v,d[o+n-1]+r2)}d[o]=v}
  for(let i=0;i<N;i++)d[i]*=cell;return d};
 D={sea:df(1),land:df(0),cell}}
/* the best open spots, far apart from each other */
function spots(d,cnt,sep,minR=0){const {n,S,k}=info,c=[];for(let i=0;i<n;i+=2)for(let j=0;j<n;j+=2){const v=d[i*n+j];if(v>minR)c.push([v,i,j])}c.sort((a,b)=>b[0]-a[0]);const out=[];
 for(const [v,i,j] of c){const x=((j+.5)/n-.5)*S*k,z=((i+.5)/n-.5)*S*k;if(out.every(o=>Math.hypot(o.x-x,o.z-z)>sep)){out.push({x,z,r:v});if(out.length>=cnt)break}}return out}
function nearest(d,x0,z0,minR){const {n,S,k}=info;let best=null,bd=1e9;for(let i=0;i<n;i+=2)for(let j=0;j<n;j+=2){const v=d[i*n+j];if(v<minR)continue;const x=((j+.5)/n-.5)*S*k,z=((i+.5)/n-.5)*S*k,q=Math.hypot(x-x0,z-z0);if(q<bd){bd=q;best={x,z,r:v}}}return best}
const gy=(x,z)=>info.gy(x,z);
const mark=(...names)=>{for(const nm of names){const m=(info.marks||[]).find(m=>m.t==nm);if(m)return m}return null};
/* a closed wandering loop around a spot */
function loopPath(c,r,v,ph,yf,sq=.82){const w=v/r;return (t,o)=>{const a=t*w+ph;return o.set(c.x+Math.cos(a)*r+Math.cos(2.3*a+1)*r*.14,0,c.z+Math.sin(a)*r*sq+Math.sin(1.7*a)*r*.12).setY(yf(t,o))}}

/* ---------- creature motion helpers ---------- */
function spineFrom(path,t,P,span){const n=P.length-1;for(let i=0;i<=n;i++)path(t-(n-i)/n*span,P[i]);return P}
function sideWiggle(P,amp,fn){const n=P.length-1,up=V(0,1,0),tg=V(),sd=V();for(let i=0;i<=n;i++){tg.subVectors(P[Math.min(n,i+1)],P[Math.max(0,i-1)]).normalize();sd.crossVectors(up,tg).normalize();P[i].addScaledVector(sd,amp*fn(i/n))}}
/* ---------- creature kit: smooth lathed bodies, rim-lit skins and glowing markings ---------- */
let GLOWT=null,FADET=null,STREAKT=null;
const col=h=>new T.Color(h);
const gw=c=>new T.MeshBasicMaterial({color:c,toneMapped:false});
const ga=(c,o=.6,map)=>new T.MeshBasicMaterial({color:c,transparent:true,opacity:o,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,toneMapped:false,alphaMap:map||null});
/* skin: a standard material with a soft fresnel rim (light glowing through fur, fins and wing edges, a cheap stand-in for
   subsurface scattering) and optional glowing markings painted per vertex in the aGl attribute */
function sk(c,o={}){const m=new T.MeshStandardMaterial({color:c,roughness:o.r??.62,metalness:o.m??0,vertexColors:!!o.vc,side:o.ds?T.DoubleSide:T.FrontSide,transparent:o.op!=null,opacity:o.op??1,emissive:o.e??0,emissiveIntensity:o.ei??1,map:o.map||null,emissiveMap:o.emap||null,alphaTest:o.at||0,depthWrite:o.dw??true});
 const rc=new T.Color(o.rim??c);if(o.rim==null)rc.offsetHSL(0,.1,.22);
 const u={uRimC:{value:rc},uRimI:{value:o.ri??.5},uRimP:{value:o.rp??2.4},uGlC:{value:new T.Color(o.glow??0xffffff)},uGlI:{value:o.gi??0}},gl=!!o.g;m.userData.u=u;m.userData.g=gl;
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);
  s.fragmentShader='uniform vec3 uRimC,uGlC;uniform float uRimI,uRimP,uGlI;\n'+(gl?'varying float vGl;\n':'')+s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n{float fr=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),uRimP);totalEmissiveRadiance+=uRimC*fr*uRimI;'+(gl?'totalEmissiveRadiance+=uGlC*vGl*uGlI;':'')+'}');
  if(gl)s.vertexShader='attribute float aGl;varying float vGl;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvGl=aGl;')};
 m.customProgramCacheKey=()=>'fsk'+(gl?1:0);return m}
/* per-vertex glow (aGl) and colour from functions of the vertex position */
function attr(g,fG,fC){const p=g.attributes.position,n=p.count;if(fG){const a=new Float32Array(n);for(let i=0;i<n;i++)a[i]=fG(p.getX(i),p.getY(i),p.getZ(i),i);g.setAttribute('aGl',new T.BufferAttribute(a,1))}
 if(fC){const a=new Float32Array(n*3);for(let i=0;i<n;i++){const c=fC(p.getX(i),p.getY(i),p.getZ(i),i);a[i*3]=c[0];a[i*3+1]=c[1];a[i*3+2]=c[2]}g.setAttribute('color',new T.BufferAttribute(a,3))}return g}
function mk(geo,m){const n=geo.attributes.position.count;if(m.userData.g&&!geo.attributes.aGl)geo.setAttribute('aGl',new T.BufferAttribute(new Float32Array(n),1));
 if(m.vertexColors&&!geo.attributes.color)geo.setAttribute('color',new T.BufferAttribute(new Float32Array(n*3).fill(1),3));const o=new T.Mesh(geo,m);o.castShadow=true;return o}
function ell(p,m,rx,ry,rz,x=0,y=0,z=0,seg=16){const o=mk(new T.SphereGeometry(1,seg,Math.max(6,seg*.6|0)),m);o.scale.set(rx,ry,rz);o.position.set(x,y,z);p.add(o);return o}
function cone(p,m,r,h,x=0,y=0,z=0,ax=0,ay=0,az=0,seg=10){const o=mk(new T.ConeGeometry(r,h,seg).translate(0,h/2,0),m);o.position.set(x,y,z);o.rotation.set(ax,ay,az);p.add(o);return o}
function cyl(p,m,r0,r1,h,x=0,y=0,z=0,ax=0,ay=0,az=0,seg=10){const o=mk(new T.CylinderGeometry(r1,r0,h,seg).translate(0,h/2,0),m);o.position.set(x,y,z);o.rotation.set(ax,ay,az);p.add(o);return o}
function piv(p,x=0,y=0,z=0){const g=new T.Group();g.position.set(x,y,z);p.add(g);return g}
/* a rod from a to b */
function stick(p,m,r0,r1,a,b,seg=7){const d=V().subVectors(b,a),L=d.length(),o=mk(new T.CylinderGeometry(r1,r0,L,seg).translate(0,L/2,0),m);o.position.copy(a);o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());p.add(o);return o}
/* a leaf, petal, feather or fin pointing along dir from (x,y,z) */
const leafG=(len,wid,th=.16,seg=12)=>new T.SphereGeometry(1,seg,7).scale(wid,wid*th,len/2).translate(0,0,len/2);
function leaf(p,m,len,wid,x,y,z,dir,th=.16,seg=12){const o=mk(leafG(len,wid,th,seg),m);o.position.set(x,y,z);o.quaternion.setFromUnitVectors(V(0,0,1),dir.clone().normalize());p.add(o);return o}
/* flat shape from [side, forward] points */
function flat(p,m,pts,x=0,y=0,z=0){const s=new T.Shape();pts.forEach((q,i)=>i?s.lineTo(q[0],q[1]):s.moveTo(q[0],q[1]));const o=mk(new T.ShapeGeometry(s).rotateX(PI/2),m);o.position.set(x,y,z);p.add(o);return o}
const mirror=pts=>pts.map(([x,z])=>[-x,z]).reverse();
/* a smooth body of revolution along +z (tail at -len/2, head at +len/2) from a radius profile r(t), t in 0..1 */
function bod(p,m,len,prof,x=0,y=0,z=0,sx=1,sy=1,seg=18,rs=16,fG,fC){const pts=[];for(let i=0;i<=rs;i++){const t=i/rs;pts.push(new T.Vector2(Math.max(.003,prof(t)),(t-.5)*len))}
 const g=new T.LatheGeometry(pts,seg).rotateX(PI/2);if(fG||fC)attr(g,fG,fC);const o=mk(g,m);o.scale.set(sx,sy,1);o.position.set(x,y,z);p.add(o);return o}
/* many leaves/feathers baked into one mesh: list of [x,y,z,dir,len,wid,th] */
function bake(parts){let nv=0,ni=0;for(const [g] of parts){nv+=g.attributes.position.count;ni+=g.index?g.index.count:g.attributes.position.count}
 const P=new Float32Array(nv*3),N=new Float32Array(nv*3),I=new Uint32Array(ni),v=V(),nm=new T.Matrix3();let ov=0,oi=0;
 for(const [g,m] of parts){const p=g.attributes.position,n=g.attributes.normal;nm.getNormalMatrix(m);for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m);P[(ov+i)*3]=v.x;P[(ov+i)*3+1]=v.y;P[(ov+i)*3+2]=v.z;v.fromBufferAttribute(n,i).applyMatrix3(nm).normalize();N[(ov+i)*3]=v.x;N[(ov+i)*3+1]=v.y;N[(ov+i)*3+2]=v.z}
  if(g.index)for(let i=0;i<g.index.count;i++)I[oi++]=g.index.getX(i)+ov;else for(let i=0;i<p.count;i++)I[oi++]=i+ov;ov+=p.count;g.dispose()}
 const o=new T.BufferGeometry();o.setAttribute('position',new T.BufferAttribute(P,3));o.setAttribute('normal',new T.BufferAttribute(N,3));o.setIndex(new T.BufferAttribute(I,1));return o}
const M4=()=>new T.Matrix4();
function feathers(p,m,list,seg=10){const parts=list.map(([x,y,z,dir,len,wid,th])=>[leafG(len,wid,th??.12,seg),M4().compose(V(x,y,z),new T.Quaternion().setFromUnitVectors(V(0,0,1),dir.clone().normalize()),V(1,1,1))]);const o=mk(bake(parts),m);p.add(o);return o}
/* a two-part limb hanging from a hip pivot: {h: hip, k: knee} */
function leg(p,m,x,y,z,l1,l2,r,mf){const h=piv(p,x,y,z);ell(h,m,r*1.15,r*1.15,r*1.15,0,0,0,10);cyl(h,m,r*.8,r,l1,0,-l1,0);const k=piv(h,0,-l1,0);ell(k,m,r*.8,r*.8,r*.8,0,0,0,8);cyl(k,mf||m,r*.55,r*.75,l2,0,-l2,0);ell(k,mf||m,r*.72,r*.42,r*.95,0,-l2,r*.3,8);return{h,k}}
function gait(L,t,f,a=.42,k=.55){L.forEach((l,i)=>{const ph=t*f+((i%2)^(i>>1))*PI;l.h.rotation.x=Math.sin(ph)*a;l.k.rotation.x=Math.max(0,Math.sin(ph+1.3))*k})}
/* a pleated fan (palm leaf), apex at the origin, opening along +y */
function fanGeo(r,a,depth=.07,seg=22){const g=new T.CircleGeometry(r,seg,PI/2-a/2,a),p=g.attributes.position;for(let i=1;i<p.count;i++)p.setZ(i,(i%2?1:-1)*depth*Math.hypot(p.getX(i),p.getY(i)));g.computeVertexNormals();return g}
/* a soft ribbon that trails along -z from (x,y,z) and can wave */
function streamer(p,m,w,len,segs,x=0,y=0,z=0){const g=new T.PlaneGeometry(w,len,1,segs).translate(0,-len/2,0).rotateX(PI/2),o=mk(g,m);o.castShadow=false;o.position.set(x,y,z);p.add(o);const b0=Float32Array.from(g.attributes.position.array);
 o.wave=(t,a,f,ph=0,kx=.5)=>{const A=g.attributes.position.array;for(let i=0;i<A.length;i+=3){const k=-b0[i+2]/len;A[i]=b0[i]+a*kx*k*Math.cos(t*f*.7-k*5+ph);A[i+1]=b0[i+1]+a*k*Math.sin(t*f-k*6+ph)}g.attributes.position.needsUpdate=true};return o}
/* cheap smooth value noise */
const hs3=(x,y,z)=>{const s=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;return s-Math.floor(s)};
function noise3(x,y,z){const xi=Math.floor(x),yi=Math.floor(y),zi=Math.floor(z),a=x-xi,b=y-yi,c=z-zi,u=a*a*(3-2*a),v=b*b*(3-2*b),w=c*c*(3-2*c),L=(p,q,t)=>p+(q-p)*t,h=(i,j,k)=>hs3(xi+i,yi+j,zi+k);
 return L(L(L(h(0,0,0),h(1,0,0),u),L(h(0,1,0),h(1,1,0),u),v),L(L(h(0,0,1),h(1,0,1),u),L(h(0,1,1),h(1,1,1),u),v),w)}
/* seams between plates on a shell (nearest two of a set of centres) */
function plates(CT){return(x,y,z)=>{const q=V(x,y,z).normalize();let d1=9,d2=9;for(const c of CT){const d=q.distanceTo(c);if(d<d1){d2=d1;d1=d}else if(d<d2)d2=d}return[d1,d2]}}
/* glossy eyes with a softly glowing iris, a pupil and two highlights; they blink */
function eye(p,x,y,z,r,iris,c,o={}){const e=new T.Group();e.position.set(x,y,z);e.quaternion.setFromUnitVectors(V(0,0,1),V(x-c.x,y-c.y,z-c.z).normalize());p.add(e);
 ell(e,sk(0x0d0d14,{r:.1,m:.25,rim:iris,ri:.55,rp:3}),r,r,r*.8,0,0,0,14);
 ell(e,new T.MeshBasicMaterial({color:new T.Color(iris).multiplyScalar(o.gi??.9),toneMapped:false}),r*.66,r*.66,r*.2,0,0,r*.64,14);
 ell(e,new T.MeshBasicMaterial({color:0x06060a}),r*(o.slit?.13:.3),r*.42,r*.1,0,0,r*.79,10);
 ell(e,new T.MeshBasicMaterial({color:0xffffff,toneMapped:false}),r*.16,r*.16,r*.06,r*.3,r*.3,r*.83,6);return e}
const pulse=(m,k)=>m.scale.copy(m.userData.s0||(m.userData.s0=m.scale.clone())).multiplyScalar(k);
function blink(E,t,s){const k=((t*.21+s)%1)<.025?.12:1;for(const e of E)e.scale.y=k}
const halo=(p,c,s,o=.55,x=0,y=0,z=0)=>{const h=new T.Sprite(new T.SpriteMaterial({map:glowTex(),color:c,transparent:true,opacity:o,blending:T.AdditiveBlending,depthWrite:false}));h.scale.setScalar(s);h.position.set(x,y,z);p.add(h);return h};
function glowTex(){if(GLOWT)return GLOWT;const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),r=g.createRadialGradient(64,64,0,64,64,64);
 r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.3,'rgba(255,255,255,.5)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,128,128);return GLOWT=new T.CanvasTexture(c)}
/* bright at the root (v=1), clear at the tip */
function fadeTex(){if(FADET)return FADET;const c=document.createElement('canvas');c.width=4;c.height=64;const g=c.getContext('2d'),r=g.createLinearGradient(0,64,0,0);r.addColorStop(0,'#000');r.addColorStop(.55,'#777');r.addColorStop(1,'#fff');g.fillStyle=r;g.fillRect(0,0,4,64);return FADET=new T.CanvasTexture(c)}
function streakTex(){if(STREAKT)return STREAKT;const c=document.createElement('canvas');c.width=128;c.height=128;const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,128,128);
 for(let i=0;i<46;i++){const x=hash(i*3.1)*128,w=1+hash(i*5.3)*5,y0=hash(i*7.7)*128,h=30+hash(i*9.1)*90,gr=g.createLinearGradient(0,y0,0,y0+h);gr.addColorStop(0,'rgba(255,255,255,0)');gr.addColorStop(.5,`rgba(255,255,255,${.25+.6*hash(i*1.9)})`);gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(x,y0,w,h);g.fillRect(x,y0-128,w,h)}
 const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;return STREAKT=t}
/* a glowing trail ribbon that follows a point (bioluminescent wakes, light trails of fliers) */
function ribbon(n,ca,cb,w,rain){const N=n+1,pos=new Float32Array(N*6),at=new Float32Array(N*2),sd=new Float32Array(N*2),ix=[];for(let i=0;i<n;i++){const a=i*2;ix.push(a,a+1,a+2,a+1,a+3,a+2)}for(let i=0;i<N;i++){at[i*2]=at[i*2+1]=i/n;sd[i*2]=-1;sd[i*2+1]=1}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('aT',new T.BufferAttribute(at,1));g.setAttribute('aS',new T.BufferAttribute(sd,1));g.setIndex(ix);
 const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,uniforms:{uA:{value:col(ca)},uB:{value:col(cb)},uR:{value:rain?1:0},uTime:U.uTime},
  vertexShader:`attribute float aT,aS;varying float vT,vS;void main(){vT=aT;vS=aS;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform vec3 uA,uB;uniform float uR,uTime;varying float vT,vS;vec3 hue(float h){return clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);}
void main(){vec3 c=mix(uA,uB,vT);if(uR>.5)c=mix(c,hue(vT*1.4-uTime*.25),.7);float a=pow(1.-vT,1.5)*(1.-vS*vS)*.9;gl_FragColor=vec4(c,a);}`});
 const o=new T.Mesh(g,m);o.frustumCulled=false;o.renderOrder=6;const H=Array.from({length:N},()=>V()),tg=V(),sv=V();let init=false,acc=0;
 return{obj:o,tick(p,dt,drift,si){if(!init){H.forEach(h=>h.copy(p));init=true}if(drift)for(const h of H)h.z-=drift*dt;acc+=dt;if(acc>si){acc=0;for(let i=n;i>1;i--)H[i].copy(H[i-1]);H[1].copy(H[0])}H[0].copy(p);
  for(let i=0;i<N;i++){tg.subVectors(H[Math.max(0,i-1)],H[Math.min(n,i+1)]);tg.y=0;if(tg.lengthSq()<1e-12)tg.set(0,0,1);sv.set(-tg.z,0,tg.x).normalize();const ww=w*(1-.6*i/n);
   pos[i*6]=H[i].x+sv.x*ww;pos[i*6+1]=H[i].y;pos[i*6+2]=H[i].z+sv.z*ww;pos[i*6+3]=H[i].x-sv.x*ww;pos[i*6+4]=H[i].y;pos[i*6+5]=H[i].z-sv.z*ww}
  g.attributes.position.needsUpdate=true}}}
/* what each creature sheds: spores, embers, bubbles, petals, sand... */
const PFX={
 spore:{c:u=>[.75+.25*u,1,.45,1,(1-u)*.85],v:()=>V(0,.03,0),l:2.4,s:.2,sp:.05,g:-.003,r:.1},
 ember:{c:u=>[1,.62-.42*u,.2*(1-u),1-.4*u,1-u],v:()=>V(0,.07,0),l:1.4,s:.2,sp:.05,r:.07},
 bubble:{c:u=>[.7,.95,1,1,(1-u)*.7],v:()=>V(0,.04,0),l:1.6,s:.2,sp:.03,r:.1},
 drip:{c:u=>[.4,1,.88,1,(1-u)*.9],v:()=>V(0,0,0),l:1.1,s:.15,sp:.03,g:.12,r:.1},
 foam:{c:u=>[.9,.97,1,1,(1-u)*.8],v:()=>V(0,.015,0),l:1.2,s:.2,sp:.05,r:.08},
 leaf:{c:u=>[1,.78-.25*u,.25,1,Math.sin(u*PI)],v:()=>V(0,-.004,0),l:2.4,s:.2,sp:.04,g:.015,r:.08},
 mist:{c:u=>[.9,.95,1,1.4+u,(1-u)*.32],v:()=>V(0,-.015,0),l:2.4,s:.5,sp:.04,g:.025,r:.06},
 spark:{c:u=>[1,1,.6+.4*(1-u),.8,1-u],v:()=>V(0,.02,0),l:.35,s:.16,sp:.35,r:.06},
 gold:{c:u=>[1,.78,.38,1,(1-u)*.9],v:()=>V(0,.005,0),l:1,s:.2,sp:.06,g:.02,r:.05},
 moon:{c:u=>[.85,.9,1,1,Math.sin(u*PI)*.8],v:()=>V(0,.02,0),l:2.2,s:.2,sp:.04,r:.1},
 sand:{c:u=>[1,.82,.5,.9,(1-u)*.8],v:()=>V(0,.04,0),l:1,s:.2,sp:.1,g:.08,r:.05},
 prism:{c:u=>{const h=u*5;return[.6+.4*Math.sin(h),.6+.4*Math.sin(h+2.1),.6+.4*Math.sin(h+4.2),1,Math.sin(u*PI)*.9]},v:()=>V(0,.008,0),l:1.4,s:.18,sp:.05,r:.07},
 dust:{c:u=>[1,.95,.8,1,Math.sin(u*PI)*.9],v:()=>V(0,-.004,0),l:2,s:.16,sp:.04,g:.008,r:.08},
 grass:{c:u=>[.55,1,.6,1,(1-u)*.7],v:()=>V(0,.03,0),l:1.8,s:.18,sp:.04,r:.12}};
/* the living light around each creature: a pool of light on the ground or water, fireflies, shed particles and a trail */
function aura(g,nm,u,mode){const E=J[nm],ca=col(E.a),P=PFX[E.fx]||PFX.dust,fly=mode=='fly',sea=mode=='sea',hs=E.hs||1;
 const pool=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-PI/2),new T.MeshBasicMaterial({map:glowTex(),color:ca,transparent:true,opacity:.5,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));pool.renderOrder=5;pool.visible=!fly;g.add(pool);
 const hl=halo(g,ca,u*3*hs,.12);
 const N=12,fg=ptsGeo(N),ff=new T.Points(fg,ptsMat(true));ff.frustumCulled=false;g.add(ff);
 const em=emitter(48,true,P.c);g.add(em.obj);let acc=0;const vv=V(),pp=V(),tp=V();
 const tr=E.tr?ribbon(E.tr[3]||36,E.tr[0],E.tr[1],u*(E.tr[2]||.5),E.tr[4]):null;if(tr)g.add(tr.obj);
 return(t,dt,c,gy0,ctx)=>{pool.position.set(c.x,(sea?0:gy0)+.004,c.z);pool.scale.setScalar(u*(sea?6.5:4.4)*hs);pool.material.opacity=(sea?.32:.42)+.1*Math.sin(t*1.7);
  hl.position.copy(c);hl.material.opacity=.09+.04*Math.sin(t*2.3);
  const A=fg.attributes;for(let i=0;i<N;i++){const s0=hash(i*1.31+3),s1=hash(i*2.17+5),s2=hash(i*3.71+7),a=s0*TAU+t*(.25+s1*.35)*(i%2?1:-1),r=u*(1.3+s2*1.1)*hs;
   A.position.array[i*3]=c.x+Math.cos(a)*r;A.position.array[i*3+1]=c.y+u*(-.9+1.9*s1)+Math.sin(t*.9+s0*9)*u*.35;A.position.array[i*3+2]=c.z+Math.sin(a)*r;
   A.color.array[i*3]=.55+.45*ca.r;A.color.array[i*3+1]=.55+.45*ca.g;A.color.array[i*3+2]=.55+.45*ca.b;A.aSize.array[i]=u*(.22+.16*s2);A.aA.array[i]=Math.pow(Math.max(0,Math.sin(t*(.8+s1*1.4)+s0*30)),2)}
  for(const k of ['position','color','aSize','aA'])A[k].needsUpdate=true;
  acc+=Math.min(dt,.2);while(acc>P.r){acc-=P.r;pp.copy(c).add(V((Math.random()-.5)*u*1.6,(Math.random()-.5)*u*1.2,(Math.random()-.5)*u*1.6));vv.copy(P.v()).multiplyScalar(u*20);em.emit(pp,vv,P.l,P.s*u,P.sp*u*20)}
  em.tick(dt,(P.g||0)*u*20,.3);
  if(tr){const b=ctx.b.position;tp.set(b.x,sea?.004:b.y+u*(E.ty||0),b.z);tr.tick(tp,dt,ctx.fig?ctx.v:0,E.tr[5]||.05)}}}

/* one creature: its model (built in body units, feet at y=0, facing +z), how it moves, and its light */
function critter(nm,sp,sc=1){const D=SPEC[nm],E=J[nm],u=D.u*sc,g=new T.Group(),b=new T.Group();b.rotation.order='YXZ';g.add(b);b.scale.setScalar(u);
 const fly=D.mode=='fly',sea=D.mode=='sea',ctx={u,g,b,y:0,gy:0,t:0,mode:D.mode,fig:!!sp.fig,v:D.v||.03};
 const anim=D.build(b,ctx)||(()=>{});
 b.traverse(o=>{if(o.isMesh&&o.castShadow){o.geometry.computeBoundingSphere();if(o.geometry.boundingSphere.radius*Math.max(o.scale.x,o.scale.y,o.scale.z)<.16)o.castShadow=false}});
 const mg=aura(g,nm,u,D.mode);
 const r=fly?(sp.R||Math.min(RAD*.5,1.2)):Math.max(.02,Math.min((sp.r||.3)*(sea?.55:.5),D.rmax||.3));
 const path=loopPath(sp,r,D.v||.03,hash(E.no*3.7)*TAU,()=>0,D.sq||.82),pa=V(),pb=V(),anc=V();let yaw=0,bank=0,first=true;
 ctx.path=(tt,o)=>sp.fig?o.set(sp.x,0,sp.z+(tt-ctx.t)*(D.v||.03)):path(tt,o);
 const alt=fly?Math.max(info.maxY,.12)+(D.alt||.3):D.alt||0;
 return{obj:g,anchor:()=>anc,tick(t,dt){ctx.t=t;if(sp.fig){pa.set(sp.x,0,sp.z);pb.set(sp.x,0,sp.z+1)}else{path(t,pa);path(t+.15,pb)}const g0=Math.max(gy(pa.x,pa.z),0),ty=Math.atan2(pb.x-pa.x,pb.z-pa.z);let d=ty-yaw;d=Math.atan2(Math.sin(d),Math.cos(d));
  if(first){yaw=ty;d=0;first=false}yaw+=d*Math.min(1,dt*5);bank+=(clamp(-d*3,-.6,.6)-bank)*Math.min(1,dt*3);
  const y=sea?0:fly?alt+Math.sin(t*.8+E.no)*.04:g0+alt;ctx.y=y;ctx.gy=g0;
  b.position.set(pa.x,y,pa.z);b.rotation.set(0,yaw,fly?bank:0);b.scale.setScalar(u);anim(t,dt,ctx);
  anc.set(b.position.x,b.position.y+u*(D.ah||1),b.position.z);mg(t,dt,anc,sea?0:g0,ctx)}}}
const legs4=(b,m,w,y,d,l1,l2,r,mf)=>[[-1,-1],[1,-1],[-1,1],[1,1]].map(([x,z])=>leg(b,m,x*w,y,z*d,l1,l2,r,mf));
const sideAt=(o,b,u,x,y,z)=>o.set(x,y,z).multiplyScalar(u).applyQuaternion(b.quaternion).add(b.position);
/* ---------- the creatures, each tied to its place ---------- */
const SPEC={
/* Seychelles */
lodoice:{u:.05,mode:'land',v:.016,ah:1.3,rmax:.2,build(b){
 const sh=sk(0x5a2c14,{r:.32,m:.05,rim:0xffa060,ri:.45,g:1,glow:0xb6ff6a,gi:1.3}),rt=sk(0x3b2a1c,{r:.85,rim:0x9dff7a,ri:.3}),lf=sk(0x2e8c45,{ds:1,r:.6,rim:0xc8ff8a,ri:.45});
 for(const s of [-1,1]){const g=attr(new T.SphereGeometry(1,36,20),(x,y,z)=>Math.pow(Math.max(0,Math.cos(Math.atan2(z,x)*6)),12)*sm(-.75,.25,y)*(1-sm(.55,.95,y)));const o=mk(g,sh);o.scale.set(.6,.8,.62);o.position.set(s*.45,.98,0);b.add(o)}
 ell(b,sk(0x2a140a,{r:.5}),.12,.62,.52,0,.98,.06);
 const E=[eye(b,-.21,1.14,.5,.1,0xffc25a,V(0,1,0)),eye(b,.21,1.14,.5,.1,0xffc25a,V(0,1,0))];
 const L=legs4(b,rt,.42,.5,.24,.24,.28,.075);
 const cr=piv(b,0,1.66,-.02);cyl(cr,rt,.05,.035,.35);const F=[];for(let i=0;i<5;i++){const p=piv(cr,0,.33,0);p.rotation.set(-.6,i/5*TAU+.4,0,'YXZ');const f=mk(fanGeo(.64,1.7,.07),lf);f.position.y=.03;p.add(f);F.push(p)}
 const lan=piv(b,0,2.5,0),lb=ell(lan,gw(0xdcff8a),.1,.12,.1,0,0,0,12);halo(lan,0xb6ff6a,.9,.6);
 return(t,dt,c)=>{gait(L,t,5,.35,.5);c.b.position.y+=Math.abs(Math.sin(t*5))*.04*c.u;c.b.rotation.z=Math.sin(t*2.5)*.05;
  F.forEach((f,i)=>f.rotation.z=Math.sin(t*3.1+i*1.3)*.09);cr.rotation.y=Math.sin(t*.7)*.25;lan.position.set(Math.sin(t*.9)*.14,2.5+Math.sin(t*1.7)*.1,Math.cos(t*.7)*.1);pulse(lb,1+.15*Math.sin(t*4));
  sh.userData.u.uGlI.value=1+.6*Math.sin(t*1.6);blink(E,t,.1)}}},
granmoun:{u:.065,mode:'land',v:.007,ah:1.55,rmax:.18,build(b){
 const CT=[V(0,1,0)];for(let i=0;i<5;i++){const a=i/5*TAU;CT.push(V(Math.cos(a),1.25,Math.sin(a)).normalize())}for(let i=0;i<11;i++){const a=(i+.5)/11*TAU;CT.push(V(Math.cos(a),.3,Math.sin(a)).normalize())}const vor=plates(CT);
 const g=attr(new T.SphereGeometry(1,44,18,0,TAU,0,PI/2),(x,y,z)=>{const[a,c]=vor(x,y,z);return sm(.08,0,c-a)},(x,y,z)=>{const[a]=vor(x,y,z),k=.62+.13*Math.cos(a*36)+.12*noise3(x*6,y*6,z*6);return[.6*k,.45*k,.28*k]});
 const shm=sk(0xffffff,{vc:1,r:.55,rim:0xffd9a0,ri:.3,g:1,glow:0xffc65a,gi:1.3}),sh=mk(g,shm);sh.scale.set(1.15,.85,1.3);sh.position.y=.42;b.add(sh);
 const rm=mk(new T.TorusGeometry(1,.08,8,40).rotateX(PI/2),sk(0x4a3a28,{r:.8}));rm.scale.set(1.15,1,1.3);rm.position.y=.44;b.add(rm);ell(b,sk(0xcdb98a,{r:.85}),1.05,.16,1.2,0,.38,0,20);
 const sn=sk(0x7f826f,{r:.85,rim:0xe0e8b8,ri:.3}),cl=sk(0xd8d0b8,{r:.6});
 const L=[[-1,-1],[1,-1],[-1,1],[1,1]].map(([x,z])=>{const p=piv(b,x*.78,.52,z*.72);cyl(p,sn,.22,.25,.52,0,-.52,0,0,0,0,12);ell(p,sn,.27,.1,.29,0,-.5,.04,12);for(let k=-1;k<=1;k++)cone(p,cl,.04,.1,k*.1,-.52,.27,PI/2,0,0,5);return p});
 const nk=piv(b,0,.62,1.1);const nm=bod(nk,sn,.75,t=>.17+.03*t,0,.14,.25,1,1,14,6);nm.rotation.x=-.55;
 const hd=piv(nk,0,.42,.55);bod(hd,sn,.62,t=>.26*Math.pow(Math.sin(PI*(.1+.8*t)),.6),0,0,0,1,.9,16,10);cone(hd,sk(0x55584a,{r:.5}),.1,.16,0,-.09,.3,PI/2+.5,0,0,8);
 const E=[eye(hd,-.15,.07,.17,.065,0xffb04a,V(0,0,0)),eye(hd,.15,.07,.17,.065,0xffb04a,V(0,0,0))];for(const s of[-1,1])ell(hd,sn,.08,.025,.1,s*.15,.15,.15);
 ell(b,sk(0x4c8f3a,{r:.9,rim:0xb8ff8a,ri:.4}),.72,.14,.82,0,1.18,-.05,18);
 const leaves=sk(0x3f9a4a,{r:.8,rim:0xc8ff8a,ri:.5}),bark=sk(0x5a4030);
 for(const [x,z,s] of [[-.3,.15,1],[.35,-.25,.8],[.05,-.45,.65]]){cyl(b,bark,.035*s,.025*s,.4*s,x,1.2,z);ell(b,leaves,.22*s,.15*s,.22*s,x,1.2+.45*s,z,12);ell(b,leaves,.15*s,.1*s,.15*s,x+.12*s,1.2+.35*s,z+.06,10)}
 feathers(b,sk(0x5fb04a,{r:.7,rim:0xd8ff9a,ri:.5}),[0,1,2,3,4,5].map(i=>{const a=i/6*TAU;return[.45*Math.cos(a+.3),1.24,.5*Math.sin(a+.3),V(Math.cos(a),1.1,Math.sin(a)),.32,.07,.15]}),8);
 const LT=[];for(let i=0;i<4;i++){const a=i/4*TAU+.8,x=Math.cos(a)*.55,z=Math.sin(a)*.58;cyl(b,sk(0xe8e0c8),.02,.02,.16,x,1.2,z);LT.push(ell(b,gw(i%2?0x8ff8ff:0xffd88a),.06,.05,.06,x,1.38,z,10))}
 const RG=[0,1].map(()=>{const m=new T.Mesh(new T.TorusGeometry(1,.012,6,64).rotateX(PI/2),ga(0xffe2a0,.5));m.position.y=.04;m.castShadow=false;b.add(m);return m});
 return(t,dt,c)=>{L.forEach((l,i)=>l.rotation.x=Math.sin(t*2.4+((i%2)^(i>>1))*PI)*.25);c.b.position.y+=Math.abs(Math.sin(t*2.4))*.02*c.u;
  nk.rotation.x=Math.sin(t*.6)*.12;hd.rotation.y=Math.sin(t*.45)*.4;LT.forEach((l,i)=>pulse(l,.8+.35*Math.sin(t*2+i*1.7)));shm.userData.u.uGlI.value=1+.5*Math.sin(t*.8);
  RG.forEach((r,k)=>{const ph=(t*.09+k*.5)%1;r.scale.setScalar(1.3+ph*3.4);r.material.opacity=.55*(1-ph)*Math.min(1,ph*10)});blink(E,t,.4)}}},
lalinn:{u:.075,mode:'sea',v:.045,ah:.4,rmax:.55,build(b){
 const NX=20,NZ=10,g=new T.PlaneGeometry(1,1,NX,NZ).rotateX(-PI/2),P=g.attributes.position,n=P.count,B=new Float32Array(n*3),SS=new Float32Array(n),VV=new Float32Array(n);
 const span=v=>.42+1.72*Math.pow(Math.max(0,Math.cos((v-.08)*PI/2.15)),1.5),ST=Array.from({length:18},(_,i)=>[(hash(i*3.3)-.5)*.9,-.6+hash(i*5.1)*1.15]);
 const cl=new Float32Array(n*3),gl=new Float32Array(n);
 for(let i=0;i<n;i++){const s=P.getX(i)*2,v=P.getZ(i)*2,X=s*span(v),Z=v*.95-.62*Math.pow(Math.abs(s),1.7),Y=.2*Math.pow(Math.max(0,1-s*s),1.4)*Math.sqrt(Math.max(0,1-v*v));
  B[i*3]=X;B[i*3+1]=Y;B[i*3+2]=Z;SS[i]=Math.abs(s);VV[i]=v;
  const ch=sm(.13,.03,Math.abs(Math.abs(s)-.3+(v-.3)*.55))*sm(-.15,.15,v)*sm(.8,.5,v),ed=sm(.6,1,Math.abs(s));cl[i*3]=.05+.6*ch+.1*ed;cl[i*3+1]=.08+.62*ch+.16*ed;cl[i*3+2]=.17+.6*ch+.22*ed;
  let sp=0;for(const [a,c] of ST)sp=Math.max(sp,sm(.13,0,Math.hypot(s-a,(v-c)*.8)));gl[i]=sp}
 g.setAttribute('color',new T.BufferAttribute(cl,3));g.setAttribute('aGl',new T.BufferAttribute(gl,1));
 const mm=sk(0xffffff,{vc:1,ds:1,r:.35,m:.1,rim:0x7fe6ff,ri:.6,g:1,glow:0x9ff4ff,gi:1.6}),body=mk(g,mm);b.add(body);
 const fm=sk(0x16223a,{r:.4,rim:0x7fe6ff,ri:.5});for(const s of[-1,1])leaf(b,fm,.42,.11,s*.3,.06,.86,V(s*.12,-.2,1),.35);
 const E=[eye(b,-.42,.1,.8,.065,0x7fe6ff,V(0,.05,.45)),eye(b,.42,.1,.8,.065,0x7fe6ff,V(0,.05,.45))];
 const tl=piv(b,0,.05,-.9);cyl(tl,sk(0x0e1626),.035,.006,1.4,0,0,0,-PI/2);
 return(t,dt,c)=>{const A=P.array;for(let i=0;i<n;i++){A[i*3]=B[i*3];A[i*3+2]=B[i*3+2];A[i*3+1]=B[i*3+1]+.55*Math.pow(SS[i],1.6)*Math.sin(t*2.1-SS[i]*1.5+VV[i]*1.1)}P.needsUpdate=true;g.computeVertexNormals();
  tl.rotation.y=Math.sin(t*1.3)*.25;const lp=(t/13+.3)%1;if(lp<.1){const k=lp/.1;c.b.position.y=Math.sin(k*PI)*c.u*8;c.b.rotation.x=-(.7-k*1.4)}else{c.b.position.y=c.u*.04+Math.sin(t*1.1)*c.u*.05;c.b.rotation.x=0}
  mm.userData.u.uGlI.value=1.3+.5*Math.sin(t*2.3);blink(E,t,.7)}}},
sousouri:{u:.045,mode:'fly',v:.15,alt:.26,ah:.45,build(b){
 const fu=sk(0xffffff,{vc:1,r:.9,rim:0xffb070,ri:.55}),hf=sk(0x6e3a1c,{r:.9,rim:0xffb070,ri:.5}),dk=sk(0x24120a,{r:.6}),mem=sk(0x4a2014,{ds:1,r:.65,op:.93,rim:0xff9a50,ri:1,rp:1.5}),bone=sk(0x6a3018,{r:.6});
 bod(b,fu,1.1,t=>.33*Math.pow(Math.sin(PI*Math.min(1,.05+t)),.6),0,0,0,1,1,16,12,null,(x,y,z)=>{const k=sm(0,.4,z);return[.4+.5*k,.2+.32*k,.1+.08*k]});
 const hd=piv(b,0,.12,.62);ell(hd,hf,.3,.28,.3,0,0,0,16);cone(hd,hf,.15,.34,0,-.05,.18,PI/2,0,0,10);ell(hd,dk,.06,.045,.05,0,-.05,.52,8);for(const s of[-1,1])cone(hd,dk,.1,.26,s*.17,.2,-.04,-.2,0,-s*.35,8);
 const E=[eye(hd,-.13,.07,.24,.075,0xffa040,V(0,0,0)),eye(hd,.13,.07,.24,.075,0xffa040,V(0,0,0))];
 const W=[1,-1].map(s=>{const sh=piv(b,s*.26,.1,.1),ip=[[0,.22],[.95,.12],[.95,-.3],[.5,-.42],[0,-.5]];flat(sh,mem,s>0?ip:mirror(ip));cyl(sh,bone,.035,.03,.95,0,0,.12,0,0,-s*PI/2);
  const wr=piv(sh,s*.95,0,.12),op=[[0,0],[.55,.12],[1.15,-.18],[.95,-.5],[.62,-.38],[.4,-.72],[.18,-.45],[0,-.42]];flat(wr,mem,s>0?op:mirror(op));
  for(const [fx,fz] of [[.55,.12],[1.15,-.18],[.4,-.72]])stick(wr,bone,.02,.01,V(0,0,0),V(s*fx,0,fz),5);return{sh,wr,s}});
 const fr=piv(b,0,-.32,.12);stick(fr,dk,.012,.012,V(0,0,0),V(0,-.2,0),4);const fruit=ell(fr,gw(0xffa53a),.13,.17,.13,0,-.33,0,12);leaf(fr,sk(0x3faa4a),.18,.07,0,-.2,0,V(.6,.3,.2));halo(fr,0xff9a2a,.9,.6,0,-.33,0);
 return(t,dt,c)=>{const f=t*6.3;W.forEach(w=>{w.sh.rotation.z=w.s*(Math.sin(f)*.65+.08);w.wr.rotation.z=w.s*Math.sin(f-.8)*.55});c.b.position.y+=Math.sin(f+1.4)*c.u*.22;
  fr.rotation.x=Math.sin(t*2)*.25;fr.rotation.z=Math.sin(t*1.6)*.2;pulse(fruit,1+.08*Math.sin(t*5));hd.rotation.y=Math.sin(t*.8)*.25;blink(E,t,.2)}}},
katonwar:{u:.042,mode:'fly',v:.11,alt:.14,ah:.35,build(b){
 const pl=sk(0x34291f,{r:.45,m:.15,rim:0x9a7cff,ri:.75,rp:2}),bk=sk(0xd6cdc2,{r:.35});
 bod(b,pl,1.2,t=>.35*Math.pow(Math.sin(PI*(.04+.92*t)),.7),0,0,0,1,1.05);
 const hd=piv(b,0,.2,.55);ell(hd,pl,.29,.29,.31,0,0,0,16);const bp=piv(hd,0,-.02,.24);cone(bp,bk,.12,.22,0,0,0,PI/2+.3,0,0,10);cone(bp,bk,.05,.14,0,-.07,.19,PI-.3,0,0,6);
 const E=[eye(hd,-.17,.07,.17,.07,0xffb347,V(0,0,0)),eye(hd,.17,.07,.17,.07,0xffb347,V(0,0,0))];
 const W=[1,-1].map(s=>{const p=piv(b,s*.26,.12,.08),L=[];for(let i=0;i<9;i++){const k=i/8,a=.15+k*1.15;L.push([s*(.08+k*.72),0,-.05-k*.08,V(s*Math.sin(a),0,-Math.cos(a)),.5+.55*k,.11,.12])}for(let i=0;i<6;i++){const k=i/5;L.push([s*(.08+k*.55),.03,.02,V(s*Math.sin(.3+k),.0,-Math.cos(.3+k)),.32+.2*k,.1,.14])}feathers(p,pl,L);return{p,s}});
 const tl=piv(b,0,.02,-.5),TF=[];for(let i=0;i<6;i++){const m=sk(0x2e2620,{r:.35,rim:0xffffff,ri:.4,e:0xff00ff,ei:.55});TF.push({m,p:piv(tl)});leaf(TF[i].p,m,1.05+(2.5-Math.abs(i-2.5))*.12,.1,0,0,0,V(0,-.05,-1),.12)}
 const fg=fanGeo(1.5,.95,0,24);attr(fg,null,(x,y)=>{const h=(Math.atan2(y,x)-PI/2+.5)/1;const c=new T.Color().setHSL(((h%1)+1)%1,1,.55);return[c.r,c.g,c.b]});
 const fan=new T.Mesh(fg,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,alphaMap:fadeTex(),toneMapped:false}));fan.rotation.x=-PI/2;fan.position.set(0,.02,-.9);fan.castShadow=false;tl.add(fan);
 return(t,dt,c)=>{const fl=sm(-.3,.2,Math.sin(t*.55)),wf=Math.sin(t*8.5);W.forEach(w=>w.p.rotation.z=w.s*(wf*.62*fl+.05+(1-fl)*.04));c.b.position.y+=wf*fl*c.u*.15;
  const spd=sm(.5,1,Math.sin(t*.37+1));TF.forEach((f,i)=>{f.p.rotation.y=(i-2.5)*(.07+.13*spd);f.m.emissive.setHSL((t*.12+i/6)%1,1,.5);f.m.emissiveIntensity=.35+.5*spd});fan.material.opacity=.32*spd;
  pl.userData.u.uRimC.value.setHSL((t*.05)%1,.7,.65);tl.rotation.x=Math.sin(t*1.2)*.08;blink(E,t,.5)}}},
rosgranit:{u:.06,mode:'land',v:.009,ah:3,rmax:.2,build(b){
 const stone=(sx,sy,sz,seed)=>{const g=new T.SphereGeometry(1,30,20),p=g.attributes.position,c=[],gl=[];
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),n=noise3(x*1.8+seed,y*1.8,z*1.8+seed),fl=Math.pow(1-Math.abs(Math.sin(Math.atan2(z,x)*6+n*3)),6)*sm(-.4,.85,y);
   const d=1+.16*(n-.5)+.05*(noise3(x*5+seed,y*5,z*5)-.5)-.09*fl;p.setXYZ(i,x*d,y*d,z*d);const h=hash(i*.731+seed),sp=h<.07?.35:h>.9?1.18:1,k=(.82+.25*n)*sp*(1-.3*fl);c.push(.86*k,.58*k,.52*k);gl.push(fl*sm(.5,-.6,y)+.6*sm(-.55,-.9,y))}
  g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setAttribute('aGl',new T.Float32BufferAttribute(gl,1));g.computeVertexNormals();const o=mk(g,gm);o.scale.set(sx,sy,sz);return o};
 const gm=sk(0xffffff,{vc:1,r:.82,rim:0xffc8b8,ri:.25,g:1,glow:0x48ffd8,gi:1.2}),moss=sk(0x4f9a3a,{r:.95,rim:0xc8ff8a,ri:.4});
 const tor=stone(1,1.15,.85,1.3);tor.position.y=1.5;b.add(tor);
 const hd=piv(b,0,2.6,.1),hs=stone(.46,.42,.44,4.1);hd.add(hs);ell(hd,moss,.4,.11,.4,0,.34,-.02,14);
 const E=[0,1].map(i=>{const e=piv(hd,(i?1:-1)*.17,.04,.38);ell(e,gw(0x6bffe0),.1,.03,.04,0,0,0,10);return e});halo(hd,0x48ffd8,.9,.3,0,.04,.4);
 const A=[1,-1].map(s=>{const p=piv(b,s*1.02,2.05,0),u=stone(.36,.42,.34,s*7);u.position.y=-.35;p.add(u);const f=stone(.32,.38,.3,s*9);f.position.y=-.92;p.add(f);const h=stone(.3,.26,.3,s*11);h.position.y=-1.36;p.add(h);return{p,s}});
 const L=[1,-1].map(s=>{const p=piv(b,s*.45,.8,0),u=stone(.36,.42,.36,s*13);u.position.y=-.38;p.add(u);const f=stone(.38,.18,.46,s*17);f.position.set(0,-.72,.08);p.add(f);return{p,s}});
 ell(b,moss,.42,.12,.42,-.72,2.36,0,14);const tk=sk(0x6a4a34);cyl(b,tk,.04,.03,.5,-.75,2.35,0);for(const [x,y,z] of [[-.75,2.9,0],[-.6,2.8,.12],[-.9,2.78,-.1]])ell(b,sk(0x2f8a3a,{r:.8,rim:0xc8ff8a,ri:.5}),.2,.13,.2,x,y,z,12);
 return(t,dt,c)=>{const ph=t*2;L.forEach(l=>l.p.rotation.x=l.s*Math.sin(ph)*.35);A.forEach(a=>{a.p.rotation.x=-a.s*Math.sin(ph)*.3;a.p.rotation.z=a.s*.08});c.b.rotation.z=Math.sin(ph)*.05;c.b.position.y+=Math.abs(Math.cos(ph))*.05*c.u;
  hd.rotation.y=Math.sin(t*.4)*.35;gm.userData.u.uGlI.value=.9+.7*Math.sin(t*.9);blink(E,t,.3)}}},
/* Cape */
suikerbos:{u:.05,mode:'land',v:.026,ah:2.6,rmax:.25,build(b){
 const ash=sk(0x3d3532,{r:.85,rim:0xffa36a,ri:.45,g:1,glow:0xff6a1a,gi:1.8}),dkh=sk(0x1e1816,{r:.5}),bone=sk(0x5a4636,{r:.7,rim:0xffc090,ri:.3}),cr=sk(0xf6e7d2,{r:.7,rim:0xffffff,ri:.4}),pe=sk(0xf27a97,{r:.5,rim:0xffd0e0,ri:.6,e:0xff3f7a,ei:.22});
 const crk=(x,y,z)=>{const n=noise3(x*3.2+1,y*3.2,z*3.2);return sm(.07,0,Math.abs(n-.5))};
 bod(b,ash,1.55,t=>.36*Math.pow(Math.sin(PI*(.05+.9*t)),.55),0,1.25,0,.95,1.1,22,16,crk);
 const L=legs4(b,ash,.25,1.12,.55,.52,.6,.075,dkh);
 const nk=bod(b,ash,.75,t=>.15+.05*(1-t),0,1.72,.9,1,1.1,14,8,crk);nk.rotation.x=-.95;
 const hd=piv(b,0,2.05,1.15);bod(hd,ash,.62,t=>.2*Math.pow(Math.sin(PI*(.08+.84*t)),.6)*(1-.35*t),0,0,.12,.9,1,16,10,crk);ell(hd,dkh,.06,.05,.05,0,-.02,.42,8);
 for(const s of[-1,1])leaf(hd,ash,.26,.09,s*.14,.1,-.05,V(s,.5,-.3),.35);
 const E=[eye(hd,-.13,.06,.12,.055,0xffa040,V(0,0,0)),eye(hd,.13,.06,.12,.055,0xffa040,V(0,0,0))];
 const BL=[],bracts=[];for(let i=0;i<14;i++){const a=i/14*TAU;bracts.push([Math.cos(a)*.1,0,Math.sin(a)*.1,V(Math.cos(a)*.75,1,Math.sin(a)*.75),.42,.11,.22])}for(let i=0;i<9;i++){const a=(i+.5)/9*TAU;bracts.push([Math.cos(a)*.06,.05,Math.sin(a)*.06,V(Math.cos(a)*.4,1,Math.sin(a)*.4),.3,.07,.22])}
 const bloom=(p,at,s)=>{const g=piv(p,at.x,at.y,at.z);g.scale.setScalar(s);feathers(g,pe,bracts,8);ell(g,cr,.16,.2,.16,0,.12,0,14);BL.push(g);return g};
 for(const s of[-1,1]){const a0=V(s*.1,.2,-.06),a1=V(s*.42,.75,-.3),a2=V(s*.6,1.12,-.12),m=a0.clone().lerp(a1,.55),t1=V(s*.28,.92,.18);stick(hd,bone,.045,.03,a0,a1);stick(hd,bone,.03,.02,a1,a2);stick(hd,bone,.028,.018,m,t1);bloom(hd,a2,.95);bloom(hd,t1,.62)}
 leaf(b,cr,.26,.12,0,1.42,-.8,V(0,.4,-1),.4);
 return(t,dt,c)=>{gait(L,t,4.4,.4,.55);c.b.position.y+=Math.abs(Math.sin(t*4.4))*.03*c.u;hd.rotation.x=Math.sin(t*2.2)*.06;hd.rotation.y=Math.sin(t*.5)*.3;
  BL.forEach((g,i)=>g.rotation.y=Math.sin(t*.8+i)*.3);pe.emissiveIntensity=.2+.12*Math.sin(t*2);ash.userData.u.uGlI.value=1.4+.8*Math.sin(t*1.3)*Math.sin(t*.37);blink(E,t,.35)}}},
spheni:{u:.042,mode:'land',v:.016,ah:2.3,rmax:.16,build(b){
 const g=attr(new T.SphereGeometry(1,30,22),null,(x,y,z)=>{const front=sm(-.05,.2,z),band=sm(.1,.03,Math.abs(y-(.38-1.1*x*x)))*sm(0,.3,z),dot=hash(Math.round(x*7)*13+Math.round(y*7)*7)>.86&&y<.2&&z>.4?1:0,w=front*(1-band)*(1-dot);return[.07+.88*w,.07+.88*w,.09+.88*w]});
 {const p=g.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i),k=1+.12*(1-y)*.5;p.setX(i,p.getX(i)*k);p.setZ(i,p.getZ(i)*k)}g.computeVertexNormals()}
 const bm=sk(0xffffff,{vc:1,r:.55,rim:0x9fe8ff,ri:.45}),blk=sk(0x111217,{r:.45,rim:0x9fe8ff,ri:.45}),wh=sk(0xf4f6f8,{r:.6}),pk=sk(0xff7f98,{r:.5,e:0xff4f7a,ei:.3});
 const body=mk(g,bm);body.scale.set(.6,.88,.56);body.position.y=.98;b.add(body);
 const SP=[[-.22,.62],[.18,.55],[.02,.42],[-.1,.28],[.26,.35]].map(([x,y])=>{const o=ell(b,gw(0x8ff6ff),.035,.035,.015,x*.6,.98+(y-.15)*.88*.9,.5+.02);return o});
 const hd=piv(b,0,1.98,.06);ell(hd,blk,.36,.35,.36,0,0,0,18);for(const s of[-1,1]){const w=mk(new T.TorusGeometry(.27,.045,6,18,PI*1.05),wh);w.position.set(s*.22,-.02,.05);w.rotation.set(0,s*PI/2,-PI*.55);hd.add(w);ell(hd,pk,.09,.05,.07,s*.17,.13,.22,10)}
 cone(hd,blk,.08,.36,0,-.05,.28,PI/2,0,0,8);
 const E=[eye(hd,-.18,.07,.24,.055,0x8ff6ff,V(0,0,0)),eye(hd,.18,.07,.24,.055,0x8ff6ff,V(0,0,0))];
 const F=[1,-1].map(s=>{const p=piv(b,s*.56,1.35,0);leaf(p,blk,.75,.16,0,0,0,V(s*.25,-1,0),.25);return{p,s}});for(const s of[-1,1])ell(b,sk(0x222228),.18,.06,.25,s*.2,.05,.24,10);
 const cape=streamer(b,ga(0xd8f6ff,.55,fadeTex()),1,1.4,10,0,1.7,-.42);cape.rotation.x=-1.15;
 return(t,dt,c)=>{c.b.rotation.z=Math.sin(t*6.5)*.12;c.b.position.y+=Math.abs(Math.sin(t*6.5))*.06*c.u;F.forEach(f=>f.p.rotation.z=f.s*(.25+.25*Math.sin(t*6.5+f.s)));hd.rotation.y=Math.sin(t*.9)*.35;
  cape.wave(t,.22,4.5);SP.forEach((s,i)=>pulse(s,.85+.3*Math.sin(t*2.4+i*1.9)));blink(E,t,.15)}}},
wingerdraak:{u:.05,mode:'fly',v:.1,alt:.22,ah:.55,build(b,ctx){
 const ns=26,nr=9,u=ctx.u,bark=sk(0xffffff,{vc:1,r:.7,rim:0xd6ff7a,ri:.55});
 const body=tube(ns,nr,bark,(t,sn,cs)=>{const st=.5+.5*Math.sin(t*46+Math.atan2(sn,cs)*2),bel=sm(-.3,-.85,sn);return new T.Color().setRGB(.1+.12*st,.26+.22*st,.03+.03*st).lerp(new T.Color(.55,.66,.2),bel*.6)});ctx.g.add(body);
 const P=arr(ns),R=Array.from({length:ns+1},(_,i)=>{const k=i/ns;return u*.3*(.15+.85*sm(0,.35,k))*(1-.3*sm(.85,1,k))});
 const hm=sk(0x3a4a20,{r:.65,rim:0xd6ff7a,ri:.55});bod(b,hm,.95,t=>.27*Math.pow(Math.sin(PI*(.12+.88*t)),.5)*(1-.45*t),0,0,.2,1,.8,16,10);ell(b,hm,.16,.06,.26,0,-.12,.4,10);
 const E=[eye(b,-.15,.08,.42,.06,0xffc23a,V(0,0,.3),{slit:1}),eye(b,.15,.08,.42,.06,0xffc23a,V(0,0,.3),{slit:1})];
 for(const s of[-1,1]){const pts=[];for(let i=0;i<=10;i++){const k=i/10,a=k*4.4,rr=.2*(1-k*.55);pts.push(V(s*(.1+.18*k),.12+.25*k+rr*Math.sin(a),-.12-.3*k-rr*(1-Math.cos(a))*.4))}const o=mk(new T.TubeGeometry(new T.CatmullRomCurve3(pts),22,.022,5),sk(0x8fae4a,{r:.6,rim:0xe8ff8a,ri:.5}));b.add(o)}
 const lm=sk(0x5f9a2e,{ds:1,r:.6,rim:0xe8ff8a,ri:.7,rp:1.6}),vein=ga(0xdcff8a,.55);
 const WG=new T.Group();ctx.g.add(WG);const W=[1,-1].map(s=>{const p=piv(WG,s*.15,0,0),pts=[[0,.2],[.5,.55],[.7,.35],[1.1,.55],[1.05,.1],[1.55,-.05],[1.05,-.25],[1.15,-.62],[.7,-.45],[.55,-.78],[.25,-.4],[0,-.3]];flat(p,lm,s>0?pts:mirror(pts),0,.01,0);
  for(const [x,z] of [[1.1,.55],[1.55,-.05],[1.15,-.62],[.55,-.78]])stick(p,vein,.018,.006,V(0,.03,0),V(s*x*.9,.03,z*.9),4);return{p,s}});
 const GC=[7,11,15,19].map(i=>{const g=new T.Group();ctx.g.add(g);for(let j=0;j<9;j++){const r=.09,a=j*2.4,h=Math.floor(j/3);ell(g,j%2?gw(0x9a5cff):sk(0x5a2a9a,{r:.3,rim:0xd0a0ff,ri:.8}),r,r,r,Math.cos(a)*.1*(1-h*.3),-.08-h*.13,Math.sin(a)*.1*(1-h*.3),10)}return{g,i}});
 const q=V();return(t,dt,c)=>{const span=u*5.2/c.v;spineFrom(c.path,t,P,span);for(let i=0;i<=ns;i++)P[i].y=c.y+Math.sin(t*2.1-i*.42)*u*.55*(1-.4*i/ns);sideWiggle(P,u*.4,k=>Math.sin(t*2.6-k*7)*(1-k*.7));
  body.upd(P,R);c.b.position.copy(P[ns]);const f=body.F[ns-5];fix(WG,f,0,R[ns-5]*.6,0);WG.scale.setScalar(u);W.forEach(w=>w.p.rotation.z=w.s*(Math.sin(t*3.1)*.5+.18));
  GC.forEach(g=>{fix(g.g,body.F[g.i],0,-R[g.i]*1.05,0);g.g.scale.setScalar(u)});blink(E,t,.6)}}},
kaapdokter:{u:.06,mode:'fly',v:.05,alt:.05,ah:1,build(b,ctx){
 const u=ctx.u,cl=sk(0xf4f7ff,{r:1,rim:0xbfe0ff,ri:.6,rp:1.8,e:0x8a94b4,ei:.28}),N=20,PF=[];
 for(let i=0;i<N;i++){const k=i/(N-1),gq=new T.Group();ctx.g.add(gq);const r=.58*(1-k*.72);for(let j=0;j<3;j++)ell(gq,cl,r*(.7+.4*hash(i*7+j)),r*(.62+.3*hash(i*3+j)),r*(.7+.4*hash(i*5+j)),(hash(i*11+j)-.5)*r,(hash(i*13+j)-.3)*r*.6,(hash(i*17+j)-.5)*r,12);PF.push(gq)}
 ell(b,cl,.58,.52,.62,0,.55,0,18);ell(b,cl,.36,.33,.48,0,.45,.55,16);ell(b,cl,.3,.3,.3,-.32,.78,-.12,12);ell(b,cl,.3,.3,.3,.32,.78,-.12,12);
 const E=[0,1].map(i=>{const e=piv(b,(i?1:-1)*.22,.66,.5);ell(e,gw(0xaee8ff),.075,.05,.04,0,0,0,10);return e});halo(b,0xaee8ff,1.4,.25,0,.66,.5);
 const MN=[-.2,0,.2].map((x,i)=>{const s=streamer(b,ga(0xe8f4ff,.5,fadeTex()),.22,1.2,8,x,.95,-.05);s.rotation.x=-.5;return s});
 const em=emitter(40,true,PFX.mist.c);ctx.g.add(em.obj);let acc=0;const q=V();
 return(t,dt,c)=>{PF.forEach((g,i)=>{const k=(i+1)/N;c.path(t-(i+1)*u*.42/c.v,q);g.position.set(q.x,c.y+u*(.45+Math.sin(t*1.4-i*.45)*.3)-u*2.2*k*k*(.6+.4*Math.sin(t*.25)),q.z);g.scale.setScalar(u*(1+.08*Math.sin(t*2+i)));g.rotation.y=t*.1+i});
  MN.forEach((m,i)=>m.wave(t,.25,3,i));acc+=dt;while(acc>.09){acc-=.09;const g=PF[N-1-(Math.random()*5|0)].position;em.emit(g,V(0,-u*.4,0),2.4,u*.9,u*.6)}em.tick(dt,u*.3,.4);c.b.position.y+=Math.sin(t*1.4)*u*.1;blink(E,t,.8)}}},
callosa:{u:.085,mode:'sea',v:.028,ah:.55,rmax:.6,build(b,ctx){
 const sl=sk(0xffffff,{vc:1,r:.42,m:.05,rim:0x8fc8ff,ri:.5}),sd=sk(0x262d36,{r:.45,rim:0x8fc8ff,ri:.5}),wh=sk(0xe9e4da,{r:.95});
 bod(b,sl,3.4,t=>t<.62?.12+.68*Math.pow(sm(0,.62,t),1.1):.8*Math.sqrt(Math.max(0,1-Math.pow((t-.62)/.38,2))),0,0,0,1,.78,22,18,null,(x,y,z)=>{const w=y<-.25&&noise3(x*3,y*3,z*3)>.55?1:0;const k=.85+.15*noise3(x*5,y*5,z*5);return w?[.8,.8,.78]:[.15*k,.18*k,.22*k]});
 for(let i=0;i<9;i++)ell(b,wh,.06+hash(i)*.06,.04,.06+hash(i*2)*.05,(hash(i*5)-.5)*.5,.42+hash(i*3)*.1,1.25+hash(i*7)*.35,8);
 const E=[eye(b,-.62,-.12,.95,.06,0x8fc8ff,V(0,0,.6)),eye(b,.62,-.12,.95,.06,0x8fc8ff,V(0,0,.6))];
 const FL=[1,-1].map(s=>{const p=piv(b,s*.62,-.3,.65);leaf(p,sd,.95,.36,0,0,0,V(s,-.4,-.3),.18);return{p,s}});
 const tp=piv(b,0,0,-1.62);for(const s of[-1,1])leaf(tp,sd,1.05,.36,0,0,0,V(s,0,-.4),.12);
 const SR=[0x7affd6,0x8fa6ff,0xff9cf0].map((cc,i)=>{const s=streamer(b,ga(cc,.55,fadeTex()),.32,2.6,12,(i-1)*.35,.55,.3-i*.4);s.rotation.x=PI/2;return s});
 const em=emitter(30,true,u2=>[.9,.97,1,1.2,(1-u2)*.6]);ctx.g.add(em.obj);const sp=V();let blew=null;
 return(t,dt,c)=>{tp.rotation.x=Math.sin(t*1.2)*.35;FL.forEach(f=>f.p.rotation.z=f.s*Math.sin(t*1.2+.5)*.2);SR.forEach((s,i)=>{s.wave(t,.35,1.6,i*2);s.material.opacity=.3+.25*Math.sin(t*1.1+i*2)});
  const lp=(t/26+.5)%1;if(lp<.07){const k=lp/.07;c.b.position.y=Math.sin(k*PI)*c.u*3-c.u*.3;c.b.rotation.x=-(.8-k*1.6)}else{c.b.position.y=-c.u*.32+Math.sin(t*.8)*c.u*.05;c.b.rotation.x=Math.sin(t*1.2)*.03}
  if(blew==null)blew=t-5;if(t-blew>8){blew=t;sideAt(sp,c.b,c.u,0,.62,1.05);for(let i=0;i<14;i++){const s=i%2?1:-1;em.emit(sp,V(s*c.u*.35,c.u*2.2,c.u*.2).applyQuaternion(c.b.quaternion),1.4,c.u*.6,c.u*.4)}}em.tick(dt,c.u*1.4,.6);blink(E,t,.05)}}},
rooikat:{u:.05,mode:'land',v:.032,ah:1.95,rmax:.25,build(b){
 const fu=sk(0xffffff,{vc:1,r:.85,rim:0xffc890,ri:.5}),lg=sk(0xb8683a,{r:.85,rim:0xffc890,ri:.45}),bk=sk(0x1d1512,{r:.6}),be=sk(0xf3e4cf,{r:.9}),pi=sk(0xf2b49a,{r:.8});
 bod(b,fu,1.45,t=>.3*Math.pow(Math.sin(PI*(.04+.92*t)),.6),0,1.05,0,.9,1,20,14,null,(x,y,z)=>{const k=sm(.0,-.22,y);return[.74+.2*k,.4+.45*k,.22+.55*k]});
 const L=legs4(b,lg,.22,.95,.5,.48,.5,.07);
 const tl=bod(b,lg,.55,t=>.08*Math.sin(PI*(.1+.9*t)),0,1.0,-.88,1,1,10,6);tl.rotation.x=.6;
 const hd=piv(b,0,1.45,.82);ell(hd,lg,.32,.29,.33,0,0,0,18);ell(hd,be,.17,.13,.16,0,-.1,.26,12);ell(hd,bk,.055,.04,.04,0,-.02,.4,8);for(const s of[-1,1])ell(hd,bk,.02,.13,.02,s*.13,-.05,.29,6);
 const TP=[],tips=[];for(const s of[-1,1]){const ep=piv(hd,s*.16,.22,-.06);ep.rotation.z=-s*.16;const o=cone(ep,bk,.11,.5,0,0,0,0,0,0,10);o.scale.z=.45;const i2=cone(ep,pi,.06,.3,0,.02,.025,0,0,0,8);i2.scale.z=.4;cone(ep,bk,.022,.32,0,.48,0,0,0,s*.25,5);tips.push(ell(ep,gw(0xfff27a),.045,.06,.045,-s*.07,.8,0,8));TP.push(ep)}
 const E=[eye(hd,-.14,.06,.26,.075,0xf2c230,V(0,0,0),{slit:1}),eye(hd,.14,.06,.26,.075,0xf2c230,V(0,0,0),{slit:1})];
 const lgeo=new T.BufferGeometry();lgeo.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(36),3));const bolt=new T.Line(lgeo,new T.LineBasicMaterial({color:0xfff7a0,transparent:true,blending:T.AdditiveBlending,toneMapped:false}));hd.add(bolt);
 return(t,dt,c)=>{gait(L,t,6.5,.45,.6);const lp=(t/9)%1;if(lp<.09){const k=lp/.09;c.b.position.y+=Math.sin(k*PI)*c.u*1.8;c.b.rotation.x=-.35*Math.cos(k*PI)}else c.b.rotation.x=0;
  const a=lgeo.attributes.position.array;for(let i=0;i<12;i++){const k=i/11;a[i*3]=-.23+k*.46+(i&&i<11?(Math.random()-.5)*.12:0);a[i*3+1]=1+Math.sin(k*PI)*.2+(Math.random()-.5)*.08;a[i*3+2]=-.06}lgeo.attributes.position.needsUpdate=true;
  bolt.material.opacity=Math.random()<.3?1:.12;tips.forEach(tp=>pulse(tp,.8+Math.random()*.6));hd.rotation.y=Math.sin(t*.7)*.25;blink(E,t,.25)}}},
/* Dubai */
shaheen:{u:.042,mode:'fly',v:.19,alt:.45,ah:.35,build(b){
 const sl=sk(0xffffff,{vc:1,r:.6,rim:0xffd28a,ri:.5}),wm=sk(0x4f5d72,{ds:1,r:.6,rim:0xffc070,ri:.65,rp:1.8}),dk=sk(0x1f2430,{r:.5}),yl=sk(0xf2c43a,{r:.45}),cr=sk(0xf1e6cf,{r:.8}),gold=gw(0xffb43a);
 bod(b,sl,1.25,t=>.32*Math.pow(Math.sin(PI*(.05+.9*t)),.65),0,0,0,1,1.05,18,14,null,(x,y,z)=>{const ch=sm(-.02,-.18,y)*sm(-.5,.25,z),bar=ch*(Math.sin(z*42)>.5?.6:0);return[.34+ch*(.58-bar),.4+ch*(.48-bar),.5+ch*(.3-bar)]});
 const hd=piv(b,0,.16,.6);ell(hd,dk,.27,.26,.29,0,0,0,16);for(const s of[-1,1]){ell(hd,cr,.11,.14,.13,s*.17,-.1,.1,10);ell(hd,dk,.045,.12,.05,s*.2,-.1,.15,8)}cone(hd,yl,.07,.12,0,-.02,.25,PI/2,0,0,8);cone(hd,dk,.06,.16,0,-.04,.32,PI/2+.6,0,0,8);
 const E=[eye(hd,-.16,.06,.17,.07,0xffd64a,V(0,0,0)),eye(hd,.16,.06,.17,.07,0xffd64a,V(0,0,0))];
 const W=[1,-1].map(s=>{const p=piv(b,s*.26,.06,.12),arm=[[0,.25],[.9,.18],[1.0,-.25],[0,-.42]];flat(p,wm,s>0?arm:mirror(arm));const F=[],T2=[];for(let i=0;i<7;i++){const k=i/6,a=.15+k*1.0,x=s*(.65+k*.35),len=.55+.6*Math.sin(k*PI*.8+.3),d=V(s*Math.cos(a)*.6+s*.4,0,-Math.sin(a));F.push([x,0,.0-k*.1,d,len,.1,.1]);const tip=d.clone().normalize().multiplyScalar(len*.85);T2.push([x+tip.x,.012,-k*.1+tip.z,d,len*.25,.07,.1])}
  feathers(p,wm,F);feathers(p,gold,T2,8);return{p,s}});
 const tl=piv(b,0,0,-.55);feathers(tl,wm,[-2,-1,0,1,2].map(i=>[0,0,0,V(i*.1,-.04,-1),.6,.1,.1]));
 return(t,dt,c)=>{const fl=(t%6)<1.7?1:0,sp=(t/14+.3)%1;let fold=0;if(sp<.14){const k=sp/.14;fold=Math.sin(k*PI);c.b.position.y-=fold*c.u*12;c.b.rotation.x=fold*.85}
  W.forEach(w=>{w.p.rotation.z=w.s*(fl*Math.sin(t*12)*.55+.06+Math.sin(t*.9)*.04)*(1-fold);w.p.rotation.y=w.s*fold*1.0});tl.rotation.x=Math.sin(t*.7)*.1;blink(E,t,.75)}}},
lulu:{u:.05,mode:'sea',v:.02,ah:1.4,rmax:.25,build(b){
 const ns=40,nr=10,shm=sk(0xffffff,{vc:1,r:.25,m:.15,rim:0xffc0f0,ri:.8,rp:1.6});
 const shell=tube(ns,nr,shm,(t,sn,cs)=>{const st=Math.sin(t*62+cs*1.2)>.25&&t>.25&&sn>-.3;return st?new T.Color(.5,.25,.13):new T.Color(.97,.9,.82)},V(1,0,0));b.add(shell);shell.castShadow=true;
 const P=arr(ns),R=[],aE=2.35*PI,ph=-.45-aE;for(let i=0;i<=ns;i++){const k=i/ns,a=k*aE,rr=.085*Math.exp(.29*a);P[i].set(0,1.05+Math.sin(a+ph)*rr,-.1+Math.cos(a+ph)*rr);R.push(.52*rr+.01)}shell.upd(P,R);
 const op=P[ns],dir=V().subVectors(P[ns],P[ns-2]).normalize(),hdp=piv(b,op.x,op.y,op.z);hdp.quaternion.setFromUnitVectors(V(0,0,1),dir);
 const hood=sk(0x9a4a2a,{r:.6,rim:0xffb08a,ri:.5});ell(hdp,hood,.32,.28,.22,0,.12,-.02,14);
 const E=[eye(hdp,-.2,.02,.12,.09,0xffcf5a,V(0,0,-.1)),eye(hdp,.2,.02,.12,.09,0xffcf5a,V(0,0,-.1))];
 const tm=sk(0xd8907a,{r:.6,rim:0xffc0a0,ri:.6}),TN=[];for(let j=0;j<8;j++){const tb=tube(6,5,tm,()=>new T.Color(1,1,1),V(0,1,0));hdp.add(tb);TN.push({tb,P:arr(6),R:[.05,.045,.04,.034,.026,.018,.01],a:j/8*TAU})}
 const pr=piv(hdp,0,-.05,.85);const pearl=ell(pr,gw(0xfff2fa),.15,.15,.15,0,0,0,18);halo(pr,0xffd2ea,1.6,.65);
 return(t,dt,c)=>{c.b.position.y=-c.u*.75+Math.sin(t*1.3)*c.u*.1;const jet=Math.max(0,Math.sin(t*2.2));c.b.scale.setScalar(c.u*(1+.02*jet));
  TN.forEach(o=>{for(let i=0;i<=6;i++){const k=i/6,w=Math.sin(t*2.6-k*3+o.a*2)*.12*k;o.P[i].set(Math.cos(o.a)*.14*(1+k*.6)+w,Math.sin(o.a)*.12*(1+k*.4)-.05+Math.cos(t*2.1+o.a)*.06*k,.05+k*.75)}o.tb.upd(o.P,o.R)});
  pr.position.y=-.05+Math.sin(t*1.7)*.04;pulse(pearl,1+.07*Math.sin(t*3));shm.userData.u.uRimC.value.setHSL((.85+.1*Math.sin(t*.4))%1,.6,.7);blink(E,t,.12)}}},
maha:{u:.05,mode:'land',v:.024,ah:3.5,rmax:.3,build(b){
 const wh=sk(0xf2ede4,{r:.8,rim:0xfff0d0,ri:.45}),dk=sk(0x3a2c22,{r:.7}),hn=sk(0x1c1714,{r:.3,m:.1,rim:0xfff3c4,ri:.35});
 bod(b,wh,1.6,t=>.35*Math.pow(Math.sin(PI*(.05+.9*t)),.55),0,1.35,0,.9,1.05,20,14);
 const L=legs4(b,wh,.24,1.2,.58,.58,.62,.075,dk);
 const nk=bod(b,wh,.75,t=>.15+.04*(1-t),0,1.75,.92,1,1.1,14,8);nk.rotation.x=-.8;
 const hd=piv(b,0,2.12,1.2);bod(hd,wh,.6,t=>.19*Math.pow(Math.sin(PI*(.08+.84*t)),.6)*(1-.3*t),0,0,.12,.85,1,16,10);ell(hd,dk,.07,.12,.26,0,.05,.22,10);for(const s of[-1,1]){ell(hd,dk,.06,.14,.2,s*.13,-.02,.1,10);leaf(hd,wh,.24,.08,s*.13,.12,-.08,V(s,.35,-.3),.35)}
 const E=[eye(hd,-.14,.05,.12,.05,0xd8b060,V(0,0,0)),eye(hd,.14,.05,.12,.05,0xd8b060,V(0,0,0))];
 for(const s of[-1,1]){const a=V(s*.07,.16,-.02),z=V(s*.16,1.75,-.95);stick(hd,hn,.045,.016,a,z,8);const d=V().subVectors(z,a).normalize();for(let i=0;i<7;i++){const r=mk(new T.TorusGeometry(.044-i*.003,.012,5,12),hn);r.position.copy(a).addScaledVector(d,.12+i*.11);r.quaternion.setFromUnitVectors(V(0,0,1),d);r.castShadow=false;hd.add(r)}}
 const mo=piv(hd,0,1.72,-.95),moon=mk(new T.TorusGeometry(.26,.055,8,28,PI*1.3),gw(0xfff3c4));moon.rotation.z=-PI*.15-.6;mo.add(moon);halo(mo,0xfff0c0,1.2,.5);
 cyl(b,dk,.03,.02,.45,0,1.4,-.82,-PI/2-.7,0,0);
 return(t,dt,c)=>{gait(L,t,4.2,.38,.5);c.b.position.y+=Math.abs(Math.sin(t*4.2))*.025*c.u;hd.rotation.x=Math.sin(t*.5)*.1-.05;hd.rotation.y=Math.sin(t*.35)*.2;mo.position.y=1.72+Math.sin(t*1.3)*.05;mo.rotation.z=Math.sin(t*.6)*.2;pulse(moon,1+.05*Math.sin(t*2));blink(E,t,.45)}}},
zawbaa:{u:.05,mode:'land',v:.02,ah:2.1,rmax:.25,fb:[1.3,2.6],build(b,ctx){
 const N=240,g=ptsGeo(N),pts=new T.Points(g,ptsMat(true));pts.frustumCulled=false;b.add(pts);const S=Float32Array.from({length:N*3},(_,i)=>hash(i*.917+3));
 const vm=(o,c)=>{const m=new T.MeshBasicMaterial({map:streakTex(),color:c,transparent:true,opacity:o,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,toneMapped:false});return m};
 const v1=new T.Mesh(new T.CylinderGeometry(1.05,.12,2.7,28,1,true).translate(0,1.35,0),vm(.16,0xffc27a)),v2=new T.Mesh(new T.CylinderGeometry(.75,.08,2.3,24,1,true).translate(0,1.15,0),vm(.12,0xffe2a8));b.add(v1,v2);
 const fc=piv(b,0,2.05,.12),E=[-1,1].map(s=>{const e=piv(fc,s*.17,0,.48);ell(e,gw(0xffd27a),.1,.045,.04,0,0,0,10);return e});halo(fc,0xffb04a,.8,.2,0,0,.4);
 const jw=ell(fc,gw(0x7ff0ff),.05,.05,.05,0,.22,.5,8);
 return(t,dt,c)=>{const A=g.attributes;for(let i=0;i<N;i++){const s0=S[i*3],s1=S[i*3+1],s2=S[i*3+2],h=(s0+t*(.1+.08*s2))%1,r=.1+.98*Math.pow(h,1.3)+.07*Math.sin(t*3+s1*20),a=s1*TAU+t*(4.2-2*h)+h*3;
   A.position.array[i*3]=Math.cos(a)*r;A.position.array[i*3+1]=h*2.8;A.position.array[i*3+2]=Math.sin(a)*r;const w=.35+.65*s2*s2;A.color.array[i*3]=w;A.color.array[i*3+1]=.7*w;A.color.array[i*3+2]=.38*w;A.aSize.array[i]=c.u*(.14+.22*s2)*(1-.35*h);A.aA.array[i]=Math.sin(h*PI)*(.45+.55*s2)}
  for(const k of ['position','color','aSize','aA'])A[k].needsUpdate=true;v1.rotation.y=-t*2.2;v2.rotation.y=-t*3.1;v1.material.map.offset.y=-t*.35;
  c.b.rotation.z=Math.sin(t*.9)*.07;c.b.rotation.x=Math.sin(t*.7)*.05;fc.rotation.y=Math.sin(t*.5)*.5;pulse(jw,1+.3*Math.sin(t*4));blink(E,t,.5)}}},
/* Abu Dhabi */
sulhafa:{u:.06,mode:'sea',v:.02,ah:.5,rmax:.32,build(b,ctx){
 const CT=[];for(let i=0;i<5;i++)CT.push(V(0,1,.75-i*.38).normalize());for(const s of[-1,1])for(let i=0;i<4;i++)CT.push(V(s*.8,.75,.55-i*.42).normalize());for(let i=0;i<16;i++){const a=i/16*TAU;CT.push(V(Math.cos(a),.15,Math.sin(a)).normalize())}const vor=plates(CT);
 const g=new T.SphereGeometry(1,40,14,0,TAU,0,PI/2);{const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setX(i,x*(1-.3*sm(.1,-1,z)))}}
 attr(g,(x,y,z)=>{const[a,c]=vor(x,y,z);return sm(.07,0,c-a)},(x,y,z)=>{const[a]=vor(x,y,z),n=noise3(x*5,y*5,z*5),st=.5+.5*Math.sin(Math.atan2(z,x)*9+n*6+a*20),k=.55+.5*n*st;return[.68*k,.4*k,.14*k]});g.computeVertexNormals();
 const shm=sk(0xffffff,{vc:1,r:.32,m:.05,rim:0xffd28a,ri:.45,g:1,glow:0xffc94a,gi:1.3}),sh=mk(g,shm);sh.scale.set(.95,.36,1.2);sh.position.y=.12;b.add(sh);ell(b,sk(0xe6d39a,{r:.8}),.85,.12,1.05,0,.08,0,20);
 const skn=sk(0x8a6a3a,{r:.7,rim:0xffd8a0,ri:.4});const hd=piv(b,0,.12,1.22);ell(hd,skn,.24,.2,.32,0,0,0,14);cone(hd,sk(0x3a2a18,{r:.4}),.08,.26,0,-.03,.26,PI/2+.15,0,0,8);
 const E=[eye(hd,-.15,.06,.14,.05,0xffd27a,V(0,0,0)),eye(hd,.15,.06,.14,.05,0xffd27a,V(0,0,0))];
 const FF=[1,-1].map(s=>{const p=piv(b,s*.72,.08,.55);leaf(p,skn,1.2,.3,0,0,0,V(s,-.05,-.35),.12);return{p,s}}),RF=[1,-1].map(s=>{const p=piv(b,s*.42,.05,-.95);leaf(p,skn,.45,.22,0,0,0,V(s*.6,0,-1),.14);return{p,s}});
 const HT=[0,1,2,3,4].map(()=>{const o=new T.Mesh(new T.SphereGeometry(1,8,6),gw(0xffd27a));ctx.g.add(o);return o});const q=V();
 return(t,dt,c)=>{FF.forEach(f=>{f.p.rotation.y=f.s*Math.sin(t*1.5)*.45;f.p.rotation.z=f.s*Math.sin(t*1.5+1.2)*.3});RF.forEach(f=>f.p.rotation.y=f.s*Math.sin(t*1.5+2)*.3);
  c.b.position.y=-c.u*.08+Math.sin(t*1.5)*c.u*.05;hd.rotation.y=Math.sin(t*.5)*.25;shm.userData.u.uGlI.value=1.1+.5*Math.sin(t*1.2);
  HT.forEach((h,i)=>{c.path(t-(i+1)*c.u*1.1/c.v-.4,q);h.position.set(q.x+Math.sin(t*3+i)*c.u*.15,.006+Math.abs(Math.sin(t*4+i*1.3))*c.u*.08,q.z);h.scale.setScalar(c.u*(.07+.02*Math.sin(t*5+i)))});blink(E,t,.3)}}},
barq:{u:.036,mode:'fly',v:.34,alt:.3,ah:.25,build(b){
 const ch=sk(0x2c2450,{r:.25,m:.7,rim:0x5ff6ff,ri:1.1,rp:2}),wm=sk(0x1a1630,{ds:1,r:.3,m:.5,rim:0xff5fd8,ri:.9,rp:1.5}),ed=gw(0x7ffcff);
 bod(b,ch,1.3,t=>.22*Math.pow(Math.sin(PI*(.05+.9*t)),.5)*(1-.25*t),0,0,0,1,.9);ell(b,ch,.19,.17,.23,0,.02,.62,14);
 const E=[eye(b,-.11,.07,.74,.06,0x7ffcff,V(0,0,.6)),eye(b,.11,.07,.74,.06,0x7ffcff,V(0,0,.6))];
 const W=[1,-1].map(s=>{const p=piv(b,s*.14,.05,.12),pts=[[0,.18],[.6,.12],[1.4,-.25],[2.15,-.9],[1.3,-.4],[.6,-.14],[0,-.22]];flat(p,wm,s>0?pts:mirror(pts));
  const e=[[0,.18],[.6,.12],[1.4,-.25],[2.15,-.9]];for(let i=0;i<3;i++)stick(p,ed,.022-i*.005,.017-i*.005,V(s*e[i][0],.01,e[i][1]),V(s*e[i+1][0],.01,e[i+1][1]),5);return{p,s}});
 const ST=[-1,1].map(s=>streamer(b,ga(0xff5fd8,.8,fadeTex()),.09,1.7,8,s*.07,0,-.6));
 return(t,dt,c)=>{const bu=Math.sin(t*1.3)>.2?1:0;W.forEach(w=>w.p.rotation.z=w.s*(bu*Math.sin(t*19)*.45+.04));ST.forEach((s,i)=>s.wave(t,.12,7,i*1.5));c.b.rotation.z*=1.6;blink(E,t,.9)}}},
qamariya:{u:.045,mode:'fly',v:.05,alt:.2,ah:.3,build(b){
 const MI=moon().ill,tf=wingTex(0),th=wingTex(1),wmF=sk(0xffffff,{map:tf,emap:tf,e:0xffffff,ei:.3+1.1*MI,ds:1,at:.35,r:.45,rim:0xfff0c0,ri:.4}),wmH=sk(0xffffff,{map:th,emap:th,e:0xffffff,ei:.3+1.1*MI,ds:1,at:.35,r:.45,rim:0xfff0c0,ri:.4});
 const fz=sk(0xf6f1ea,{r:1,rim:0xfff0c8,ri:.7}),gold=sk(0xe8c36a,{r:.35,m:.5,rim:0xfff0b0,ri:.6});
 ell(b,fz,.2,.2,.26,0,0,.15,14);bod(b,fz,.8,t=>.17*Math.pow(Math.sin(PI*Math.min(1,.1+t*.95)),.7),0,-.02,-.38,1,1,14,10);for(let i=0;i<4;i++){const r=mk(new T.TorusGeometry(.15-i*.025,.012,5,16),gold);r.position.z=-.25-i*.14;r.castShadow=false;b.add(r)}
 ell(b,fz,.14,.13,.13,0,.03,.42,12);const E=[eye(b,-.1,.05,.5,.06,0xffd27a,V(0,.03,.42)),eye(b,.1,.05,.5,.06,0xffd27a,V(0,.03,.42))];
 const AN=[1,-1].map(s=>{const p=piv(b,s*.05,.12,.5);leaf(p,gold,.6,.13,0,0,0,V(s*.45,.6,1),.05);return p});
 const plane=(w,h)=>new T.PlaneGeometry(w,h).translate(w/2,0,0).rotateX(-PI/2);
 const W=[1,-1].map(s=>{const f=piv(b,s*.1,.05,.2),h=piv(b,s*.1,.0,.0);f.scale.x=h.scale.x=s;const fo=mk(plane(1.55,1.2),wmF);fo.position.z=-.1;fo.castShadow=false;f.add(fo);const ho=mk(plane(1.1,1.1),wmH);ho.position.z=-.55;ho.castShadow=false;h.add(ho);return{f,h,s}});
 halo(b,0xfff0c0,2.2,.18*(.4+MI));
 return(t,dt,c)=>{const fl=Math.sin(t*7.5);W.forEach(w=>{w.f.rotation.z=w.s*(fl*.75+.15);w.h.rotation.z=w.s*(Math.sin(t*7.5-.5)*.6+.1)});c.b.position.x+=Math.sin(t*.7)*c.u*.6;c.b.position.y+=Math.sin(t*1.4)*c.u*.5+fl*c.u*.08;
  AN.forEach((a,i)=>a.rotation.x=Math.sin(t*2+i)*.1);blink(E,t,.6)}}},
arous:{u:.07,mode:'sea',v:.016,ah:.55,rmax:.4,build(b){
 const bs=sk(0xffffff,{vc:1,r:.7,rim:0xffd0d8,ri:.45}),hm=sk(0x938586,{r:.75,rim:0xffd0d8,ri:.4});
 bod(b,bs,2.7,t=>.1+.52*Math.pow(Math.sin(PI*(.08+.84*t)),.75),0,0,0,1,.85,20,14,null,(x,y,z)=>{const k=.85+.15*noise3(x*4,y*4,z*4),be=sm(0,-.4,y);return[(.55+.25*be)*k,(.49+.24*be)*k,(.5+.22*be)*k]});
 ell(b,hm,.4,.34,.38,0,-.04,1.3,16);const sn=ell(b,hm,.3,.26,.17,0,-.2,1.58,14);sn.rotation.x=.55;for(let i=0;i<6;i++)ell(b,sk(0xc8b8b8),.015,.015,.06,(i-2.5)*.06,-.32,1.66,5);
 const E=[eye(b,-.3,.08,1.45,.04,0x9fffd0,V(0,0,1.3)),eye(b,.3,.08,1.45,.04,0x9fffd0,V(0,0,1.3))];
 const FL=[1,-1].map(s=>{const p=piv(b,s*.48,-.2,.72);leaf(p,hm,.55,.22,0,0,0,V(s*.8,-.4,.3),.18);return{p,s}});
 const tp=piv(b,0,0,-1.35);for(const s of[-1,1])leaf(tp,hm,1.0,.3,0,0,0,V(s,0,-.35),.12);
 const SG=[0,1,2,3,4,5].map(i=>{const m=ga(i%2?0x5fe08a:0x8fffb0,.6,fadeTex());const s=streamer(b,m,.08,1.3+hash(i)*.6,8,(hash(i*3)-.5)*.5,.42,.6-i*.22);return s});
 return(t,dt,c)=>{tp.rotation.x=Math.sin(t*1.0)*.3;FL.forEach(f=>f.p.rotation.z=f.s*Math.sin(t*1.0+.6)*.25);SG.forEach((s,i)=>s.wave(t,.18,2.2,i*1.3,.9));
  const br=(t/9)%1,up=br<.12?Math.sin(br/.12*PI):0;c.b.position.y=-c.u*.38+up*c.u*.3+Math.sin(t*.9)*c.u*.04;c.b.rotation.x=-up*.15;blink(E,t,.2)}}}};
/* the moon tonight (0 new, 0.5 full) and how lit it is */
function moon(d=Date.now()){const ph=(((d/864e5)-10962.76)/29.530588853)%1,p=(ph+1)%1;return{ph:p,ill:(1-Math.cos(p*TAU))/2}}
/* a moth wing painted like the mosque's courtyard: mother of pearl, gold vines and inlaid flowers */
const WT=[];function wingTex(k){if(WT[k])return WT[k];const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');
 g.beginPath();if(k==0){g.moveTo(4,150);g.bezierCurveTo(60,40,200,10,250,60);g.bezierCurveTo(240,130,200,210,120,236);g.bezierCurveTo(70,246,20,220,4,196)}else{g.moveTo(4,40);g.bezierCurveTo(80,10,220,40,240,120);g.bezierCurveTo(250,200,170,250,90,240);g.bezierCurveTo(40,232,10,200,4,150)}g.closePath();
 const gr=g.createLinearGradient(0,0,256,256);gr.addColorStop(0,'#fffaf0');gr.addColorStop(.5,'#eef3ff');gr.addColorStop(1,'#fff0f6');g.fillStyle=gr;g.fill();g.save();g.clip();
 g.globalAlpha=.25;for(let i=0;i<40;i++){g.fillStyle=`hsl(${hash(i*3+k)*360},80%,80%)`;g.beginPath();g.arc(hash(i*7+k)*256,hash(i*11+k)*256,8+hash(i*5)*22,0,TAU);g.fill()}g.globalAlpha=1;
 g.strokeStyle='#c99a3a';g.lineWidth=3;for(let i=0;i<5;i++){g.beginPath();g.moveTo(6,128+(i-2)*14);g.bezierCurveTo(70,60+i*30,150,200-i*35,250,40+i*45);g.stroke()}
 g.lineWidth=1.5;for(let i=0;i<9;i++){const x=40+hash(i*13+k)*190,y=40+hash(i*17+k)*180;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+20,y-25,x+35,y-8);g.stroke()}
 const fl=(x,y,r,cl)=>{for(let j=0;j<5;j++){const a=j/5*TAU;g.fillStyle=cl;g.beginPath();g.ellipse(x+Math.cos(a)*r*.6,y+Math.sin(a)*r*.6,r*.55,r*.28,a,0,TAU);g.fill()}g.fillStyle='#e8b84a';g.beginPath();g.arc(x,y,r*.28,0,TAU);g.fill()};
 [['#2a4cb0',70,110,16],['#c0392b',150,80,13],['#2e8b57',190,150,14],['#d4782a',110,180,12],['#7a3fb0',215,70,10],['#2a4cb0',60,200,10]].forEach(([cl,x,y,r])=>fl(x,k?y+20:y,r,cl));
 g.restore();g.strokeStyle='#b8862a';g.lineWidth=4;g.stroke();const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;return WT[k]=t}
/* ---------- the field journal: who they are and where they live ---------- */
const J={
 lodoice:{t:'Lodoïce',s:'Seed-keeper of the Vallée de Mai',reg:'Seychelles palm forests, above all Praslin',hab:'Palm forest',when:'dusk',a:'#b6ff6a',b:'#173a1c',fx:'spore',gnd:'moss',
  sig:'M12 20c-4 0-6-3-6-6.5S8 8 12 9c4-1 6 2 6 5.5S16 20 12 20zM12 9v11M12 9c-1-3-3-4-5-4M12 9c1-3 3-4 5-4M12 9V4',
  x:'When a coco de mer falls in the Vallée de Mai, the forest holds its breath. Some of the great twin seeds never root; they stand up instead, shake out a crown of fan leaves and walk the valley at dusk with a lantern of spores. Rangers say the rattle of palm leaves on a windless evening is a Lodoïce passing.',
  d:'The coco de mer grows wild only on Praslin and Curieuse. Its seed can weigh around 25 kg, the largest in the plant world, and the Vallée de Mai is a UNESCO World Heritage Site.'},
 granmoun:{t:'Granmoun',s:'The elder who carries a forest',reg:'All the Seychelles, from Mahé to Aldabra',hab:'Upland grass and wet forest',when:'dawn',a:'#ffd27a',b:'#3a2a10',fx:'dust',gnd:'moss',hs:1.3,
  sig:'M3 16c0-5 4-9 9-9s9 4 9 9zM3 16h18M9 7.5 8 16M15 7.5l1 8.5M8.5 11.5h7',
  x:'Granmoun means “elder” in Seychellois Creole, and nobody remembers it young. A garden of ferns and saplings grows on its shell, and each time a century turns a ring of pale light rolls out from it across the hills. It walks at dawn, slowly, and the island waits for it.',
  d:'Aldabra, far to the south-west, holds about 100,000 Aldabra giant tortoises, the largest population of giant tortoises in the world. They can live well over 150 years.'},
 lalinn:{t:'Lalinn',s:'Moon-ray of the lagoon',reg:'The lagoons of the Seychelles',hab:'Lagoons and reef channels',when:'night',a:'#7fe6ff',b:'#0a2440',fx:'bubble',gnd:'sea',tr:[0x7fe6ff,0x2a6cff,1.2,40,0,.12],
  sig:'M12 7c3 0 6 2 10 2-3 3-6 6-10 7-4-1-7-4-10-7 4 0 7-2 10-2zM12 16v5M10 7.5 9 5.5M14 7.5l1-2',
  x:'Lalinn, from the Creole for the moon, flies under the water the way a tern flies over it. The pale spots on its back copy whatever stars are overhead, so fishermen once steered home by the ray rather than the sky. On calm nights it leaps clear of the lagoon and falls back in a shower of light.',
  d:'Reef manta rays feed in Seychelles waters and can span over 4 m. Mantas really do leap right out of the sea, and nobody is quite sure why.'},
 sousouri:{t:'Sousouri',s:'Lantern-bearer of the hills',reg:'The wooded hills of the Seychelles',hab:'Fruit trees and forested hills',when:'dusk',a:'#ffa53a',b:'#3a1a0a',fx:'ember',gnd:'sky',tr:[0xffb05a,0xff4a2a,.5,34,0,.05],
  sig:'M2 9c3 0 4 2 5 4 1-2 3-3 5-3s4 1 5 3c1-2 2-4 5-4-1 4-3 7-6 7-1-1-2-1-4-1s-3 0-4 1c-3 0-5-3-6-7zM12 16v3',
  x:'At dusk the Sousouri lifts off from the breadfruit trees with a lit fruit held in its feet, a lantern for the flight home over the hills. Wherever a drop of its glowing juice lands, a seedling is standing by morning. Gardeners leave the last mango on the tree for it.',
  d:'The Seychelles fruit bat, a flying fox, is often seen in daylight and has a wingspan of up to about a metre. Fruit bats drop the seeds of what they eat, replanting the forests they feed in.'},
 katonwar:{t:'Kato Nwar',s:'Prism parrot of the palm valley',reg:'The Vallée de Mai, and the islands around it',hab:'Palm forest canopy',when:'dawn',a:'#c9a0ff',b:'#24163a',fx:'prism',gnd:'sky',tr:[0xffffff,0xffffff,.45,34,1,.05],
  sig:'M5 19C9 15 13 8 19 4c-1 6-5 11-12 14zM7 17l5-5M16 13l4 2M15 15.5l3.5 3',
  x:'Kato Nwar looks plain brown until the first light of morning finds it. Then its tail splits the sun like a prism and throws colour across the palm leaves, and every bird in the valley starts singing at once. It fans its tail only for people who walk quietly.',
  d:'The Seychelles black parrot, or kato nwar, is the national bird. It lives almost only on Praslin, in and around the Vallée de Mai, and feeds on the fruit of the palms there.'},
 rosgranit:{t:'Rosgranit',s:'The tide-wakened giant',reg:'Granite shores, above all La Digue',hab:'Granite shore',when:'dusk',seen:'At dusk, at low tide',a:'#48ffd8',b:'#3a1c1c',fx:'drip',gnd:'granite',hs:1.2,
  sig:'M4 19c-1-5 1-11 5-13s9 0 11 4 1 8-1 9zM8 8v10M12 6.5V19M16 8v10',
  x:'The fluted pink boulders of La Digue are not all asleep. When the tide drains at dusk, one of them stands, sea water glowing in the grooves the rain cut into it, and walks the waterline putting fallen stones back. By high tide it has sat down again, a little further along the beach than before.',
  d:'La Digue’s granite is around 750 million years old. The Seychelles are among the very few granite islands in the open ocean: a fragment of continent left behind when India drifted away from them.'},
 suikerbos:{t:'Suikerbos',s:'Warden of the burned slopes',reg:'Table Mountain and the Peninsula',hab:'Mountain fynbos',when:'dawn',a:'#ff8a5a',b:'#3a1410',fx:'ember',gnd:'rock',
  sig:'M12 21v-6M12 15c-4 0-6-3-6-7 2 1 3 2 3 3 0-3 1-5 3-7 2 2 3 4 3 7 0-1 1-2 3-3 0 4-2 7-6 7z',
  x:'After a fire, before anything green returns, walkers on the Peninsula have found the hoofprints of the Suikerbos in the ash. Its antlers are king proteas and embers still glow in the cracks of its hide. Wherever it walks the fynbos comes back, as if the mountain only needed reminding.',
  d:'Suikerbos, “sugarbush”, is the Afrikaans name for proteas. Fynbos needs fire: many of its plants only release seed or resprout after a burn. The king protea is South Africa’s national flower.'},
 spheni:{t:'Spheni',s:'Surf-sprite of Boulders',reg:'Boulders Beach, Simon’s Town',hab:'Sheltered granite coves',when:'dawn',a:'#8ff6ff',b:'#0c2430',fx:'foam',gnd:'rock',
  sig:'M12 3c2 0 3 2 3 4 2 2 3 5 3 8 0 4-3 6-6 6s-6-2-6-6c0-3 1-6 3-8 0-2 1-4 3-4zM9 21l-1 1M15 21l1 1M10.5 13h.01M13.5 15h.01',
  x:'Spheni walks out first in the morning, before the rest of the colony, to tell the sea it is safe. Its chest spots glow like the first stars it ever saw, a pattern no other sprite shares, and a cape of foam follows it down to the water and back.',
  d:'Every African penguin at Boulders has its own pattern of black chest spots, like a fingerprint. The species was listed as Critically Endangered in 2024.'},
 wingerdraak:{t:'Wingerdraak',s:'Vine dragon of the Winelands',reg:'Stellenbosch and Franschhoek',hab:'Vineyards and oak avenues',when:'dusk',seen:'At dusk, at harvest',a:'#c9ff6a',b:'#1e2a0c',fx:'leaf',gnd:'sky',tr:[0xd8ff7a,0x9a5cff,.35,30,0,.06],
  sig:'M12 3c3 2 3 5 0 7s-3 5 0 7M15 6c2-1 4 0 5 2M9 13c-2-1-4 0-5 2M10.5 19.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0',
  x:'Wingerdraak sleeps coiled through the vines most of the year, and pickers sometimes find a stem that is warm. At harvest it wakes, unrolls its leaf wings and flies low over the valleys at dusk with its grape lanterns glowing, and the season’s best barrel is said to be the one it slept beside.',
  d:'Wingerd is Afrikaans for vineyard and draak for dragon. Wine has been made at the Cape since 1659, and harvest in the Stellenbosch and Franschhoek valleys runs from about February to April.'},
 kaapdokter:{t:'The Cape Doctor',s:'Keeper of the tablecloth',reg:'Table Mountain, Cape Town',hab:'The flat summit and the wind',when:'day',seen:'Summer afternoons',a:'#aee8ff',b:'#1a2a40',fx:'mist',gnd:'sky',hs:1.4,
  sig:'M3 19h18M5 19l2-5h10l2 5M6 11a3 3 0 0 1 3-3 4 4 0 0 1 7 1 2.5 2.5 0 0 1 1 4.5H7A2.5 2.5 0 0 1 6 11z',
  x:'When the Cape Doctor lies down across Table Mountain, the city calls it the tablecloth. It is a long creature of cloud with the south-easter for breath, and when it rises it pours its tail over the cliffs and sweeps the city air clean. Look up on a summer afternoon and you may catch its pale eyes.',
  d:'The Cape Doctor is the strong south-easterly summer wind, named for the way it was thought to clear the air. It pushes moist air up Table Mountain, where it cools into the “tablecloth” cloud that spills over the edge.'},
 callosa:{t:'Callosa',s:'Singer of the southern bays',reg:'False Bay and the Peninsula',hab:'Shallow, sheltered bays',when:'night',seen:'At night, in spring',a:'#8fa6ff',b:'#141a3a',fx:'bubble',gnd:'sea',tr:[0x7affd6,0x8fa6ff,1.4,40,0,.18],
  sig:'M12 21c0-5-1-8-4-10-2-1-5-1-6-3 3 0 5 0 7 1 1-1 2-3 3-3s2 2 3 3c2-1 4-1 7-1-1 2-4 2-6 3-3 2-4 5-4 10z',
  x:'Every spring Callosa comes inshore to sing to her calf, a song so low you feel it in the rocks before you hear it. Ribbons of light rise from her back as she sings, and on still nights they reach high enough to catch the moon.',
  d:'Southern right whales come to Cape bays to calve, roughly from June to November. They have no dorsal fin, a V-shaped blow, and pale callosities on the head whose pattern identifies each whale.'},
 rooikat:{t:'Rooikat',s:'Storm-eared hunter',reg:'The wild edges of Cape Town',hab:'Rocky fynbos',when:'dusk',a:'#fff27a',b:'#3a2410',fx:'spark',gnd:'rock',
  sig:'M5 20 7 5l4 6h2l4-6 2 15M7 5 6 2M17 5l1-3M9.5 15h.01M14.5 15h.01',
  x:'Before a Cape storm breaks, the tufts on Rooikat’s ears begin to spark. It hunts in the still minute before the first thunderclap, and it can leap at a passing bird and be gone before the rain arrives.',
  d:'Rooikat is Afrikaans for the caracal. Caracals still live on the wild edges of Cape Town and can leap about 3 m into the air to catch birds.'},
 shaheen:{t:'Shaheen',s:'The falcon who carries the sunset',reg:'The Dubai coast',hab:'High air over the towers',when:'dusk',a:'#ffb43a',b:'#2a1a0a',fx:'gold',gnd:'sky',tr:[0xffd27a,0xff6a2a,.5,40,0,.04],
  sig:'M3 6c5 1 8 3 9 7 1-4 4-6 9-7-3 4-5 8-9 13-4-5-6-9-9-13z',
  x:'At sunset Shaheen climbs until its wingtips catch the last light, and it keeps them lit long after the sun is down. Then it stoops, faster than anything else in the sky, and draws a gold line down past the towers. Falconers say no hood was ever made that it would agree to wear.',
  d:'Shaheen is Arabic for the peregrine falcon, the fastest animal on Earth at over 300 km/h in a dive. Falconry is part of Emirati heritage and is on UNESCO’s list of intangible cultural heritage.'},
 lulu:{t:'Lulu',s:'Pearl-keeper of the old banks',reg:'Dubai’s coastal waters',hab:'Oyster banks in the warm shallows',when:'night',a:'#ffd2ea',b:'#2a1430',fx:'bubble',gnd:'sea',hs:1.2,
  sig:'M12 12m-2 0a2 2 0 1 1 4 0a4 4 0 1 1-8 0a6 6 0 1 1 12 0a8 8 0 0 1-8 8',
  x:'In the pearling days, divers working the banks off Dubai sometimes saw a light down among the oysters. It was Lulu, holding up a pearl to light the way for anyone who had stayed down too long. It still circles the old banks at night, though the dhows no longer come.',
  d:'Lulu, or lu’lu’, is Arabic for pearl. Before oil, pearling was the heart of life on this coast; divers held their breath for over a minute at a time, dozens of times a day, all through the summer season.'},
 maha:{t:'Maha',s:'The moon oryx',reg:'The desert inland from Dubai',hab:'Gravel plains and dunes',when:'night',seen:'On moonlit nights',a:'#fff3c4',b:'#2a2418',fx:'moon',gnd:'sand',
  sig:'M8 21c0-4 1-6 4-6s4 2 4 6M10 15 7 3M14 15l3-12M8.5 6c2 1.5 5 1.5 7 0',
  x:'Maha walks the dunes beyond the city on moonlit nights, and the crescent between its horns is said to be the moon resting. Travellers lost in the sand followed its white shape home, which is why in the old stories it is never hunted.',
  d:'Maha is the Arabic name for the Arabian oryx. It was extinct in the wild by 1972 and was brought back through captive breeding; the UAE now looks after some of the largest herds.'},
 zawbaa:{t:'Zawba’a',s:'The whirlwind that remembers',reg:'The desert edge of Dubai',hab:'Open sand',when:'day',seen:'In the heat of the day',a:'#ffc27a',b:'#3a2410',fx:'sand',gnd:'sand',hs:1.3,
  sig:'M4 5h16M6 9h12M8 13h8M10 17h5M11 21h2',
  x:'At noon, when the air over the sand shimmers, a dust devil sometimes stands still long enough to look at you. That is Zawba’a. It gathers sand from every dune it crosses and keeps it turning, and if you listen closely the grains whisper the names of the places they came from.',
  d:'Zawba’a is Arabic for a whirlwind or dust devil. Dust devils form when the ground heats strongly and a rising column of hot air starts to spin.'},
 sulhafa:{t:'Sulhafa',s:'Lantern-shell of Saadiyat',reg:'Saadiyat Island, Abu Dhabi',hab:'Beaches and coral shallows',when:'night',seen:'At night, in nesting season',a:'#ffc94a',b:'#2a1a08',fx:'gold',gnd:'sea',tr:[0xffd27a,0xffa03a,.9,30,0,.14],
  sig:'M12 6c4 0 6 3 6 7s-3 6-6 6-6-2-6-6 2-7 6-7zM12 6V4M7 9 4 7M17 9l3-2M7 17l-2 2M17 17l2 2M9 12h6',
  x:'On summer nights Sulhafa hauls out on Saadiyat’s beach, her shell glowing along every seam like a lantern. When the nests hatch, the hatchlings follow her glow instead of the city lights, and she leads them down into the dark water.',
  d:'Sulahfa is Arabic for turtle. Critically Endangered hawksbill turtles nest on Saadiyat’s beaches each year, roughly from April to July, and the nesting beach is protected for them.'},
 barq:{t:'Barq',s:'Lightning sprite of Yas',reg:'Yas Island, Abu Dhabi',hab:'Long straights and night air',when:'night',a:'#7ffcff',b:'#1a0f2a',fx:'spark',gnd:'sky',tr:[0x7ffcff,0xff5fd8,.9,70,0,.035],
  sig:'M2 12c5-1 8-4 10-8 0 4 2 6 6 6l4 1-4 1c-4 0-6 2-6 6-2-4-5-7-10-6z',
  x:'Barq, Arabic for lightning, was born the night someone left a camera shutter open over Yas and the tail-lights drew a ribbon of light around the island. It cannot keep still. It runs the lap in a blink on scythe-shaped wings and leaves its trail glowing long after it has gone.',
  d:'Yas Marina Circuit hosts the Abu Dhabi Grand Prix, which runs from daylight into darkness under floodlights. Swifts, the model for Barq’s wings, are among the fastest birds in level flight.'},
 qamariya:{t:'Qamariya',s:'Moon-moth of the Grand Mosque',reg:'Sheikh Zayed Grand Mosque, Abu Dhabi',hab:'Courtyards and domes',when:'night',a:'#fff0c0',b:'#1e2238',fx:'dust',gnd:'marble',moon:1,
  sig:'M12 7v12M12 9c-3-4-8-4-9-1 0 4 4 5 9 3M12 9c3-4 8-4 9-1 0 4-4 5-9 3M12 13c-2 1-5 3-4 6 2 1 4-2 4-4M12 13c2 1 5 3 4 6-2 1-4-2-4-4M11 6 9 3M13 6l2-3',
  x:'Qamariya’s wings are inlaid like the courtyard: vines and flowers in gold, lapis and mother-of-pearl. It drifts between the domes at night, and its glow follows the moon, so on the darkest night of the month you can barely see it and at full moon it is the brightest thing in the sky.',
  d:'The Sheikh Zayed Grand Mosque has 82 domes and one of the world’s largest marble mosaic courtyards, inlaid with flowers. Its outside lighting shifts with the phases of the moon.'},
 arous:{t:'Arous al-Bahr',s:'Bride of the seagrass',reg:'Abu Dhabi Corniche and beyond',hab:'Seagrass meadows',when:'dawn',a:'#8fffb0',b:'#0c2a1e',fx:'grass',gnd:'sea',tr:[0x8fffb0,0x2aa6b4,1.1,30,0,.2],
  sig:'M3 13c2-3 6-4 10-3s6 0 8-2c-1 3-2 5-5 6-4 1-9 2-13-1zM5 20c1-2 1-4 0-6M9 20c1-2 0-3-1-5M19 20c-1-2-1-4 0-6',
  x:'Sailors called it Arous al-Bahr, the bride of the sea. It grazes the seagrass meadows beyond the Corniche at dawn, trailing ribbons of green from its back, and where it has fed the meadow grows back thicker. Fishermen still lift their nets when they see green ribbons in the water.',
  d:'Dugongs graze on seagrass and are thought to lie behind many mermaid stories. Abu Dhabi’s waters hold the world’s second-largest dugong population, after Australia’s.'}};
const HUNT={sey:['lodoice','granmoun','lalinn','sousouri','katonwar','rosgranit'],cape:['suikerbos','spheni','wingerdraak','kaapdokter','callosa','rooikat'],dxb:['shaheen','lulu','maha','zawbaa'],abu:['sulhafa','barq','qamariya','arous']};
const REGN={sey:'Seychelles',cape:'Cape Town & Winelands',dxb:'Dubai',abu:'Abu Dhabi'};
{let n=0;for(const g in HUNT)for(const k of HUNT[g]){J[k].no=++n;J[k].grp=g}}
const META={};for(const k in SPEC)META[k]={t:J[k].t,s:J[k].s,x:J[k].x,d:J[k].d,zd:Math.max(.24,SPEC[k].u*(SPEC[k].mode=='fly'?5.5:6)),sea:SPEC[k].mode=='sea'?1:0,fly:SPEC[k].mode=='fly'?1:0};
F.HUNT=HUNT;F.J=J;
const WHEN={dawn:['At dawn','M3 18h18M6 18a6 6 0 0 1 12 0M12 6v3M5.6 10.6l1.6 1.4M18.4 10.6l-1.6 1.4M9 21h6'],dusk:['At dusk','M3 17h18M6 17a6 6 0 0 1 12 0M12 4v5M9.5 6.5 12 9l2.5-2.5M8 21h8'],night:['At night','M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z'],day:['By day','M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8']};
const xs=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const svg=(d,c='')=>`<svg class="${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
F.entry=nm=>J[nm]||null;
/* the map label of a creature: a sigil and its name once found, or an uncharted mark */
F.label=(nm,known)=>{const e=J[nm];if(!e)return null;return{h:`<i class="sig" aria-hidden="true">${svg(known?e.sig:'M12 3v3M12 18v3M3 12h3M18 12h3M12 9a3 3 0 1 0 .01 0')}</i>${known?xs(e.t):'Uncharted'}`,
 a:known?`${e.t}, ${e.s}. Open its field journal entry`:'Uncharted creature. Tap to record it in your field journal',c1:e.a,c2:e.b}};
/* the stamp above the name, and the journal entry under it */
F.stamp=nm=>{const e=J[nm];return e?`<i class="sig" aria-hidden="true">${svg(e.sig)}</i><span>Field journal · No. ${String(e.no).padStart(2,'0')}</span><span class="jreg">${xs(REGN[e.grp]||'')}</span>`:''};
F.journal=(nm,o={})=>{const e=J[nm];if(!e)return '';const w=WHEN[e.when]||WHEN.day;let live='';
 if(e.moon){const m=moon(),pc=Math.round(m.ill*100),k=m.ill<.15?'barely there tonight':m.ill<.5?'faint tonight':m.ill<.85?'bright tonight':'at its brightest tonight';live=`<p class="jlive">${svg(WHEN.night[1])}Tonight the moon is ${pc}% lit, so Qamariya is ${k}.</p>`}
 return `<dl class="jfacts"><div><dt>Range</dt><dd>${xs(e.reg)}</dd></div><div><dt>Habitat</dt><dd>${xs(e.hab)}</dd></div><div><dt>Seen</dt><dd>${svg(w[1],'jw')}${xs(e.seen||w[0])}</dd></div></dl>
<p class="jlore">${xs(e.x)}</p>${live}<aside class="jreal"><h4>Where the legend comes from</h4><p>${xs(e.d)}</p></aside>${o.total?`<p class="jcount">${o.found||0} of ${o.total} creatures recorded in your journal</p>`:''}`};

/* ---------- the world around the map ---------- */
let sky,falls,isles=[],motes,moteSeeds;
const REG={
 sey:{top:0x07173a,mid:0x15647f,hor:0xffc48a,aur:0x3dffbf,pl:0x9fe8ff,mote:[.55,1,.6],roof:0x2a9f95},
 cape:{top:0x0b0928,mid:0x3a2d78,hor:0xff9466,aur:0x8f7bff,pl:0xffd0a0,mote:[.6,.75,1],roof:0x3f7f9a},
 dxb:{top:0x170828,mid:0x6a2a6c,hor:0xffc95e,aur:0xff6fd0,pl:0xfff0c0,mote:[1,.85,.45],roof:0xe0b04a},
 abu:{top:0x081633,mid:0x24508a,hor:0xffd9a0,aur:0x7fe8ff,pl:0xe8f0ff,mote:[.85,.95,1],roof:0xf2efe8}};
function buildEnv(){ENV=new T.Group();root.add(ENV);
 const SU={uTime:U.uTime,uTop:{value:C(0)},uMid:{value:C(0)},uHor:{value:C(0)},uAur:{value:C(0)},uPl:{value:C(0)}};
 sky=new T.Mesh(new T.SphereGeometry(45,48,24),new T.ShaderMaterial({uniforms:SU,side:T.BackSide,depthWrite:false,depthTest:false,
  vertexShader:`varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}`,
  fragmentShader:`uniform float uTime;uniform vec3 uTop,uMid,uHor,uAur,uPl;varying vec3 vD;
float h3(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
void main(){vec3 d=normalize(vD);float y=d.y;vec3 c=y>0.?mix(uHor,mix(uMid,uTop,smoothstep(.18,.75,y)),smoothstep(0.,.3,y)):mix(uHor,uTop*.35,smoothstep(0.,-.35,y));
 vec3 q=d*230.;vec3 id=floor(q);float h=h3(id);float st=step(.9962,h)*smoothstep(.55,0.,length(fract(q)-.5))*(.55+.45*sin(uTime*(1.+h*3.)+h*90.));c+=st*smoothstep(.04,.45,y)*vec3(1.,.95,.85)*2.2;
 float az=atan(d.z,d.x),band=.34+.07*sin(az*2.+uTime*.04)+.03*sin(az*5.-uTime*.07),a=exp(-pow((y-band)*7.,2.))*smoothstep(.0,.15,y);
 float cur=.45+.55*sin(az*34.+sin(az*6.+uTime*.25)*2.5+uTime*.15);cur*=.6+.4*sin(az*9.-uTime*.1);c+=uAur*a*cur*.9*(.6+.4*smoothstep(band,band+.15,y+.08));
 vec3 P=normalize(vec3(-.55,.36,-.75)),X=normalize(cross(vec3(0.,1.,0.),P)),Y=cross(P,X);float cd=dot(d,P);
 if(cd>0.){vec2 uv=vec2(dot(d,X),dot(d,Y))/cd;float r=length(uv),pr=.12;
  float ca=cos(.42),sa=sin(.42);vec2 ur=vec2(ca*uv.x-sa*uv.y,sa*uv.x+ca*uv.y);float e=length(vec2(ur.x,ur.y*4.2));
  float ring=smoothstep(.17,.175,e)*smoothstep(.27,.26,e)*(.65+.35*sin(e*160.))*(1.-smoothstep(.2,.24,e)*.35);
  c+=uPl*exp(-max(r-pr,0.)*14.)*.25;
  if(r<pr){vec2 n2=uv/pr;float z=sqrt(max(0.,1.-dot(n2,n2)));float li=clamp(dot(vec3(n2,z),normalize(vec3(.6,.3,.7))),0.,1.);
   vec3 pc=uPl*(.55+.45*sin(n2.y*14.+sin(n2.x*4.)*1.5))*(.1+1.1*li);c=mix(c,pc,smoothstep(pr,pr-.004,r));if(ur.y>0.)c+=uPl*ring*.85;}
  else c+=uPl*ring*.85;}
 vec3 M=normalize(vec3(.62,.5,-.6));float md=acos(clamp(dot(d,M),-1.,1.));c+=vec3(.95,.97,1.)*smoothstep(.035,.03,md)*1.4+vec3(.6,.7,1.)*exp(-md*18.)*.25;
 gl_FragColor=vec4(c,1.);
 #include <encodings_fragment>
}`}));sky.renderOrder=-1000;sky.frustumCulled=false;scene.add(sky);sky.userData.U=SU;
 /* waterfalls where the sea reaches the edge of the world */
 falls=new T.Mesh(new T.CylinderGeometry(3.165,3.32,2.4,360,24,true).translate(0,-1.26,0),new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
  uniforms:{uTime:U.uTime,uMask:{value:null},uSK:{value:1},uCol:{value:C(0x8ff6ff)}},
  vertexShader:`varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform float uTime,uSK;uniform sampler2D uMask;uniform vec3 uCol;varying vec3 vP;
float h1(float x){return fract(sin(x*91.7)*43758.5);}
void main(){float th=atan(vP.z,vP.x);vec2 uv=vec2(.5+cos(th)*${(RAD*.985).toFixed(3)}/uSK,.5-sin(th)*${(RAD*.985).toFixed(3)}/uSK);
 float m=smoothstep(.45,.75,texture2D(uMask,uv).r);if(m<.01)discard;float y=-.06-vP.y,col=floor(th*190.);
 float sp=.75+.5*h1(col),st=fract(y*1.6/sp-uTime*1.1*sp+h1(col+3.)),streak=smoothstep(0.,.2,st)*smoothstep(1.,.45,st);
 float fade=smoothstep(1.3,.05,y)*smoothstep(0.,.03,y);float a=m*fade*(.08+.62*streak*streak)*(.4+.6*h1(col+7.));
 vec3 c=mix(vec3(1.),uCol,clamp(y*1.5,0.,1.));gl_FragColor=vec4(c,a*.6);
 #include <encodings_fragment>
}`}));falls.frustumCulled=false;falls.renderOrder=3;ENV.add(falls);
 /* floating sky-islands */
 for(let i=0;i<6;i++){const s=.12+.16*hash(i*3.1),geo=new T.IcosahedronGeometry(1,3),p=geo.attributes.position,c=[];
  for(let j=0;j<p.count;j++){let x=p.getX(j),y=p.getY(j),z=p.getZ(j);const nz=1+.18*(hash(Math.round(x*5)+Math.round(y*5)*7+Math.round(z*5)*13+i)-.5);
   if(y>.15){y=.15+(y-.15)*.15;c.push(.25,.55,.22)}else{y=y*(1.6+.8*hash(j*.1+i));c.push(.42,.36,.34)}p.setXYZ(j,x*nz,y,z*nz)}
  geo.setAttribute('color',new T.Float32BufferAttribute(c,3));geo.computeVertexNormals();
  const m=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.9,flatShading:true}));m.scale.setScalar(s);m.castShadow=true;
  const tg=new T.Group();tg.add(m);for(let k=0;k<4;k++){const tr=new T.Mesh(new T.ConeGeometry(.12,.45,6).translate(0,.22,0),new T.MeshStandardMaterial({color:0x1e6b3a,roughness:.9,flatShading:true}));tr.position.set((hash(k+i*5)-.5)*1.1,.17,(hash(k*3+i)-.5)*1.1);tr.scale.setScalar(.6+.6*hash(k+i));m.add(tr)}
  const cr=new T.Mesh(new T.OctahedronGeometry(.13),glowM(0x9ffcff,2.5));cr.position.set(0,.38,0);m.add(cr);
  tg.userData={a:i/6*TAU+.4,r:3.75+.7*hash(i+1),y:.25+1.1*hash(i+2),sp:.012+.01*hash(i+4)};ENV.add(tg);isles.push(tg)}
 /* drifting motes of magic over the land */
 const N=500;motes=new T.Points(ptsGeo(N),ptsMat(true));motes.frustumCulled=false;moteSeeds=Float32Array.from({length:N*4},(_,i)=>hash(i*.731));ENV.add(motes)}
function envTick(t){const g=motes.geometry.attributes,R=REG[region]||REG.sey,N=g.aA.count;
 for(let i=0;i<N;i++){const s=moteSeeds.subarray(i*4,i*4+4),a=s[0]*TAU+t*.03*(s[1]-.5),r=Math.sqrt(s[2])*RAD*.92,x=Math.cos(a)*r,z=Math.sin(a)*r,base=info?Math.max(gy(x,z),0):0;
  g.position.array[i*3]=x+Math.sin(t*.4+s[3]*20)*.03;g.position.array[i*3+1]=base+.03+((s[3]+t*.02)%1)*.5;g.position.array[i*3+2]=z+Math.cos(t*.3+s[1]*20)*.03;
  g.color.array[i*3]=R.mote[0];g.color.array[i*3+1]=R.mote[1];g.color.array[i*3+2]=R.mote[2];g.aSize.array[i]=.01+.014*s[1];g.aA.array[i]=.4+.6*Math.max(0,Math.sin(t*(1+s[2]*2)+s[0]*40))}
 for(const k of ['position','color','aSize','aA'])g[k].needsUpdate=true;
 for(const s of isles){const u=s.userData,a=u.a+t*u.sp;s.position.set(Math.cos(a)*u.r,u.y+Math.sin(t*.5+u.a)*.05,Math.sin(a)*u.r);s.rotation.y=-a*.5}}
F.META=META;F._fg=()=>FG;F.hash=hash;
F.info=()=>{const o={};for(const k in META){const m=META[k];o[m.t]={t:m.t,x:m.x,own:1}}return o};
F.desc=()=>{const o={};for(const k in META)o[META[k].t]=META[k].d;return o};
let FM=[];
F.marks=()=>{FM=crs.map(c=>{const m=META[c.name]||{t:c.name};return{t:m.t,s:m.s,k:'pin',cre:c.name,fly:m.fly?1:0,zd:m.zd||.8,p:[1e4,1e4,1e4],g:0}});return FM};
function anchorOf(c){if(c.anchor)return c.anchor();const t=c.obj.children.find(m=>m.F);return t?t.F[Math.floor(t.ns*.6)].p:null}

/* ---------- the land itself: ancient forests and crystal outcrops instead of towns ---------- */
/* ---------- the land itself: ancient forests and crystal outcrops instead of towns ---------- */
function flora(){const {n,sea,S,k,img}=info;if(!img)return;const N=2600,tg=new T.ConeGeometry(.5,1,7).translate(0,.5,0),tk=new T.CylinderGeometry(.08,.12,.35,5).translate(0,.17,0);
 const pines=new T.InstancedMesh(tg,new T.MeshStandardMaterial({roughness:.85,flatShading:true}),N),trunks=new T.InstancedMesh(tk,new T.MeshStandardMaterial({color:0x4a3324,roughness:.9}),N);
 const crys=new T.InstancedMesh(new T.OctahedronGeometry(.5,0).scale(.45,1.6,.45).translate(0,.6,0),new T.MeshStandardMaterial({color:0x9fe6ff,emissive:0x3f7cff,emissiveIntensity:.9,roughness:.15,metalness:.2,transparent:true,opacity:.9}),220);
 const m4=new T.Matrix4(),q=new T.Quaternion(),cc=new T.Color();let a=0,b=0;const iw=img.w;
 for(let tries=0;tries<N*6&&a<N;tries++){const x=(hash(tries*1.13)-.5)*S*k,z=(hash(tries*2.71+.3)-.5)*S*k;if(Math.hypot(x,z)>RAD*.95)continue;
  const j=Math.floor((x/(S*k)+.5)*n),i=Math.floor((z/(S*k)+.5)*n);if(i<0||j<0||i>=n||j>=n||sea[i*n+j])continue;
  const u=Math.floor((x/(S*k)+.5)*iw),v=Math.floor((z/(S*k)+.5)*iw),o=(v*iw+u)*4,R=img.d[o]/255,Gg=img.d[o+1]/255,B=img.d[o+2]/255,y=gy(x,z);
  const veg=Gg>R*.95&&Gg>B,sand=R>B+.1&&!veg&&(region=='dxb'||region=='abu'),grey=!veg&&!sand;
  if(y>Math.max(.3,info.maxY*.55)&&b<70&&hash(tries*7.7)<.05){const sz=.03+.05*hash(tries);q.setFromAxisAngle(V(hash(tries)-.5,0,hash(tries*3)-.5).normalize(),.35*hash(tries*5));m4.compose(V(x,y-.004,z),q,V(sz,sz*(1+hash(tries*9)),sz));crys.setMatrixAt(b++,m4);continue}
  const keep=veg?.9:grey?.55:sand?.07:.3;if(hash(tries*3.3+1)>keep)continue;
  const h=(.025+.03*hash(tries*4.1))*(veg?1.2:1),w=h*(.32+.12*hash(tries*5.3));m4.compose(V(x,y,z),q.identity(),V(w,h,w));pines.setMatrixAt(a,m4);trunks.setMatrixAt(a,m4);
  cc.setHSL(sand?.1:.3+.1*hash(tries*6.1),sand?.35:.55,sand?.32:.16+.12*hash(tries*8.3));pines.setColorAt(a,cc);a++}
 pines.count=trunks.count=a;crys.count=b;pines.castShadow=crys.castShadow=true;pines.receiveShadow=true;if(pines.instanceColor)pines.instanceColor.needsUpdate=true;G.add(pines,trunks,crys)}
/* ---------- a live 3D figure of one creature for its journal entry, lit for the hour it is seen ---------- */
let FG=null;
const STUB={n:2,S:1,k:1,ex:1,sea:new Uint8Array(4),maxY:0,marks:[],gy:()=>0};
const LIGHT={dawn:[0xffc6a0,0x9fb8ff,1.1,0x5a4a6a,.55],dusk:[0xff9a5a,0x9a7bff,1.05,0x3a2a4a,.5],night:[0xbcd0ff,0x6a8cff,.7,0x1a2040,.42],day:[0xfff4e0,0x9fd8ff,1.3,0x6a7a8a,.6]};
const GND={moss:[0x2c5a2c,0x6aa84a],rock:[0x4a4038,0x8a7a62],granite:[0x8a5a52,0xd8a090],sand:[0x9a7a48,0xe0c088],marble:[0xd8d4cc,0xffffff]};
F.figure=(nm,cv,opt={})=>{if(FG){cancelAnimationFrame(FG.raf);FG.sc.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)[].concat(o.material).forEach(m=>{if(m.map&&m.map!==GLOWT&&m.map!==STREAKT&&!WT.includes(m.map))m.map.dispose();m.dispose()})});FG.r.renderLists.dispose();FG.off();FG=null}if(!nm||!SPEC[nm]||!cv)return;
 /* one renderer per canvas for the page's lifetime: iOS Safari allows only a few WebGL contexts */
 const r=cv._fr||(cv._fr=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:true,preserveDrawingBuffer:true}));r.setPixelRatio(Math.min(2,devicePixelRatio||1));r.outputEncoding=T.sRGBEncoding;r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=.95;r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;
 const E=J[nm],M=META[nm]||{},LT=LIGHT[E.when]||LIGHT.day,sc=new T.Scene(),box=cv.parentNode;if(box&&box.style){const hs=(box.closest&&box.closest('#card'))||box;for(const x of new Set([box,hs])){x.style.setProperty('--j1',E.a);x.style.setProperty('--j2',E.b)}box.dataset.when=E.when}
 sc.add(new T.HemisphereLight(0xc6ccf0,LT[3],LT[4]));const key=new T.DirectionalLight(LT[0],LT[2]);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.radius=4;sc.add(key,key.target);
 const rim=new T.DirectionalLight(LT[1],1.1);sc.add(rim,rim.target);const acc=new T.PointLight(col(E.a),.6,3,2);sc.add(acc);
 const saved=info;info=STUB;let c;try{c=critter(nm,{x:0,z:0,r:.3,R:.3,fig:1},1)}finally{info=saved}sc.add(c.obj);
 /* particle sizes are tuned for the full-screen map: scale them to this small canvas */
 const PM=[];c.obj.traverse(o=>{const u=o.material&&o.material.uniforms;if(u&&u.uPR)PM.push(u.uPR)});
 const fc=document.createElement('canvas');fc.width=fc.height=128;{const g=fc.getContext('2d'),gr=g.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,'#fff');gr.addColorStop(.45,'#fff');gr.addColorStop(1,'#000');g.fillStyle=gr;g.fillRect(0,0,128,128)}const fade=new T.CanvasTexture(fc);
 let gnd=null,wu=null;const R0=Math.max(.6,(M.zd||.5)*2.2);
 if(E.gnd=='sea'){wu={uT:{value:0},uA:{value:col(E.a)},uR:{value:R0}};gnd=new T.Mesh(new T.CircleGeometry(R0,72).rotateX(-PI/2),new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:wu,
   vertexShader:`varying vec2 vP;void main(){vP=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`uniform float uT,uR;uniform vec3 uA;varying vec2 vP;void main(){vec2 p=vP/uR;float r=length(p);float a=smoothstep(1.,.35,r);float c2=sin(p.x*26.+uT*.9+sin(p.y*17.+uT))*sin(p.y*23.-uT*1.1+sin(p.x*13.));
float ring=sin(r*42.-uT*1.8)*.5+.5;vec3 col=mix(vec3(.01,.07,.13),vec3(.04,.3,.42),smoothstep(.95,0.,r))+uA*.22*smoothstep(.6,0.,r)+vec3(.6,.9,1.)*pow(max(0.,c2),8.)*.35+ring*.02;gl_FragColor=vec4(col,a*(.42+.5*smoothstep(.25,.95,r)));}`}));gnd.renderOrder=-1;gnd.position.y=-.002;sc.add(gnd)}
 else if(GND[E.gnd]){const gc=GND[E.gnd],g=new T.CircleGeometry(R0*.75,64).rotateX(-PI/2);attr(g,null,(x,y,z)=>{const n=noise3(x*14,0,z*14),a=col(gc[0]).lerp(col(gc[1]),n*.6);return[a.r,a.g,a.b]});
  gnd=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.95,transparent:true,alphaMap:fade,depthWrite:false}));gnd.receiveShadow=true;sc.add(gnd)}
 const cam=new T.PerspectiveCamera(30,1,.005,60);let az=opt.az??.85,el=opt.el??(M.fly?.2:M.sea?.46:.3),drag=null,last=performance.now(),t0=opt.hold??(performance.now()/1000),sz=(M.zd||.8)*(opt.zm||1.5),ctr=V();
 /* frame the solid body (not its trails, glows or particles), re-measured twice a second as it moves */
 const bx=new T.Box3(),tb=new T.Box3(),bc=V(),bs=V();let fitAt=-9,szT=sz,fitted=false;
 const fit=t=>{fitAt=t;bx.makeEmpty();c.obj.updateMatrixWorld(true);c.obj.traverse(o=>{if(!o.isMesh||!o.visible)return;const m=o.material;if(!m||m.blending===T.AdditiveBlending||(m.transparent&&m.opacity<.7)||m.isShaderMaterial)return;o.geometry.computeBoundingBox();tb.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);bx.union(tb)});
  if(SPEC[nm].fb)bx.union(tb.setFromCenterAndSize(V(0,SPEC[nm].fb[1]*.5,0).applyMatrix4(c.obj.children[0].matrixWorld),V(1,1,1).multiplyScalar(SPEC[nm].fb[0]*SPEC[nm].u)));if(bx.isEmpty())return false;bx.getCenter(bc);bx.getSize(bs);szT=Math.max(.12,Math.max(bs.length()*.5*3.1,bs.y*4))*(M.sea?1.2:1);return true};
 const down=e=>{drag=[e.clientX,az,e.clientY,el];cv.setPointerCapture&&cv.setPointerCapture(e.pointerId)},move=e=>{if(!drag)return;az=drag[1]-(e.clientX-drag[0])*.01;el=clamp(drag[3]+(e.clientY-drag[2])*.006,-.15,1.2)},up=()=>{drag=null};
 cv.addEventListener('pointerdown',down);cv.addEventListener('pointermove',move);cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
 const kd=e=>{if(e.key=='ArrowLeft'){az+=.3;e.preventDefault()}else if(e.key=='ArrowRight'){az-=.3;e.preventDefault()}};cv.addEventListener('keydown',kd);
 const loop=now=>{FG.raf=requestAnimationFrame(loop);const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;if(cv.width!==Math.round(w*r.getPixelRatio())){r.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}
  if(cam.aspect!==w/h){cam.aspect=w/h;cam.updateProjectionMatrix()}{const ps=Math.min(2,devicePixelRatio||1)*clamp(h/(innerHeight||h)*1.6,.25,1);if(PM.length&&PM[0].value!==ps)PM.forEach(u=>u.value=ps)}
  const dt=Math.min(.05,(now-last)/1000);last=now;const t=opt.hold??(t0+(now/1000-t0));if(!drag&&!opt.still)az+=dt*.12;
  info=STUB;try{c.tick(t,opt.still?1e-4:dt)}finally{info=saved}
  if(!fitted||now/1000-fitAt>.5){if(fit(now/1000)){if(!fitted){ctr.copy(bc);sz=szT}fitted=true}else if(!fitted){const a=anchorOf(c);if(a)ctr.copy(a);sz=(M.zd||.8)*2.6;fitted=true;fitAt=1e9}}
  if(fitAt<1e9){const k=Math.min(1,dt*2.5);ctr.lerp(bc,k);sz+=(szT-sz)*k}
  if(gnd){gnd.position.x=ctr.x;gnd.position.z=ctr.z}if(wu)wu.uT.value=t;
  cam.position.set(ctr.x+Math.sin(az)*Math.cos(el)*sz,ctr.y+Math.sin(el)*sz,ctr.z+Math.cos(az)*Math.cos(el)*sz);cam.lookAt(ctr);
  key.position.copy(ctr).add(V(1.6,2.6,1.4).multiplyScalar(sz*.6));key.target.position.copy(ctr);rim.position.copy(ctr).add(V(-1.8,.8,-1.6));rim.target.position.copy(ctr);acc.position.copy(ctr).add(V(0,-.05,.25).multiplyScalar(sz));
  const sh=key.shadow.camera,e2=sz*.7;if(sh.right!==e2){sh.left=-e2;sh.right=e2;sh.top=e2;sh.bottom=-e2;sh.near=.01;sh.far=sz*6;sh.updateProjectionMatrix()}
  r.render(sc,cam)};
 FG={r,c,cam,sc,raf:requestAnimationFrame(loop),off:()=>{cv.removeEventListener('pointerdown',down);cv.removeEventListener('pointermove',move);cv.removeEventListener('pointerup',up);cv.removeEventListener('pointercancel',up);cv.removeEventListener('keydown',kd)}}};

/* ---------- placing creatures by longitude and latitude (for areas such as Abu Dhabi) ---------- */
const GEO={abu:[54.46,24.46],corniche:[54.345,24.478],saadiyat:[54.412,24.538],yas:[54.603,24.472],mosque:[54.4746,24.4135]};
const AT={sulhafa:[54.4345,24.5545],barq:[54.6032,24.4672],qamariya:[54.4744,24.4128],arous:[54.352,24.486]};
/* local equirectangular metres from the view centre (x east, z south), then to map units */
function geoXZ(lon,lat,c,k){return{x:(lon-c[0])*111320*Math.cos(c[1]*PI/180)*k,z:-(lat-c[1])*110574*k}}
/* ---------- public ---------- */
F.init=o=>{({T,root,scene,U,RAD}=o);V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);C=h=>new T.Color(h);MM=_m();G=new T.Group();root.add(G);FL=new T.PointLight(0xbfe8ff,0,3.5,1.6);root.add(FL);buildEnv();F.show(false)};
F.setView=(grp,id,o)=>{if(U.uFanDesert)U.uFanDesert.value=grp=='dxb'||grp=='abu'?1:0;for(const c of crs)G.remove(c.obj);G.traverse(o2=>{if(o2.geometry)o2.geometry.dispose()});crs=[];FL.intensity=0;G.clear();info=o;region=grp;
 const R=REG[grp]||REG.sey,SU=sky.userData.U;SU.uTop.value.set(R.top);SU.uMid.value.set(R.mid);SU.uHor.value.set(R.hor);SU.uAur.value.set(R.aur);SU.uPl.value.set(R.pl);if(o.roofU)o.roofU.value.set(R.roof);
 falls.material.uniforms.uMask.value=o.mask;falls.material.uniforms.uSK.value=o.S*o.k;
 try{fields()}catch(e){console.warn(e);return}
 const add=(c,nm)=>{if(c){c.name=nm;crs.push(c);G.add(c.obj)}},seaS=spots(D.sea,4,.7,.12),landS=spots(D.land,6,.35,.05);const t0=performance.now();
 try{
 const L=landS.filter(s=>s.r>.03),Sx=seaS,S=(nm,sp)=>{if(sp)add(critter(nm,sp,1),nm)},fc=(c,R)=>{const d=Math.hypot(c.x,c.z),m=Math.max(.01,RAD*.88-R),q=d>m?m/d:1;return{x:c.x*q,z:c.z*q,R}},mp=m=>m?{x:m.p[0],z:m.p[2]}:null;
 const near=(names,fb,d=D.land,r=.03)=>{const m=mp(mark(...names));return m?nearest(d,m.x,m.z,r)||fb:fb};
 if(grp=='sey'){S('lalinn',Sx[0]);S('lodoice',near(['Vallée de Mai','Fond Ferdinand','Anse Lazio'],L[0]));S('granmoun',L[1]||L[0]);S('rosgranit',near(['Anse Source d’Argent','Anse Source d\'Argent','La Digue','Grand Anse'],L[2]||L[0]));
  S('katonwar',fc(mp(mark('Vallée de Mai','Morne Seychellois','Anse Lazio','La Digue'))||L[0]||{x:0,z:0},Math.min(.45,RAD*.25)));S('sousouri',fc({x:0,z:0},Math.min(RAD*.55,1.3)))}
 if(grp=='cape'){S('kaapdokter',fc(mp(mark('Table Mountain','Devil\'s Peak','Upper Cable Station','Simonsberg','Cape Point','Groot Constantia','Huguenot Monument'))||{x:0,z:0},.32));
  const bb=mp(mark('Boulders Beach','Penguin colony','Cape Point','Cape of Good Hope','Green Point Lighthouse'));S('spheni',bb?nearest(D.land,bb.x,bb.z,.02):L[3]||L[0]);
  S('callosa',Sx[0]);S('suikerbos',L[0]);S('rooikat',L[1]||L[0]);const vw=mp(mark('Stellenbosch','Franschhoek','Boschendal','Groot Constantia','Constantia'));S('wingerdraak',fc(vw||{x:0,z:0},Math.min(RAD*.45,vw?.6:1.1)))}
 if(grp=='dxb'){S('shaheen',fc({x:0,z:0},Math.min(RAD*.55,1.4)));S('lulu',Sx[0]);S('zawbaa',L[0]);S('maha',L[1]||L[0])}
 /* Abu Dhabi and any later area: creatures placed by their real longitude and latitude */
 const ctr=(o.lon!=null&&o.lat!=null)?[o.lon,o.lat]:GEO[id];
 if(ctr)for(const nm of HUNT[grp]||[]){const ll=AT[nm];if(!ll)continue;const p=geoXZ(ll[0],ll[1],ctr,o.k),d=Math.hypot(p.x,p.z);if(d>RAD*1.25)continue;const md=SPEC[nm].mode;
  if(md=='fly')S(nm,fc(p,Math.min(RAD*.22,.55)));else if(md=='sea')S(nm,d<RAD*.95?nearest(D.sea,p.x,p.z,.05):null);else S(nm,d<RAD*.95?nearest(D.land,p.x,p.z,.03):null)}
 try{flora()}catch(e){console.warn('flora',e)}
 }catch(e){console.warn('fantasy',e)}
 F.built=crs.length;F.ms=performance.now()-t0};
F.debug=()=>crs.map(c=>{c.obj.traverse(o=>{if(o.geometry)o.geometry.computeBoundingBox()});const b=new T.Box3().setFromObject(c.obj);return{n:c.name,c:b.getCenter(V()).toArray().map(v=>+v.toFixed(3)),s:b.getSize(V()).toArray().map(v=>+v.toFixed(3))}});
F.show=v=>{on=v;G.visible=ENV.visible=sky.visible=v;if(!v)FL.intensity=0};
F.tick=(t,dt,live,cam)=>{if(!on)return;if(F.hold!=null){t=F.hold;dt=1e-4}sky.position.copy(cam.position);G.visible=live;if(info)envTick(t);if(!live)return;for(let i=0;i<crs.length;i++){const c=crs[i];try{c.tick(t,dt)}catch(e){console.warn(e)}const m=FM[i];if(m&&m.cre==c.name){const a=c.obj.visible!==false?anchorOf(c):null;if(a){m.p[0]=a.x;m.p[1]=a.y+.05;m.p[2]=a.z}else{m.p[0]=m.p[1]=m.p[2]=1e4}}}};
})();
