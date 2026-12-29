/* Fantasy world: an imagined, enchanted version of each real map.
   A hundred original creatures live here, each found in one place only and each drawn from a real animal, plant or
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
  d:'Sulhafa is Arabic for turtle. Critically Endangered hawksbill turtles nest on Saadiyat’s beaches each year, roughly from April to July, and the nesting beach is protected for them.'},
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
/* ---------- eighty more creatures, built from body plans ---------- */
/* ---------- the wider bestiary: eighty more creatures, each built from a body plan and its own traits ---------- */
const PAT={none:()=>0,
 spots:(x,y,z)=>sm(.6,.7,noise3(x*7+1.3,y*7+.7,z*7)),
 stripes:(x,y,z)=>Math.pow(Math.max(0,Math.sin(z*16)),6)*sm(-.05,.12,y),
 line:(x,y,z)=>sm(.05,0,Math.abs(y))*sm(.08,.16,Math.abs(x)),
 veins:(x,y,z)=>Math.pow(Math.max(0,1-Math.abs(noise3(x*5,y*5,z*5)-.5)*9),3),
 rings:(x,y,z)=>Math.pow(Math.max(0,Math.sin(z*22)),10),
 dots:(x,y,z)=>sm(.07,0,Math.abs(x))*Math.pow(Math.max(0,Math.sin(z*18)),4)*sm(0,.08,y),
 belly:(x,y,z)=>sm(0,-.12,y)};
const patOn=(o,f)=>{if(f&&f!==PAT.none)attr(o.geometry,(x,y,z)=>f(x*o.scale.x,y*o.scale.y,z*o.scale.z));return o};
function mats(P){const g=P.g;return{m:sk(P.c,{r:P.r??.6,m:P.mt??0,rim:P.rim??g,ri:P.ri??.45,g:1,glow:g,gi:1.1}),m2:sk(P.k??P.c,{r:.72,m:P.mt??0,rim:g,ri:.3}),
 w:sk(P.w??P.c,{ds:1,r:.6,rim:g,ri:.9,rp:1.6,op:P.wo}),gm:gw(g),ga:ga(g,.5),dk:sk(0x14110e,{r:.5})}}
const eyes2=(p,x,y,z,r,iris,o)=>[eye(p,-x,y,z,r,iris,V(0,y,0),o),eye(p,x,y,z,r,iris,V(0,y,0),o)];
/* a horn, antler or crystal on one side (s = -1 or 1) */
function horn(p,M,k,l,x,y,z,s){
 if(k=='straight'||k=='uni'){const o=cone(p,k=='uni'?M.gm:M.m2,l*.11,l,x,y,z,-.45,0,-s*.28,8);if(k=='uni')halo(p,M.gm.color,l*1.2,.4,x,y+l*.8,z-l*.3);return}
 if(k=='crystal'){cone(p,M.gm,l*.16,l,x,y,z,-.35,0,-s*.35,5);cone(p,M.gm,l*.1,l*.55,x+s*l*.12,y,z-l*.1,-.6,0,-s*.8,5);return}
 const pts=[];
 if(k=='curve')for(let i=0;i<=5;i++){const a=i/5;pts.push(V(x+s*a*l*.35,y+a*l*.75-a*a*l*.25,z-a*l*.55-a*a*l*.3))}
 else if(k=='lyre')for(let i=0;i<=5;i++){const a=i/5;pts.push(V(x+s*l*.28*Math.sin(a*PI*.9),y+a*l,z-a*l*.25+Math.sin(a*PI)*l*.1))}
 else if(k=='spiral')for(let i=0;i<=8;i++){const a=i/8,an=a*PI*1.6;pts.push(V(x+s*(a*l*.35+Math.sin(an)*l*.15*a),y+Math.cos(an)*l*.22*a+a*l*.3,z-Math.sin(an)*l*.3*a))}
 else{/* antler */for(let i=0;i<=4;i++){const a=i/4;pts.push(V(x+s*a*l*.4,y+a*l,z-a*l*.3))}
  for(const [j,dx,dy,dz] of [[1,.25,.35,.15],[2,.3,.3,-.1],[3,-.1,.35,.15]]){const a=pts[j];stick(p,M.m2,l*.04,l*.02,a,V(a.x+s*dx*l,a.y+dy*l,a.z+dz*l),5);if(M.tip)ell(p,M.gm,l*.05,l*.05,l*.05,a.x+s*dx*l,a.y+dy*l,a.z+dz*l,8)}}
 for(let i=0;i<pts.length-1;i++){const k0=1-i/pts.length,k1=1-(i+1)/pts.length;stick(p,M.m2,l*.09*k0+.006,l*.09*k1+.004,pts[i],pts[i+1],7)}
 if(M.tip)ell(p,M.gm,l*.06,l*.06,l*.06,pts[pts.length-1].x,pts[pts.length-1].y,pts[pts.length-1].z,8)}
/* features along a back: f = kind, n = count, top(z) = the height of the back at z */
function backF(p,M,P,f,n,z0,z1,top,X){
 for(let i=0;i<n;i++){const a=n>1?i/(n-1):.5,z=z0+(z1-z0)*a,y=top(z),s=P.bs??1,k=.7+.3*Math.sin(a*PI);
  if(f=='spines')cone(p,M.m2,.06*s*k,.28*s*k,0,y-.03,z,-.35,0,0,6);
  else if(f=='crystals'){const o=cone(p,M.gm,.07*s*k,.3*s*k*(1+.4*hash(i+P.c%97)),(hash(i*3+1)-.5)*.12,y-.04,z,-.25+hash(i)*.3,0,(hash(i*5)-.5)*.6,5);X.push(t=>o.material.color.setScalar(1).multiplyScalar(1));}
  else if(f=='leaves')leaf(p,M.m2,.38*s*k,.1*s,0,y-.02,z,V((hash(i)-.5)*.8,1,-.4));
  else if(f=='moss')ell(p,M.m2,.16*s*k,.08*s,.14*s,(hash(i)-.5)*.2,y,z,10);
  else if(f=='flowers'){ell(p,M.m2,.05*s,.04*s,.05*s,(hash(i)-.5)*.25,y+.02,z,8);const o=ell(p,M.gm,.035*s,.035*s,.035*s,(hash(i)-.5)*.25,y+.06,z,8);X.push(t=>pulse(o,1+.3*Math.sin(t*3+i)))}
  else if(f=='pitchers'){const x=(i%2?1:-1)*.14,pp=piv(p,x,y-.04,z);pp.rotation.z=-x*1.5;cyl(pp,M.m2,.045*s,.08*s,.3*s,0,0,0,0,0,0,10);const lid=ell(pp,M.gm,.07*s,.02,.07*s,0,.3*s,0,10);X.push(t=>lid.position.y=.3*s+.02*Math.sin(t*2+i))}
  else if(f=='sail'){const o=mk(fanGeo(.32*s*k,1.1,.04).rotateY(PI/2),M.w);o.position.set(0,y-.05,z);p.add(o)}}}
/* a tail: chain of pivots so it can sway; returns the pivots */
function tailOf(b,M,P,y,z){const k=P.tail||'thin',n=k=='curl'?7:3,sl=(P.tl||.7)/n,R0=(P.tr||.09),Q=[];let pr=piv(b,0,y,z);pr.rotation.x=P.tu??.25;Q.push(pr);
 for(let i=0;i<n;i++){const r0=R0*(1-i/n*.75),r1=R0*(1-(i+1)/n*.75);cyl(pr,k=='bushy'?M.m2:M.m,r0,r1,sl,0,0,0,-PI/2,0,0,8);const nx=piv(pr,0,0,-sl);if(k=='curl')nx.rotation.x=-.42;Q.push(nx);pr=nx}
 if(k=='orb'){const o=ell(pr,M.gm,R0*1.6,R0*1.6,R0*1.6,0,0,0,10);halo(pr,M.gm.color,R0*9,.5)}
 else if(k=='fan'){const o=mk(fanGeo(.35,1.2,.05).rotateX(-PI/2),M.w);o.rotation.z=PI/2;pr.add(o)}
 else if(k=='flame')for(let i=0;i<3;i++)cone(pr,M.ga,R0*1.4,R0*7*(1-i*.25),0,0,0,-PI/2-.3+i*.3,0,0,6);
 else if(k=='bushy')ell(pr,M.m2,R0*2,R0*2,R0*4,0,0,R0*1.5,12);
 else if(k=='club')ell(pr,M.m2,R0*2.2,R0*1.8,R0*2.4,0,0,0,10);
 else if(k=='leaf')leaf(pr,M.m2,.4,.14,0,0,0,V(0,.3,-1));
 return Q}
const BP={};
/* four (or six) legs: antelope, cat, lizard, frog, elephant... */
BP.quad=(b,P,X)=>{const M=mats(P),L=P.L||1.3,H=P.H??.55,R=P.R||.34,hs=P.hs||.28,by=H+R*.55,pf=PAT[P.pat||'spots'];if(P.tip)M.tip=1;
 bod(b,M.m,L,t=>R*Math.pow(Math.sin(PI*(.05+.9*t)),.55),0,by,0,P.bw||1,.92,18,14,pf);
 const lp=P.legs==6?[[-1,-1],[1,-1],[-1,0],[1,0],[-1,1],[1,1]]:[[-1,-1],[1,-1],[-1,1],[1,1]];
 const LG=H>.05?lp.map(([x,z])=>leg(b,M.m2,x*R*(P.lx||.62),H,z*L*(P.lz||.3),H*.52,H*.5,R*.2*(P.lw||1))):[];
 if(P.frog)for(const s of[-1,1]){const t=piv(b,s*R*.8,by-R*.3,-L*.3);ell(t,M.m2,R*.35,R*.5,R*.7,0,0,0,10);ell(t,M.m2,R*.2,R*.12,R*.5,s*R*.1,-R*.55,R*.2,8)}
 const nr=P.nr??.6,nl=P.nl??.42,nk=piv(b,0,by+R*.25,L*.4);nk.rotation.x=nr;if(nl>.05)cyl(nk,M.m,R*.5,R*.36,nl,0,0,0,0,0,0,12);
 const hd=piv(nk,0,nl,0);hd.rotation.x=-nr;const hp=patOn(ell(hd,M.m,hs,hs*.88,hs*1.05,0,0,0,18),pf);
 const sn=P.sn??.55;if(sn>0){ell(hd,M.m,hs*.55,hs*.48,hs*sn,0,-hs*.18,hs*.7,14);ell(hd,M.dk,hs*.16,hs*.1,hs*.08,0,-hs*.08,hs*(.7+sn*.95),8)}
 const E=eyes2(hd,hs*.55,hs*.28,hs*.6,hs*(P.er||.2),P.e||0xffd060,{slit:P.slit});
 if(P.ears=='long')for(const s of[-1,1]){const p=piv(hd,s*hs*.5,hs*.65,-hs*.2);p.rotation.set(-.4,0,-s*.45);ell(p,M.m2,hs*.16,hs*.75,hs*.08,0,hs*.6,0,10)}
 if(P.ears=='round')for(const s of[-1,1])ell(hd,M.m2,hs*.3,hs*.3,hs*.08,s*hs*.62,hs*.7,-hs*.1,12);
 if(P.ears=='big')for(const s of[-1,1]){const o=ell(hd,M.m2,hs*.9,hs*1.1,hs*.06,s*hs*.95,hs*.05,-hs*.25,14);o.rotation.y=-s*.5;X.push(t=>o.rotation.y=-s*(.5+.15*Math.sin(t*1.3)))}
 if(P.horn)for(const s of P.horn=='uni'?[0]:[-1,1])horn(hd,M,P.horn,P.hl||hs*2,s*hs*.42,hs*.6,hs*.2,s||1);
 if(P.trunk){const T0=[];let pr=piv(hd,0,-hs*.25,hs*.85);for(let i=0;i<5;i++){cyl(pr,M.m,hs*.28*(1-i*.13),hs*.28*(1-(i+1)*.13),hs*.4,0,0,0,PI/2+.35,0,0,10);const nx=piv(pr,0,-hs*.4*Math.sin(.35),hs*.4*Math.cos(.35));T0.push(pr);pr=nx}
  X.push(t=>T0.forEach((p,i)=>p.rotation.x=.25+Math.sin(t*1.4-i*.6)*.12*i));for(const s of[-1,1])cone(hd,M.gm,hs*.07,hs*.9,s*hs*.35,-hs*.45,hs*.75,PI/2-.2,0,0,8)}
 if(P.mane)feathers(nk,M.m2,Array.from({length:14},(_,i)=>{const a=i/14*TAU;return[Math.cos(a)*R*.42,nl*.75+(hash(i)-.5)*.1,Math.sin(a)*R*.42,V(Math.cos(a),.3,Math.sin(a)-.6),R*1.2,R*.28,.15]}),8);
 if(P.whisk)for(const s of[-1,1])for(let i=0;i<3;i++)stick(hd,M.gm,.008,.004,V(s*hs*.3,-hs*.15,hs*1.05),V(s*hs*1.1,-hs*.2+i*hs*.12,hs*.9),4);
 if(P.casque)cone(hd,M.m2,hs*.45,hs*.9,0,hs*.4,-hs*.3,-1.1,0,0,4);
 if(P.hump)patOn(ell(b,M.m,R*.55,R*.6,L*.18,0,by+R*.85,0,14),pf);
 if(P.shell){const o=mk(new T.SphereGeometry(1,22,10,0,TAU,0,PI/2),M.m2);o.scale.set(R*1.25,R*1.1,L*.55);o.position.y=by+R*.05;b.add(o);patOn(o,PAT.veins)}
 if(P.tree){cyl(b,M.dk,.05,.035,.5,0,by+R*.6,0);for(const [x,y,z,r] of [[0,.62,0,.3],[.18,.5,.1,.2],[-.16,.52,-.08,.22],[.05,.78,-.05,.2]])ell(b,M.m2,r,r*.8,r,x,by+R*.6+y,z,12);for(let i=0;i<5;i++){const o=ell(b,M.gm,.03,.03,.03,(hash(i)-.5)*.5,by+R*.6+.45+hash(i*3)*.4,(hash(i*7)-.5)*.5,6);X.push(t=>pulse(o,.7+.5*Math.sin(t*2+i*1.7)))}}
 if(P.back)backF(b,M,P,P.back,P.bn||6,L*.32,-L*.36,z=>by+R*.88*Math.pow(Math.max(0,Math.sin(PI*(.05+.9*(z/L+.5)))),.55),X);
 if(P.wings){const W=[1,-1].map(s=>{const sh=piv(b,s*R*.6,by+R*.6,L*.15),ip=[[0,.2],[.7,.35],[1.25,.05],[1.1,-.3],[.6,-.25],[.35,-.5],[0,-.35]];flat(sh,M.w,s>0?ip:mirror(ip));return{sh,s}});
  X.push(t=>W.forEach(w=>w.sh.rotation.z=w.s*(.35+Math.sin(t*2.2)*.3)))}
 let Q=[];if(P.tail!=='none')Q=tailOf(b,M,P,by+R*.1,-L*.46);
 const f=P.gf||4.5;return(t,dt,c)=>{if(LG.length)gait(LG,t,f,P.ga??.38,.5);c.b.position.y+=Math.abs(Math.sin(t*f))*.02*c.u*(P.hop||1);
  hd.rotation.y=Math.sin(t*.55)*.35;nk.rotation.x=nr+Math.sin(t*1.1)*.06;Q.forEach((p,i)=>{if(i)p.rotation.y=Math.sin(t*2-i*.7)*.25})
  M.m.userData.u.uGlI.value=1+.5*Math.sin(t*1.5);blink(E,t,P.bk||.3);X.forEach(fn=>fn(t,dt,c))}};
/* two legs: guardians, tree-walkers, lamp-bearers */
BP.bip=(b,P,X)=>{const M=mats(P),H=P.H||.6,R=P.R||.3,tall=P.tall||1.3,hs=P.hs||.24,pf=PAT[P.pat||'veins'];if(P.tip)M.tip=1;
 if(P.rock){M.m.flatShading=true;M.m2.flatShading=true}const sg=P.rock?6:16;
 const LG=[-1,1].map(s=>leg(b,M.m2,s*R*.5,H,0,H*.52,H*.5,R*.25));
 const ty=H+R*tall*.85,to=patOn(ell(b,M.m,R,R*tall,R*.75,0,ty,0,sg),pf);
 const hd=piv(b,0,ty+R*tall*.95+hs*.6,R*.08);
 if(P.head=='clock'){const d=mk(new T.CylinderGeometry(hs*1.1,hs*1.1,hs*.35,28).rotateX(PI/2),M.m2);hd.add(d);const face=ell(hd,M.gm,hs*.95,hs*.95,.01,0,0,hs*.18,24);face.material=gw(0xfff6dc);
  const hand=[.75,.5].map((l,i)=>{const p=piv(hd,0,0,hs*.2);const o=mk(new T.BoxGeometry(hs*.07,hs*l,hs*.03).translate(0,hs*l/2,0),M.dk);p.add(o);return p});X.push(t=>{hand[0].rotation.z=-t*1.2;hand[1].rotation.z=-t*.1});
  for(let i=0;i<12;i++){const a=i/12*TAU;ell(hd,M.dk,hs*.04,hs*.04,.01,Math.cos(a)*hs*.8,Math.sin(a)*hs*.8,hs*.2,6)}}
 else if(P.head=='tower'){mk;cyl(hd,M.m,hs*.7,hs*.6,hs*1.6,0,-hs*.5,0,0,0,0,4);for(const s of[-1,1])ell(hd,M.dk,hs*.3,hs*.4,.02,s*hs*.55*0,hs*.6,s*hs*.55,8);
  const E2=eyes2(hd,hs*.25,hs*.3,hs*.55,hs*.14,P.e);X.push(t=>blink(E2,t,.6));ell(hd,M.gm,hs*.5,hs*.05,hs*.5,0,hs*1.15,0,4)}
 else{patOn(ell(hd,M.m,hs,hs*1.05,hs*.95,0,0,0,sg),pf);const E=eyes2(hd,hs*.42,hs*.15,hs*.75,hs*.2,P.e||0xffd060);X.push(t=>blink(E,t,P.bk||.45));if(P.sn)ell(hd,M.m2,hs*.5,hs*.4,hs*.5,0,-hs*.35,hs*.6,12)}
 if(P.horn)for(const s of[-1,1])horn(hd,M,P.horn,P.hl||hs*1.8,s*hs*.5,hs*.6,0,s);
 if(P.crown=='leaves')feathers(hd,M.m2,Array.from({length:9},(_,i)=>{const a=i/9*TAU;return[Math.cos(a)*hs*.6,hs*.7,Math.sin(a)*hs*.6,V(Math.cos(a),1.4,Math.sin(a)),hs*1.5,hs*.4,.12]}),8);
 if(P.crown=='tree'){for(const [x,y,z,r] of [[0,1.4,0,1.2],[.7,1.1,.2,.8],[-.7,1.15,-.1,.85],[.1,1.9,-.2,.8]])patOn(ell(hd,M.m2,hs*r,hs*r*.8,hs*r,hs*x,hs*y,hs*z,12),PAT.spots)}
 if(P.crown=='crystal')for(let i=0;i<5;i++)cone(hd,M.gm,hs*.14,hs*(.7+hash(i)*.6),(i-2)*hs*.25,hs*.6,-hs*.1,-.2,0,-(i-2)*.25,5);
 if(P.hood){const o=mk(new T.SphereGeometry(1,18,10,0,TAU,0,PI*.62),M.m2);o.scale.set(hs*1.25,hs*1.3,hs*1.25);o.rotation.x=-.25;hd.add(o)}
 const AR=[-1,1].map(s=>{const sh=piv(b,s*R*1.02,ty+R*tall*.55,0);cyl(sh,M.m2,R*.2,R*.15,R*tall*1.1,0,-R*tall*1.1,0,0,0,0,10);const hn=ell(sh,M.m2,R*.2,R*.22,R*.2,0,-R*tall*1.15,0,10);return{sh,s}});
 if(P.held){const hp=piv(AR[1].sh,0,-R*tall*1.2,R*.15);
  if(P.held=='lantern'||P.held=='staff'){if(P.held=='staff')cyl(hp,M.dk,.025,.025,1,0,-.4,0);const lp=piv(hp,0,P.held=='staff'?.65:-.25,0);if(P.held=='lantern')stick(hp,M.dk,.01,.01,V(0,0,0),V(0,-.15,0),4);
   cyl(lp,M.dk,.09,.09,.04,0,.13,0,0,0,0,6);const g=ell(lp,M.gm,.08,.11,.08,0,.06,0,10);halo(lp,M.gm.color,1.1,.55,0,.06,0);X.push(t=>{pulse(g,1+.1*Math.sin(t*6));lp.rotation.z=Math.sin(t*2)*.15})}
  else if(P.held=='orb'){const g=ell(hp,M.gm,.12,.12,.12,0,0,.1,12);halo(hp,M.gm.color,1.3,.55,0,0,.1)}}
 if(P.cape){const o=streamer(b,M.w,R*1.6,R*tall*2.2,10,0,ty+R*tall*.85,-R*.75);o.rotation.x=PI/2-.15;X.push(t=>o.wave(t,R*.25,2.5,0,.6))}
 const f=P.gf||3.2;return(t,dt,c)=>{gait(LG,t,f,.42,.62);c.b.position.y+=Math.abs(Math.sin(t*f))*.03*c.u;to.rotation.z=Math.sin(t*f)*.04;
  AR.forEach((a,i)=>a.sh.rotation.x=Math.sin(t*f+(i?0:PI))*(P.held&&i?.12:.4));hd.rotation.y=Math.sin(t*.5)*.4;M.m.userData.u.uGlI.value=1+.5*Math.sin(t*1.3);X.forEach(fn=>fn(t,dt,c))}};
/* fliers with feathered wings */
BP.bird=(b,P,X)=>{const M=mats(P),R=P.R||.22,L=P.L||.85,sp=P.span||1.3,pf=PAT[P.pat||'none'];
 bod(b,M.m,L,t=>R*Math.pow(Math.sin(PI*Math.min(1,.06+t*.98)),.6),0,0,0,1,.92,16,12,pf);
 const hd=piv(b,0,R*.45,L*.48);patOn(ell(hd,M.m,R*.72,R*.7,R*.78,0,0,0,16),pf);
 cone(hd,M.m2,R*.2,R*(P.bl||1),0,-R*.08,R*.55,PI/2+(P.bc||0),0,0,8);const E=eyes2(hd,R*.42,R*.18,R*.45,R*(P.er||.17),P.e||0x2a1a10);
 if(P.crest)feathers(hd,M.m2,Array.from({length:5},(_,i)=>[0,R*.5,-R*.1-i*R*.08,V((i-2)*.15,1,-1.2),R*1.4,R*.18,.1]),8);
 if(P.face)ell(hd,M.m2,R*.68,R*.62,R*.15,0,0,R*.62,16);
 const W=[1,-1].map(s=>{const sh=piv(b,s*R*.65,R*.25,L*.08),ip=[[0,.16],[sp*.55,.12],[sp*.5,-.3],[0,-.32]].map(([x,z])=>[x,z*(P.wd||1)]);flat(sh,M.w,s>0?ip:mirror(ip));
  const wr=piv(sh,s*sp*.52,0,0),op=[[0,.1],[sp*.38,-.02],[sp*.62,-.2],[sp*.4,-.34],[0,-.28]].map(([x,z])=>[x,z*(P.wd||1)]);flat(wr,M.w,s>0?op:mirror(op));
  ell(wr,M.gm,sp*.012,sp*.012,sp*.012,s*sp*.62,0,-.2*(P.wd||1),6);return{sh,wr,s}});
 const tp=piv(b,0,0,-L*.45);if(P.tail=='streamer'){const S=[-1,1].map(s=>streamer(tp,P.sw?M.ga:M.w,R*.22,P.tl||1.4,10,s*R*.12,0,0));X.push(t=>S.forEach((o,i)=>o.wave(t,R*.4,4,i*.8)))}
 else{const o=mk(fanGeo(P.tl||.42,1,.04).rotateX(-PI/2),M.w);tp.add(o);X.push(t=>tp.rotation.x=Math.sin(t*1.3)*.12)}
 if(P.legs){const LL=[-1,1].map(s=>{const p=piv(b,s*R*.3,-R*.4,-L*.1);stick(p,M.m2,.02,.018,V(0,0,0),V(0,-P.legs*.5,-P.legs*.6),5);stick(p,M.m2,.018,.015,V(0,-P.legs*.5,-P.legs*.6),V(0,-P.legs*.4,-P.legs*1.2),5);return p});X.push(t=>LL.forEach((p,i)=>p.rotation.x=Math.sin(t*1.5+i)*.1))}
 if(P.neck){hd.position.set(0,R*.4+P.neck*.3,L*.48+P.neck*.7);stick(b,M.m,R*.3,R*.22,V(0,R*.2,L*.4),V(0,R*.4+P.neck*.3,L*.48+P.neck*.7),8)}
 const ff=P.ff||5.5;return(t,dt,c)=>{const g=.55+.45*Math.max(0,Math.sin(t*.35)),f=t*ff;W.forEach(w=>{w.sh.rotation.z=w.s*(Math.sin(f)*.6*g+.1);w.wr.rotation.z=w.s*Math.sin(f-.8)*.5*g});
  c.b.position.y+=Math.sin(f+1.4)*c.u*.12*g;hd.rotation.y=Math.sin(t*.7)*.3;M.m.userData.u.uGlI.value=1+.6*Math.sin(t*2);blink(E,t,P.bk||.25);X.forEach(fn=>fn(t,dt,c))}};
/* a long body that waves: snakes, sea dragons, sky serpents */
BP.serp=(b,P,X,mode)=>{const M=mats(P),N=P.n||15,R=P.R||.2,sp=R*.8,pf=PAT[P.pat||'rings'],fly=mode=='fly',sea=mode=='sea',S=[];
 for(let i=0;i<N;i++){const k=i/(N-1),r=R*(i==0?1.05:1-Math.pow(k,1.4)*.82),p=piv(b,0,0,(N*.4-i)*sp);patOn(ell(p,M.m,r,r*.92,r*1.25,0,0,0,14),pf);
  if(P.fins&&i%3==1&&i<N-2){const o=mk(fanGeo(r*1.6,1.2,.03).rotateY(PI/2),M.w);o.position.y=r*.7;p.add(o)}
  if(P.frond&&i%2==0&&i>0)for(const s of[-1,1])leaf(p,M.m2,r*3,r*.6,s*r*.8,0,0,V(s,.2,-.5),.08);
  if(P.cones&&i%2==0)cone(p,M.gm,r*.4,r*1.4,0,r*.6,0,-.3,0,0,6);
  if(P.lights&&i%2==1)for(const s of[-1,1])ell(p,M.gm,r*.16,r*.16,r*.16,s*r*.85,r*.1,0,6);
  S.push({p,r,z:(N*.4-i)*sp})}
 const hd=S[0].p,hs=R*1.05;ell(hd,M.m,hs*.7,hs*.55,hs*.8,0,-hs*.15,hs*.75,12);const E=eyes2(hd,hs*.55,hs*.3,hs*.55,hs*.22,P.e||0xffe060,{slit:1});
 if(P.horn)for(const s of[-1,1])horn(hd,M,P.horn,P.hl||hs*2.4,s*hs*.45,hs*.6,-hs*.1,s);
 if(P.whisk)for(const s of[-1,1]){const o=streamer(hd,M.ga,hs*.12,hs*4,8,s*hs*.4,-hs*.25,hs*1.1);o.rotation.y=PI;X.push(t=>o.wave(t,hs*.6,3,s))}
 if(P.frill){const o=mk(fanGeo(hs*1.7,2.6,.05),M.w);o.position.set(0,0,-hs*.4);hd.add(o)}
 const tl=S[N-1].p;if(P.tipOrb){ell(tl,M.gm,R*.3,R*.3,R*.3,0,0,-R*.2,8);halo(tl,M.gm.color,R*3,.5)}
 const by=sea?R*.15:fly?0:R*.95,f=P.gf||2.2,A=P.amp||R*1.3;
 return(t,dt,c)=>{for(let i=0;i<N;i++){const s=S[i],k=Math.min(1,i/3+.35),x=Math.sin(t*f-i*.55)*A*k,dx=Math.cos(t*f-i*.55)*A*k*.55/sp;
   s.p.position.x=x;s.p.position.y=by+(fly?Math.sin(t*f*.7-i*.45)*R*1.4:sea?Math.sin(t*f*.8-i*.6)*R*.35:0);s.p.rotation.y=-Math.atan(dx)*.7}
  M.m.userData.u.uGlI.value=1+.6*Math.sin(t*1.7);blink(E,t,P.bk||.33);X.forEach(fn=>fn(t,dt,c))}};
/* swimmers: fish, whale, seal, turtle, ray (a ray can also fly) */
BP.fish=(b,P,X,mode)=>{const M=mats(P),L=P.L||1.4,R=P.R||.28,pf=PAT[P.pat||'line'],kind=P.kind||'fish',fly=mode=='fly';
 let body,TF=null,WG=[];
 if(kind=='ray'){body=patOn(ell(b,M.m,R*1.3,R*.35,L*.45,0,0,0,18),pf);
  WG=[1,-1].map(s=>{const p=piv(b,s*R*1.1,0,0),pts=[[0,.45],[R*3.2,-.05],[R*2.2,-.3],[0,-.45]].map(([x,z])=>[x,z*L]);const o=flat(p,M.w,s>0?pts:mirror(pts));patOn(o,PAT.none);return{p,s}});
  if(P.fringe)for(const s of[-1,1])for(let i=0;i<6;i++)stick(b,M.gm,.01,.005,V(s*R*(.6+i*.4),0,-L*.2+i*.02),V(s*R*(.6+i*.4),-.02,-L*.5),3);
  const tl=streamer(b,M.m2,R*.12,L*1.1,10,0,0,-L*.4);X.push(t=>tl.wave(t,R*.4,3));
  for(const s of[-1,1])cone(b,M.m2,R*.12,R*.5,s*R*.4,0,L*.42,PI/2-.2,0,s*.3,6)}
 else{body=bod(b,M.m,L,t=>R*Math.pow(Math.sin(PI*Math.min(1,.03+t*.97)),.7)*(t<.35?.35+.65*t/.35:1),0,0,0,P.bw||1,P.fy||1,20,16,pf);
  TF=piv(b,0,0,-L*.47);const flukes=kind=='whale'||kind=='seal'||kind=='dolphin';const tg=fanGeo(R*(P.tf||1.7),1.4,.04).rotateX(-PI/2);if(!flukes)tg.rotateZ(PI/2);TF.add(mk(tg,M.w));
  if(kind=='fish'||kind=='dolphin'||kind=='shark'){const d=mk(fanGeo(R*(P.df||1.1),1.1,.03).rotateY(PI/2),M.w);d.position.set(0,R*(P.fy||1)*.85,-L*.05);d.rotation.x=-.35;b.add(d)}
  const pc=[1,-1].map(s=>{const p=piv(b,s*R*.85*(P.bw||1),-R*.35,L*.18);leaf(p,M.w,R*(kind=='seal'||kind=='turtle'?2.2:1.3),R*.45,0,0,0,V(s,-.3,-.6),.1);return p});WG=pc.map((p,i)=>({p,s:i?-1:1}));
  const hz=L*.5;if(kind!='fish'&&kind!='shark')ell(b,M.m,R*.62,R*.58*(P.fy||1),R*.7,0,R*.05,hz-R*.2,14);
  if(kind=='dolphin')ell(b,M.m,R*.18,R*.15,R*.5,0,-R*.1,hz+R*.3,10);
  if(P.whisk)for(const s of[-1,1])for(let i=0;i<3;i++)stick(b,M.gm,.006,.003,V(s*R*.25,-R*.05,hz+R*.25),V(s*R*.9,-R*.1+i*R*.08,hz+R*.15),3)}
 if(P.shell){const o=mk(new T.SphereGeometry(1,22,10,0,TAU,0,PI/2),M.m2);o.scale.set(R*1.25,R*.7,L*.42);o.position.y=R*.25;b.add(o);patOn(o,PAT.veins)}
 const E=eyes2(b,R*(kind=='ray'?.5:.42),R*.25,L*.45,R*(P.er||.13),P.e||0xbff4ff);
 if(P.spots2)for(let i=0;i<14;i++){const a=hash(i*3.1)*PI*.9-PI*.45,z=(hash(i*7.7)-.5)*L*.7;ell(b,M.gm,R*.06,R*.06,R*.06,Math.sin(a)*R*.95,Math.cos(a)*R*.95*(P.fy||1),z,6)}
 if(P.lure){const p=piv(b,0,R*.8,L*.4);stick(p,M.m2,.012,.008,V(0,0,0),V(0,R*.6,R*.6),4);const o=ell(p,M.gm,R*.12,R*.12,R*.12,0,R*.6,R*.6,8);halo(p,M.gm.color,R*1.5,.6,0,R*.6,R*.6);X.push(t=>pulse(o,1+.3*Math.sin(t*4)))}
 const f=P.gf||2.6,sub=fly?0:(P.sub??.25);return(t,dt,c)=>{if(TF)TF.rotation[kind=='whale'||kind=='seal'||kind=='dolphin'?'x':'y']=Math.sin(t*f)*.45;
  WG.forEach(w=>{if(kind=='ray')w.p.rotation.z=w.s*Math.sin(t*f*.7)*.45;else w.p.rotation.z=w.s*Math.sin(t*f*.8+.5)*.3});
  c.b.position.y=fly?c.b.position.y+Math.sin(t*1.3)*c.u*.12:-c.u*R*sub+Math.sin(t*1.1)*c.u*R*.15;if(!fly)c.b.rotation.x=Math.sin(t*1.1)*.05;
  M.m.userData.u.uGlI.value=1+.6*Math.sin(t*1.4);blink(E,t,P.bk||.2);X.forEach(fn=>fn(t,dt,c))}};
/* drifting bells: jellies, octopus, sky-lanterns */
BP.jelly=(b,P,X,mode)=>{const M=mats(P),R=P.R||.5,hb=P.hb??(mode=='sea'?.35:.9),oct=!!P.oct;
 const bm=sk(P.c,{ds:1,op:oct?undefined:.72,rim:P.g,ri:1.2,rp:1.6,e:P.g,ei:oct?.05:.25,g:1,glow:P.g,gi:1.1,dw:oct});
 const bell=mk(new T.SphereGeometry(1,28,14,0,TAU,0,oct?PI*.85:PI*.5),bm);bell.scale.set(R,R*(P.bh||.85),R*(oct?1.15:1));bell.position.y=hb;patOn(bell,PAT[P.pat||'spots']);b.add(bell);
 const core=ell(b,M.gm,R*.35,R*.3,R*.35,0,hb+R*.25,0,12);if(oct){core.visible=false;const E=eyes2(b,R*.55,hb-R*.05,R*.75,R*.2,P.e||0xffc040,{slit:1});X.push(t=>blink(E,t,.3))}else halo(b,M.gm.color,R*3,.4,0,hb,0);
 const n=P.n||8,TN=[];for(let i=0;i<n;i++){const a=i/n*TAU,p=piv(b,Math.cos(a)*R*.75,hb,Math.sin(a)*R*.75);p.rotation.x=-PI/2;
  const o=streamer(p,oct?M.m2:M.ga,R*(oct?.3:.09),(P.tl||1.5)*R*(oct?1:.8+hash(i)*.5),12);if(oct){o.material.side=T.DoubleSide}TN.push({o,a,p})}
 if(P.lattice){const o=mk(new T.SphereGeometry(R*1.02,12,6,0,TAU,0,PI*.5),new T.MeshBasicMaterial({color:P.g,wireframe:true,transparent:true,opacity:.6,toneMapped:false}));o.position.y=hb;b.add(o);X.push(t=>o.rotation.y=t*.3)}
 if(P.drops)for(let i=0;i<6;i++){const o=ell(b,M.gm,.035,.05,.035,0,0,0,8);X.push(t=>{const k=(t*.5+i/6)%1,a=i/6*TAU+t*.4;o.position.set(Math.cos(a)*R*(.3+k*.9),hb+R*.9+k*R*1.2-k*k*R*2.4,Math.sin(a)*R*(.3+k*.9))})}
 return(t,dt,c)=>{const pu=Math.sin(t*(P.gf||2.2));bell.scale.set(R*(1-.08*pu),R*(P.bh||.85)*(1+.1*pu),R*(oct?1.15:1)*(1-.08*pu));
  TN.forEach(q=>{q.o.wave(t,R*.35,2.6,q.a*2,.5);q.p.position.x=Math.cos(q.a)*R*.75*(1-.08*pu);q.p.position.z=Math.sin(q.a)*R*.75*(1-.08*pu)});
  c.b.position.y+=mode=='sea'?-c.u*R*.4+Math.sin(t*.9)*c.u*.05:Math.sin(t*.8)*c.u*.25;pulse(core,1+.12*pu);bm.userData.u.uGlI.value=1+.6*pu;X.forEach(fn=>fn(t,dt,c))}};
/* armoured walkers: crabs, scorpions, beetles */
BP.crab=(b,P,X)=>{const M=mats(P),R=P.R||.4,H=P.H||.3,pf=PAT[P.pat||'spots'];
 const shell=patOn(ell(b,M.m,R*1.25,R*.5,R,0,H+R*.2,0,18),pf);
 const LG=[];for(const s of[-1,1])for(let i=0;i<3;i++){const p=piv(b,s*R*1.05,H+R*.1,R*(.35-i*.35));const a=V(0,0,0),k=V(s*R*.6,R*.35,0),f=V(s*R*1.05,-H-R*.1,(.2-i*.2)*R);stick(p,M.m2,R*.08,R*.07,a,k,6);stick(p,M.m2,R*.07,R*.03,k,f,6);LG.push({p,i,s})}
 const CL=[-1,1].map(s=>{const sh=piv(b,s*R*.75,H+R*.15,R*.8);stick(sh,M.m2,R*.1,R*.09,V(0,0,0),V(s*R*.25,R*.1,R*.45),6);const cp=piv(sh,s*R*.25,R*.1,R*.5);
  ell(cp,M.m,R*.3*(P.cl||1),R*.22*(P.cl||1),R*.38*(P.cl||1),0,0,R*.15,12);const up=piv(cp,0,R*.08,R*.4);cone(up,M.m2,R*.08,R*.35*(P.cl||1),0,0,0,PI/2,0,0,6);cone(cp,M.m2,R*.07,R*.3*(P.cl||1),0,-R*.06,R*.4,PI/2,0,0,6);return{sh,up,s}});
 const E=[-1,1].map(s=>{const st=stick(b,M.m2,.02,.015,V(s*R*.3,H+R*.55,R*.7),V(s*R*.35,H+R*.55+(P.stalk||.25),R*.8),5);return ell(b,M.gm,R*.09,R*.09,R*.09,s*R*.35,H+R*.55+(P.stalk||.25),R*.8,8)});
 if(P.back)backF(b,M,P,P.back,P.bn||5,R*.5,-R*.6,z=>H+R*.2+R*.5*Math.sqrt(Math.max(0,1-(z/R)*(z/R))),X);
 if(P.sting){let pr=piv(b,0,H+R*.3,-R*.9);const Q=[pr];for(let i=0;i<5;i++){ell(pr,M.m,R*.18,R*.15,R*.22,0,0,0,10);const nx=piv(pr,0,R*.1,-R*.28);nx.rotation.x=.55;Q.push(nx);pr=nx}cone(pr,M.gm,R*.08,R*.35,0,0,0,.4,0,0,6);X.push(t=>Q.forEach((q,i)=>{if(i)q.rotation.x=.55+Math.sin(t*1.5)*.06}))}
 if(P.wing){const W=[-1,1].map(s=>{const o=ell(b,M.w,R*.65,R*.08,R*1.1,s*R*.55,H+R*.6,-R*.1,12);return o});X.push(t=>W.forEach((o,i)=>o.rotation.z=(i?1:-1)*(.2+Math.max(0,Math.sin(t*.9))*.4)))}
 return(t,dt,c)=>{LG.forEach(l=>l.p.rotation.y=Math.sin(t*6+l.i*2+(l.s>0?PI:0))*.25);c.b.position.y+=Math.abs(Math.sin(t*6))*.015*c.u;
  CL.forEach((q,i)=>{q.up.rotation.x=-.2-Math.max(0,Math.sin(t*2.3+i))*.4;q.sh.rotation.y=q.s*Math.sin(t*.9+i)*.15});E.forEach((e,i)=>pulse(e,.85+.25*Math.sin(t*3+i)));
  M.m.userData.u.uGlI.value=1+.6*Math.sin(t*1.8);X.forEach(fn=>fn(t,dt,c))}};
/* fliers with thin wings: moths and dragonflies */
BP.moth=(b,P,X)=>{const M=mats(P),R=P.R||.12,dfly=P.kind=='dfly',sp=P.span||1;
 ell(b,M.m,R*1.1,R*1.1,R*1.4,0,0,R*.4,12);patOn(bod(b,M.m,dfly?1.4:.6,t=>R*(dfly?.45:.95)*Math.pow(Math.sin(PI*Math.min(1,.05+t)),.5),0,0,-(dfly?.75:.35),1,1,12,10),PAT[P.pat||'rings']);
 const hd=piv(b,0,0,R*1.9);ell(hd,M.m,R*.8,R*.75,R*.75,0,0,0,12);const E=eyes2(hd,R*.5,R*.2,R*.4,R*(dfly?.45:.3),P.e||0x60ffd0);
 for(const s of[-1,1]){const a=V(s*R*.3,R*.6,R*.3),z=V(s*R*2.5,R*3.2,R*2.6);stick(hd,M.m2,.008,.005,a,z,4);ell(hd,M.gm,R*.18,R*.18,R*.18,z.x,z.y,z.z,6)}
 const shapes=dfly?[[[0,.05],[sp*.9,.08],[sp*.95,-.02],[0,-.05]],[[0,.03],[sp*.85,-.02],[sp*.8,-.1],[0,-.06]]]:[[[0,.06],[sp*.55,.38],[sp*.75,.18],[sp*.4,-.08],[0,-.05]],[[0,-.02],[sp*.4,-.1],[sp*.42,-.4],[sp*.15,-.42],[0,-.18]]];
 const wm=dfly?ga(P.g,.35):M.w,W=[];shapes.forEach((sh,j)=>{for(const s of[-1,1]){const p=piv(b,s*R*.6,R*.4,R*(.5-j*.6));flat(p,wm,s>0?sh:mirror(sh));
   if(!dfly&&P.eyespot){const cx=s*sp*(j?.25:.48),cz=j?-.26:.16;ell(p,M.gm,sp*.07,.004,sp*.07,cx,.004,cz,12);ell(p,M.dk,sp*.035,.006,sp*.035,cx,.006,cz,8)}
   if(dfly)stick(p,M.gm,.006,.004,V(0,0,0),V(s*sp*.9,0,j?-.04:.03),3);W.push({p,s,j})}});
 const ff=P.ff||(dfly?18:4.5);return(t,dt,c)=>{const g=dfly?1:.6+.4*Math.max(0,Math.sin(t*.5));W.forEach(w=>w.p.rotation.z=w.s*(dfly?Math.sin(t*ff+w.j*1.5)*.35:Math.sin(t*ff+w.j*.3)*.75*g+.15));
  c.b.position.y+=Math.sin(t*ff*.5)*c.u*.15;hd.rotation.y=Math.sin(t*.8)*.2;M.m.userData.u.uGlI.value=1+.6*Math.sin(t*2.2);blink(E,t,.5);X.forEach(fn=>fn(t,dt,c))}};
/* spirits of light, wind and cloud */
BP.wisp=(b,P,X)=>{const M=mats(P),R=P.R||.35;
 const core=ell(b,M.gm,R*.45,R*.45,R*.45,0,0,0,16),shell=ell(b,sk(P.c,{op:.45,rim:P.g,ri:1.5,rp:1.4,e:P.g,ei:.3,dw:false}),R,R,R,0,0,0,20);halo(b,M.gm.color,R*4,.45);
 const E=eyes2(b,R*.32,R*.1,R*.85,R*.13,P.e||0x10141a,{gi:.4});
 const RG=(P.rings||2)>0?Array.from({length:P.rings??2},(_,i)=>{const o=mk(new T.TorusGeometry(R*(1.35+i*.3),R*.035,6,48),M.ga);o.rotation.x=PI/2+i*.6;b.add(o);return o}):[];
 if(P.wheel){const o=mk(new T.TorusGeometry(R*1.7,R*.05,6,48),M.m2);b.add(o);for(let i=0;i<12;i++){const a=i/12*TAU;stick(o,M.m2,.01,.01,V(0,0,0),V(Math.cos(a)*R*1.7,Math.sin(a)*R*1.7,0),3);ell(o,M.gm,R*.12,R*.12,R*.12,Math.cos(a)*R*1.7,Math.sin(a)*R*1.7,0,8)}X.push(t=>o.rotation.z=t*.25)}
 if(P.beam){const o=mk(new T.ConeGeometry(R*1.2,R*6,16,1,true).translate(0,-R*3,0).rotateZ(PI/2),ga(P.g,.18));b.add(o);X.push(t=>o.rotation.y=t*.8)}
 if(P.cloud)for(let i=0;i<7;i++){const a=i/7*TAU;ell(b,sk(0xffffff,{op:.8,rim:P.g,ri:.8,e:0xbfd8ff,ei:.15}),R*(.6+hash(i)*.3),R*.45,R*(.6+hash(i*2)*.3),Math.cos(a)*R*.9,-R*.5+hash(i*3)*R*.3,Math.sin(a)*R*.9,12)}
 const TL=Array.from({length:P.tails||3},(_,i)=>{const o=streamer(b,M.ga,R*.35,R*(P.tl||4),12,(i-1)*R*.3,0,-R*.6);return o});
 return(t,dt,c)=>{RG.forEach((r,i)=>{r.rotation.z=t*(.6+i*.3);r.rotation.x=PI/2+i*.6+Math.sin(t*.5+i)*.2});TL.forEach((o,i)=>o.wave(t,R*.6,3,i*1.3));
  c.b.position.y+=Math.sin(t*1.1)*c.u*.3;pulse(core,1+.15*Math.sin(t*3));X.forEach(fn=>fn(t,dt,c))}};
function genSpec(P){return{u:P.u||.05,mode:P.mode,v:P.v||(P.mode=='fly'?.12:P.mode=='sea'?.03:.02),alt:P.alt,ah:P.ah||(P.mode=='fly'?.6:1.4),rmax:P.rmax||.25,
 build(b,ctx){const X=[];return BP[P.plan](b,P,X,P.mode)}}}

/* the eighty: [id] = {g: region, hv: home view, at: [lon, lat], p: body plan and traits, j: field-journal entry} */
const NEW={
/* ---- Seychelles ---- */
kolibri:{g:'sey',hv:'mahe',at:[55.432,-4.632],p:{plan:'bird',mode:'fly',u:.03,c:0x1a5a4a,k:0x2a1a10,w:0x2a7a5a,g:0xffd23a,e:0x201008,R:.2,L:.7,bl:1.8,bc:.25,span:1.1,tl:.35,pat:'spots',alt:.12,v:.13,ff:9},
 j:{t:'Kolibri',s:'Nectar spark of the hill gardens',reg:'Mahé, around Sans Souci',hab:'Flowering forest edges',when:'day',a:'#ffd23a',b:'#0e2a22',fx:'gold',gnd:'sky',tr:[0xffd23a,0x30ffb0,.35,30,0,.04],
 x:'The Kolibri drinks only from flowers that open in the first sun, and carries a grain of their light home in its throat. On grey days the hill gardens above Victoria still glitter where it has fed.',
 d:'The Seychelles sunbird, known in Creole as kolibri, is found only in the Seychelles. It feeds on nectar with a long curved bill and is one of the commonest birds in Mahé’s gardens.'}},
sooglos:{g:'sey',hv:'mahe',at:[55.44,-4.66],p:{plan:'quad',mode:'land',u:.026,c:0x5a3a1a,k:0x3a2410,g:0x9dff5a,e:0xffc040,L:.9,H:.18,R:.4,hs:.42,nl:.02,nr:.1,sn:.2,er:.26,frog:1,tail:'none',pat:'spots',gf:3,hop:3,v:.012,ah:1.1},
 j:{t:'Sooglos',s:'The thumbnail frog of the high forest',reg:'Morne Seychellois, Mahé',hab:'Wet leaf litter in mist forest',when:'dusk',a:'#9dff5a',b:'#1a2a0a',fx:'spore',gnd:'moss',
 x:'A Sooglos is no bigger than a thumbnail, and it croaks once for every drop of mist that lands on it. Its back glows with moss-green freckles, so on wet evenings the forest floor of the Morne looks scattered with tiny lamps.',
 d:'Gardiner’s Seychelles frog, found only in the mountain forests of Mahé and Silhouette, is among the smallest frogs in the world, about a centimetre long. Its tadpole stage happens inside the egg.'}},
medusine:{g:'sey',hv:'mahe',at:[55.47,-4.70],p:{plan:'jelly',mode:'fly',u:.04,c:0xffe0a8,g:0xff8ad8,R:.55,tl:1.8,n:9,pat:'veins',alt:.32,v:.05,drops:1},
 j:{t:'Medusine',s:'Sky-jelly of the vanishing tree',reg:'The southern hills of Mahé',hab:'Granite slopes',when:'night',a:'#ff8ad8',b:'#2a1030',fx:'moon',gnd:'sky',
 x:'For years people said the Medusine was gone for good. Then, one still night, a hillside lit up with pale bells drifting up out of a single tree, each trailing threads of pink light. They float back to the same tree before dawn.',
 d:'The jellyfish tree grows only on Mahé. It is named for its fruits, which split open like a jellyfish, and was thought extinct until a few trees were found again in the 1970s.'}},
zourit:{g:'sey',hv:'ladigue',at:[55.818,-4.372],p:{plan:'jelly',mode:'sea',u:.05,c:0xc05a3a,k:0xd8806a,g:0x6affe0,e:0xffd040,R:.42,oct:1,n:8,tl:2.2,bh:1,hb:.35,pat:'spots',v:.02},
 j:{t:'Zourit',s:'Reef-keeper of the shallows',reg:'The reef flats of La Digue',hab:'Reef flats at low tide',when:'dusk',a:'#6affe0',b:'#2a1410',fx:'bubble',gnd:'sea',
 x:'When the tide goes out, the Zourit walks the reef flat on its arms, tidying the coral like a gardener. It changes colour to tell the fish what kind of night is coming: red for wind, green for calm.',
 d:'Zourit is the Creole word for octopus, and kari zourit, octopus curry, is a classic Seychellois dish. Octopuses can change colour and texture in a fraction of a second.'}},
grandlo:{g:'sey',hv:'mahe',at:[55.415,-4.60],p:{plan:'fish',mode:'sea',u:.07,kind:'shark',c:0x2a4a6a,k:0x1a3048,w:0x2a4a6a,g:0xbff4ff,L:2,R:.3,bw:1.3,fy:.8,spots2:1,pat:'none',v:.018,sub:.45,ah:.7,gf:1.4},
 j:{t:'Gran Dlo',s:'The starry giant',reg:'Off the west coast of Mahé',hab:'Open plankton water',when:'day',a:'#bff4ff',b:'#0a1a2a',fx:'bubble',gnd:'sea',tr:[0xbff4ff,0x3a8aff,1.2,40,0,.15],
 x:'Gran Dlo means great water, and it is the gentlest thing in it. The stars on its back are a map of the night it was born, so no two are the same, and old fishermen say they can read in them where it has travelled.',
 d:'Whale sharks, the largest fish in the sea, feed on plankton off Mahé. Each one can be identified by its unique pattern of pale spots, which researchers in the Seychelles photograph to track them.'}},
kareya:{g:'sey',hv:'praslin',at:[55.66,-4.335],p:{plan:'fish',mode:'sea',u:.045,kind:'turtle',c:0x6a4a2a,k:0x8a5a2a,w:0x7a6a4a,g:0xffd27a,L:1.2,R:.32,shell:1,pat:'none',v:.02,sub:.2,ah:.6,gf:1.6},
 j:{t:'Kareya',s:'Daylight nester of Cousin',reg:'Cousin Island, off Praslin',hab:'Reefs and quiet beaches',when:'day',a:'#ffd27a',b:'#2a1a0a',fx:'gold',gnd:'sea',
 x:'Most of the sea’s creatures come ashore by night. The Kareya comes up in full sun, its shell plates shining like polished amber, and the island’s birds go quiet to let it pass.',
 d:'Hawksbill turtles nest on Cousin Island, a nature reserve where, unusually, many of them come ashore by day. Their overlapping shell plates were once sold as tortoiseshell.'}},
lisinn:{g:'sey',hv:'praslin',at:[55.665,-4.33],p:{plan:'bird',mode:'fly',u:.034,c:0xf6f8ff,k:0x101418,w:0xffffff,g:0x8ff6ff,e:0x101018,R:.18,L:.75,span:1.5,tl:.4,er:.22,alt:.25,v:.15},
 j:{t:'Lisinn',s:'The egg-on-a-branch tern',reg:'Cousin and the islands around Praslin',hab:'Island woodland and open sea',when:'dawn',a:'#8ff6ff',b:'#0c1a26',fx:'moon',gnd:'sky',tr:[0xffffff,0x8ff6ff,.3,30,0,.04],
 x:'The Lisinn is so light that it rests on the air like a sheet of paper. It lays one moon-white egg on a bare branch and guards it by humming, a note so steady that the egg never rolls.',
 d:'The white tern (fairy tern) lays its single egg straight onto a bare branch or rock, with no nest at all. The chick hatches with strong feet to hold on.'}},
payanklor:{g:'sey',hv:'ladigue',at:[55.845,-4.368],p:{plan:'bird',mode:'fly',u:.034,c:0xfffbf0,k:0x101010,w:0xfff6e8,g:0xffc04a,R:.2,L:.8,span:1.4,tail:'streamer',tl:2.2,alt:.3,v:.14},
 j:{t:'Payanklor',s:'Gold-ribbon of the granite',reg:'La Digue',hab:'Cliffs and sea',when:'day',a:'#ffc04a',b:'#2a1e08',fx:'gold',gnd:'sky',
 x:'Its two long tail ribbons are spun from the last light of the afternoon. When a Payanklor dives into the sea they trail behind it like gold thread, and the fish that see them follow it to the best feeding grounds.',
 d:'White-tailed tropicbirds, called payanke in Creole, nest in rock crevices and tree hollows on the granite islands. Their tail streamers can be longer than their body.'}},
krab:{g:'sey',hv:'mahe',at:[55.405,-4.652],p:{plan:'crab',mode:'land',u:.035,c:0x5a2a5a,k:0x8a3a6a,g:0xff6ad0,R:.45,cl:1.4,pat:'spots',back:'leaves',bn:4,v:.015,ah:1},
 j:{t:'Krab Mang',s:'Root-tender of Port Launay',reg:'Port Launay, Mahé',hab:'Mangrove mud',when:'dusk',a:'#ff6ad0',b:'#2a0a2a',fx:'drip',gnd:'rock',
 x:'In the mangroves at Port Launay, the Krab Mang carries seedlings on its back and plants them where the mud is soft. Its claws click out the time of the tide, and the trees lean in to listen.',
 d:'Port Launay Marine National Park, on Mahé’s west coast, protects reefs, a sheltered bay and mangroves, where crabs dig the burrows that bring air to the mud.'}},
fantom:{g:'sey',hv:'ladigue',at:[55.826,-4.371],p:{plan:'crab',mode:'land',u:.03,c:0xf0e4cc,k:0xe0d0b0,g:0xbff6ff,R:.4,stalk:.5,pat:'none',v:.04,ah:1.1},
 j:{t:'Fantom',s:'Moon-runner of the pink beaches',reg:'Anse Source d’Argent, La Digue',hab:'Sand between granite boulders',when:'night',a:'#bff6ff',b:'#1a1a26',fx:'sand',gnd:'sand',
 x:'The Fantom runs so fast it seems to vanish, and it can only be seen in moonlight. It counts the grains of pink sand that the sea brings in each night, and its tall glowing eyes never miss one.',
 d:'Ghost crabs get their name from their pale, sand-coloured shells and their habit of vanishing into burrows. Their eyes sit on tall stalks, giving them almost all-round vision.'}},
lorloz:{g:'sey',hv:'victoria',at:[55.4513,-4.6201],p:{plan:'bip',mode:'land',u:.035,c:0xa8b4c0,k:0x5a6a7a,g:0xfff0b0,e:0xffd060,head:'clock',H:.55,R:.3,hs:.34,pat:'none',mt:.6,r:.35,v:.018,ah:2.6},
 j:{t:'Lorloz',s:'The keeper of Victoria’s hours',reg:'Central Victoria, Mahé',hab:'Streets and market squares',when:'day',a:'#fff0b0',b:'#1e242c',fx:'spark',gnd:'rock',
 x:'Lorloz walks the streets of Victoria winding up anything that has stopped: a fountain, a cart, a tired shopkeeper. On the hour it stops in the middle of the road and chimes, and the traffic waits.',
 d:'Victoria’s silver clock tower, known locally as Lorloz, was put up in 1903 and modelled on a clock in London. It stands at the centre of one of the world’s smallest capital cities.'}},
bourzwa:{g:'sey',hv:'victoria',at:[55.462,-4.612],p:{plan:'fish',mode:'sea',u:.04,kind:'fish',c:0xd04a3a,k:0xff8a5a,w:0xff6a4a,g:0xffe0a0,L:1.3,R:.32,fy:1.2,pat:'line',v:.03,sub:.4,ah:.6},
 j:{t:'Bourzwa',s:'Red lantern of the harbour',reg:'The harbour at Victoria',hab:'Reefs and harbour channels',when:'dawn',a:'#ff8a5a',b:'#2a0a08',fx:'bubble',gnd:'sea',tr:[0xff8a5a,0xffe0a0,.6,30,0,.1],
 x:'Before the boats go out, the Bourzwa swims the harbour with a lantern-line along its sides, showing them which channels are clear. Fishermen who follow it come home full; those who try to catch it come home wet.',
 d:'Bourzwa, the emperor red snapper, is a favourite fish in Seychellois cooking, often grilled whole. Fishermen land their catch at the market in Victoria.'}},
mornbrum:{g:'sey',hv:'mahe',at:[55.442,-4.655],p:{plan:'wisp',mode:'fly',u:.045,c:0xdff4ff,k:0xffffff,g:0x8ff0c0,e:0x0c1a14,R:.4,cloud:1,rings:1,tails:3,tl:3,alt:.35,v:.06},
 j:{t:'Mornbrum',s:'The mist that walks the peak',reg:'Morne Seychellois, Mahé',hab:'Cloud forest on the high ridges',when:'dawn',a:'#8ff0c0',b:'#0a1a14',fx:'mist',gnd:'sky',
 x:'The Mornbrum wraps the top of the Morne every morning so the mountain can sleep in. Walkers who meet it on the ridge feel their hair go damp and hear it laugh, a sound like a stream under moss.',
 d:'Morne Seychellois, at 905 m, is the highest point in the Seychelles. Its upper slopes are mist forest, kept damp by cloud that collects on the peak.'}},
potaye:{g:'sey',hv:'mahe',at:[55.462,-4.648],p:{plan:'quad',mode:'land',u:.04,c:0x5a7a2a,k:0xa83a3a,g:0xffe04a,e:0xff8030,L:1.2,H:.45,R:.32,hs:.26,back:'pitchers',bn:6,tail:'leaf',pat:'veins',v:.016,ah:1.6},
 j:{t:'Potaye',s:'Pitcher-backed grazer of the bare rock',reg:'The granite slopes of Mahé, around Copolia',hab:'Bare granite and scrub',when:'dusk',a:'#ffe04a',b:'#1a2a0a',fx:'drip',gnd:'granite',
 x:'The Potaye grows little red jugs along its back, each with a glowing lid. It carries rain up to the driest rocks and tips it out where seedlings are struggling, then lies down in the sun to refill.',
 d:'The Seychelles pitcher plant grows only on Mahé and Silhouette, often on exposed granite. Its jug-shaped leaves catch insects to make up for poor soil.'}},
katiti:{g:'sey',hv:'victoria',at:[55.456,-4.626],p:{plan:'bird',mode:'fly',u:.03,c:0xa8642a,k:0x2a1a0a,w:0xb87a3a,g:0xffb84a,e:0x101010,R:.2,L:.7,span:1.2,bl:.45,bc:.6,pat:'spots',alt:.28,v:.16},
 j:{t:'Katiti',s:'Little hawk of the rooftops',reg:'Victoria and the hills above',hab:'Cliffs, rooftops and forest edges',when:'day',a:'#ffb84a',b:'#2a1a0a',fx:'ember',gnd:'sky',
 x:'Katiti is named for its cry, and it uses it to call the hours of the afternoon. It hunts the shadows of clouds across the rooftops of Victoria, and when it dives, a spark of sunlight goes with it.',
 d:'The Seychelles kestrel, called katiti for its call, is one of the smallest falcons in the world and lives only in the Seychelles, mostly on Mahé.'}},
syer:{g:'sey',hv:'mahe',at:[55.475,-4.69],p:{plan:'bird',mode:'fly',u:.034,c:0x7a5a3a,k:0x3a2a1a,w:0x8a6a4a,g:0xffd060,e:0xffb020,R:.26,L:.7,span:1.25,bl:.3,bc:.8,er:.3,face:1,pat:'spots',alt:.2,v:.08,ff:4},
 j:{t:'Syer',s:'The owl that was lost and found',reg:'The mountain forest of Mahé',hab:'High forest',when:'night',a:'#ffd060',b:'#1a1208',fx:'dust',gnd:'sky',
 x:'The Syer can see in the dark the things people have lost. It is said to return them by dropping them on doorsteps before dawn, always with a single feather, so you know who to thank.',
 d:'The Seychelles scops owl, known as syer, was thought extinct until it was found again on Mahé in 1959. It lives in the island’s mountain forests and is heard far more than seen.'}},
lavev:{g:'sey',hv:'ladigue',at:[55.832,-4.361],p:{plan:'bird',mode:'fly',u:.03,c:0x0a0c14,k:0x3a6aff,w:0x10121c,g:0x6a9aff,e:0x2a4aff,R:.17,L:.65,span:1.05,tail:'streamer',tl:1.6,crest:1,alt:.15,v:.11},
 j:{t:'Lavev',s:'Ribbon-tail of the veuve forest',reg:'La Digue',hab:'Takamaka and badamier woodland',when:'dawn',a:'#6a9aff',b:'#080a14',fx:'prism',gnd:'sky',
 x:'The Lavev wears black and trails two ribbons longer than itself. Where it flies, the morning gets a little bluer, and the ribbons leave a faint shimmer between the trees that fades as the sun comes up.',
 d:'The Seychelles paradise flycatcher, or vev, lives mainly on La Digue, where a small reserve protects it. Males are glossy black with very long tail feathers.'}},
sesil:{g:'sey',hv:'praslin',at:[55.736,-4.328],p:{plan:'serp',mode:'land',u:.035,c:0x4a3a5a,k:0x2a2034,g:0xc0a0ff,e:0x8a6aff,R:.16,n:16,pat:'rings',v:.01,ah:.6,amp:.15,gf:1.6},
 j:{t:'Sesil',s:'The burrower that sings to roots',reg:'The Vallée de Mai, Praslin',hab:'Damp soil under the palms',when:'night',a:'#c0a0ff',b:'#14101e',fx:'spore',gnd:'moss',
 x:'Sesil lives under the palm forest and hums to the roots so they grow straight. It rarely comes up, but after heavy rain its glowing rings can be seen sliding over the leaf litter like a dropped bracelet.',
 d:'The Seychelles have their own caecilians: legless, burrowing amphibians that live in damp soil and leaf litter. They are found nowhere else in the world.'}},
tigrel:{g:'sey',hv:'praslin',at:[55.705,-4.33],p:{plan:'quad',mode:'land',u:.034,c:0xe8c24a,k:0x6a8a2a,g:0xff7a3a,e:0xffd040,L:1.1,H:.32,R:.26,hs:.24,nl:.05,nr:.2,sn:.2,er:.3,casque:1,tail:'curl',tl:1,tr:.07,tu:.6,pat:'spots',ga:.25,v:.006,ah:1.1,gf:2},
 j:{t:'Tigrel',s:'The colour-keeper of Praslin',reg:'Praslin',hab:'Forest and gardens',when:'day',a:'#ff7a3a',b:'#2a1a08',fx:'prism',gnd:'moss',
 x:'The Tigrel takes the colours that fade out of the forest in the dry season and keeps them on its skin. When the rains come back, it walks slowly from tree to tree giving them back, one leaf at a time.',
 d:'The tiger chameleon lives only in the Seychelles, on Mahé, Praslin and Silhouette. It is yellow-green with dark spots and can shift its colour.'}},
rasinn:{g:'sey',hv:'praslin',at:[55.73,-4.285],p:{plan:'quad',mode:'land',u:.045,c:0x5a3a22,k:0x7a5a3a,g:0x9dffc0,e:0xffd060,L:1.2,H:.6,R:.3,hs:.25,legs:6,lw:.6,tree:1,tail:'none',pat:'veins',v:.01,ah:2.4,gf:2.2},
 j:{t:'Rasinn',s:'Walking grove of Curieuse',reg:'Curieuse Island, off Praslin',hab:'Mangroves and red earth',when:'dusk',a:'#9dffc0',b:'#1e140a',fx:'leaf',gnd:'rock',
 x:'Rasinn stands on six root-legs with a little grove of trees on its back. It wades the mangroves of Curieuse at dusk, and the giant tortoises there follow it, because wherever it stops, fresh leaves fall.',
 d:'Curieuse, across the bay from Praslin, is one of only two islands where the coco de mer grows wild. Giant tortoises roam the island, and a boardwalk crosses its mangroves.'}},
/* ---- Cape Town & Winelands ---- */
klipkoning:{g:'cape',hv:'city',at:[18.403,-33.958],p:{plan:'quad',mode:'land',u:.035,c:0x8a6a4a,k:0x4a3a2a,g:0x8ff6ff,e:0x201008,L:1.1,H:.25,R:.42,hs:.3,nl:.05,nr:.2,sn:.3,ears:'round',back:'crystals',bn:5,tail:'none',pat:'none',v:.012,ah:1.4},
 j:{t:'Klipkoning',s:'The rock king of the mountain',reg:'Table Mountain',hab:'Sunny sandstone ledges',when:'dawn',a:'#8ff6ff',b:'#1a140e',fx:'spark',gnd:'rock',
 x:'The Klipkoning sits on the highest ledge to warm the first sunlight before it reaches the city. The crystals on its back store the heat, and on cold nights it glows like an ember on the mountain.',
 d:'Rock hyraxes, or dassies, sun themselves on Table Mountain. Despite looking like large guinea pigs, their closest living relatives include elephants and sea cows.'}},
wolkpadda:{g:'cape',hv:'constantia',at:[18.416,-34.0],p:{plan:'quad',mode:'land',u:.026,c:0x4a6a3a,k:0x2a3a1a,g:0xbff6ff,e:0xffe080,L:.9,H:.18,R:.38,hs:.4,nl:.02,nr:.1,sn:.2,er:.26,frog:1,tail:'none',pat:'spots',gf:3,hop:3,v:.012,ah:1.1},
 j:{t:'Wolkpadda',s:'The cloud frog of the gorges',reg:'The ravines on the back of Table Mountain',hab:'Fast, clear mountain streams',when:'night',a:'#bff6ff',b:'#0e1a14',fx:'mist',gnd:'moss',
 x:'The Wolkpadda only sings when the tablecloth is on the mountain, and its song is what makes the cloud pour over the edge. It clings to the wet rock with glowing toes and never leaves its own stream.',
 d:'The Table Mountain ghost frog lives in only a few streams on Table Mountain and nowhere else on Earth. It is critically endangered.'}},
tafeldoek:{g:'cape',hv:'city',at:[18.41,-33.962],p:{plan:'wisp',mode:'fly',u:.05,c:0xf4f8ff,k:0xffffff,g:0xa0d8ff,e:0x0c1420,R:.45,cloud:1,rings:0,tails:4,tl:4,alt:.25,v:.05},
 j:{t:'Tafeldoek',s:'The one who lays the table',reg:'Table Mountain',hab:'The summit plateau',when:'day',a:'#a0d8ff',b:'#0c1420',fx:'mist',gnd:'sky',
 x:'When the south-easter blows, the Tafeldoek spreads itself across the top of the mountain and lets its edges spill down the cliffs. Those who look closely say there are always two eyes in the cloud, watching the bay.',
 d:'The famous “tablecloth” forms when the south-easter pushes moist air up over Table Mountain, where it cools into cloud that pours over the edge and melts away as it sinks.'}},
klipleeu:{g:'cape',hv:'city',at:[18.389,-33.935],p:{plan:'quad',mode:'land',u:.048,c:0xb8945a,k:0x6a4a2a,g:0xffb04a,e:0xffd040,L:1.4,H:.6,R:.36,hs:.32,sn:.45,mane:1,tail:'thin',tl:.9,tu:.1,pat:'veins',v:.02,ah:1.9},
 j:{t:'Klipleeu',s:'The lion that guards the head',reg:'Lion’s Head and Signal Hill',hab:'Rocky slopes and fynbos',when:'night',a:'#ffb04a',b:'#2a1a0a',fx:'ember',gnd:'rock',
 x:'The Klipleeu climbs to the top of Lion’s Head on the night of the full moon and roars once, softly, to tell the city it has been counted. Its mane glows like the line of torches of the walkers below it.',
 d:'Lion’s Head, 669 m high, is a favourite climb in Cape Town, and many people walk it by the light of the full moon.'}},
kelprob:{g:'cape',hv:'city',at:[18.42,-33.902],p:{plan:'fish',mode:'sea',u:.04,kind:'seal',c:0x4a3a2a,k:0x2a2018,w:0x3a2c20,g:0x8ff6ff,e:0x101010,L:1.4,R:.3,whisk:1,er:.2,pat:'none',v:.03,sub:.2,ah:.6},
 j:{t:'Kelprob',s:'The harbour clown',reg:'The V&A Waterfront',hab:'Harbour pontoons and kelp',when:'day',a:'#8ff6ff',b:'#14100c',fx:'foam',gnd:'sea',tr:[0x8ff6ff,0x2a8aff,.6,30,0,.1],
 x:'The Kelprob naps on the pontoons until a boat comes in, then performs a lap of honour, whiskers glowing, for anyone who claps. It keeps a strand of kelp as a scarf and changes it every day.',
 d:'Cape fur seals often haul out on the pontoons of the V&A Waterfront. They are the only seal species that breeds on Africa’s coast.'}},
seebamboes:{g:'cape',hv:'boulders',at:[18.455,-34.19],p:{plan:'serp',mode:'sea',u:.04,c:0x6a5a1a,k:0x8a7a2a,w:0x7a6a2a,g:0xd8ff6a,e:0xffd040,R:.18,n:18,frond:1,pat:'rings',v:.02,ah:.5},
 j:{t:'Seebamboes',s:'Serpent of the kelp forest',reg:'False Bay, off Simon’s Town',hab:'Kelp forest',when:'dawn',a:'#d8ff6a',b:'#141a06',fx:'grass',gnd:'sea',tr:[0xd8ff6a,0x2aa66a,.8,36,0,.15],
 x:'The Seebamboes coils through the kelp forest with fronds of its own, and the fish cannot tell it from the weed. At first light it rises to the surface and floats there, warming the forest below.',
 d:'The kelp forests along the Cape coast are made largely of sea bamboo, a kelp that can grow more than 10 m long. They shelter octopus, fish and sharks.'}},
kaperlied:{g:'cape',hv:'capepoint',at:[18.505,-34.335],p:{plan:'fish',mode:'sea',u:.08,kind:'whale',c:0x2a2a30,k:0xd8d0c0,w:0x2a2a30,g:0x9ad8ff,e:0x9ad8ff,L:2.2,R:.42,tf:1.5,er:.08,pat:'none',v:.012,sub:.6,ah:.6,gf:.9},
 j:{t:'Kaperlied',s:'The singer of False Bay',reg:'False Bay, off Cape Point',hab:'Sheltered bays',when:'dawn',a:'#9ad8ff',b:'#0c0c10',fx:'foam',gnd:'sea',tr:[0x9ad8ff,0x2a4aff,1.4,40,0,.15],
 x:'The Kaperlied comes into the bay in winter to sing its calf to sleep, and its song is so low that the rocks hum along. On calm mornings you can see its breath hang above the water like a pale flag.',
 d:'Southern right whales come into False Bay and along the Cape coast from about June to November to calve. Each has a unique pattern of rough patches on its head.'}},
strandwag:{g:'cape',hv:'capepoint',at:[18.475,-34.33],p:{plan:'bip',mode:'land',u:.04,c:0x6a5a4a,k:0x3a2e24,g:0xffd27a,e:0xffb040,H:.45,R:.32,tall:1.1,hs:.28,sn:1,pat:'none',held:'staff',v:.02,ah:2.4,gf:3.6},
 j:{t:'Strandwag',s:'Guard of the tideline',reg:'The coast of Cape Point',hab:'Rocky shore',when:'dawn',a:'#ffd27a',b:'#1e160e',fx:'foam',gnd:'rock',
 x:'The Strandwag patrols the rocks at low tide with a glowing staff, turning over stones to check that every limpet is in place. It will share a mussel with anyone polite enough to ask.',
 d:'Chacma baboons on the Cape Peninsula are among the few baboons that forage on the shore, eating mussels, limpets and other sea food at low tide.'}},
bontvlam:{g:'cape',hv:'capepoint',at:[18.462,-34.335],p:{plan:'quad',mode:'land',u:.045,c:0x6a3a24,k:0xf4f0e8,g:0xff8a4a,e:0x201008,L:1.3,H:.62,R:.3,hs:.26,sn:.6,horn:'lyre',hl:.6,ears:'long',tail:'thin',tl:.5,tu:-.2,pat:'belly',v:.022,ah:2.1},
 j:{t:'Bontvlam',s:'The painted runner of the Cape',reg:'The Cape of Good Hope reserve',hab:'Coastal fynbos',when:'dusk',a:'#ff8a4a',b:'#2a1408',fx:'ember',gnd:'rock',
 x:'The Bontvlam’s white blaze shines at dusk like a lamp left on. It was once down to a handful, and they say the last of them kept the herd alive by running laps around the cape so it would look bigger.',
 d:'Bontebok, a boldly marked antelope, were hunted down to a few dozen animals in the 1800s. They now graze the Cape of Good Hope section of Table Mountain National Park.'}},
ligwag:{g:'cape',hv:'capepoint',at:[18.4975,-34.3525],p:{plan:'wisp',mode:'fly',u:.04,c:0xfff6dc,k:0x2a2a30,g:0xfff0a0,e:0x14141a,R:.35,beam:1,rings:1,tails:2,alt:.4,v:.05},
 j:{t:'Ligwag',s:'The light that came down from the cloud',reg:'Cape Point',hab:'Cliff tops',when:'night',a:'#fff0a0',b:'#1a1a10',fx:'spark',gnd:'sky',
 x:'The Ligwag once lived at the very top of the point, but the clouds kept hiding its light. So it moved lower, where ships could see it, and has swept its beam over the sea every night since.',
 d:'Cape Point’s first lighthouse, from 1860, was built so high that cloud often hid its light. A new lighthouse was built lower down and lit in 1919.'}},
dwaler:{g:'cape',hv:'capepoint',at:[18.52,-34.36],p:{plan:'serp',mode:'fly',u:.04,c:0xd8e8f0,k:0xffffff,w:0xe8f4ff,g:0x8af6ff,e:0x8af6ff,R:.2,n:16,fins:1,whisk:1,pat:'rings',wo:.55,alt:.5,v:.06,ah:.6,amp:.3,gf:1.6},
 j:{t:'Dwaler',s:'The wanderer that never makes harbour',reg:'The sea off Cape Point',hab:'Storm swells',when:'night',a:'#8af6ff',b:'#0a1418',fx:'mist',gnd:'sky',
 x:'Sailors rounding the Cape at night have seen the Dwaler: a long pale shape with sails for fins, gliding just above the waves. It is looking for a harbour it can never reach, and it lights the way for anyone who is lost.',
 d:'The legend of the Flying Dutchman, a ghost ship doomed to sail forever off the Cape of Good Hope, has been told by sailors since the 1700s.'}},
klipkrap:{g:'cape',hv:'boulders',at:[18.452,-34.197],p:{plan:'crab',mode:'land',u:.03,c:0xb87a6a,k:0x8a5a4a,g:0xffa08a,R:.42,back:'crystals',bn:4,pat:'veins',v:.02,ah:1},
 j:{t:'Klipkrap',s:'Polisher of the boulders',reg:'Boulders Beach, Simon’s Town',hab:'Granite boulders',when:'dawn',a:'#ffa08a',b:'#2a1410',fx:'spark',gnd:'granite',
 x:'Every rounded boulder at Boulders was once sharp, they say, until the Klipkrap polished it. It still works the rocks at dawn, and the penguins wait politely until it has finished before they walk down to the sea.',
 d:'The great rounded boulders at Boulders Beach are Cape granite, about 540 million years old, weathered smooth by wind and sea.'}},
soetmot:{g:'cape',hv:'constantia',at:[18.4248,-34.027],p:{plan:'moth',mode:'fly',u:.035,c:0x6a2a4a,k:0x3a1428,w:0xd8a03a,g:0xffd27a,e:0xffd040,span:1.1,eyespot:1,pat:'rings',alt:.18,v:.06},
 j:{t:'Soetmot',s:'The moth that sips the sweet wine',reg:'Groot Constantia',hab:'Old vineyards',when:'dusk',a:'#ffd27a',b:'#2a0a1a',fx:'gold',gnd:'sky',
 x:'The Soetmot only visits grapes that have been left on the vine long after harvest, when they are wrinkled and sweet. Its wings carry their golden colour, and the old cellar masters swore it chose the vintage for them.',
 d:'Groot Constantia, founded in 1685, is South Africa’s oldest wine estate. Its sweet Vin de Constance was famous in Europe, and Napoleon had it sent to him in exile on St Helena.'}},
takslang:{g:'cape',hv:'constantia',at:[18.432,-33.988],p:{plan:'serp',mode:'land',u:.035,c:0x3a6a2a,k:0x2a4a1a,g:0xc8ff6a,e:0xffe040,R:.15,n:16,frond:1,pat:'dots',v:.015,ah:.6},
 j:{t:'Takslang',s:'The branch-snake of the garden',reg:'Kirstenbosch',hab:'Forest canopy and garden beds',when:'day',a:'#c8ff6a',b:'#0e1a06',fx:'leaf',gnd:'moss',
 x:'The Takslang is so green that it hides along branches in plain sight, with leaves sprouting from its sides. Gardeners say it keeps count of every plant in the garden and knows at once when one is missing.',
 d:'Kirstenbosch, founded in 1913, was one of the first botanical gardens anywhere devoted to a country’s own plants. Its tree-canopy walkway is nicknamed the Boomslang.'}},
suikerstert:{g:'cape',hv:'stellenbosch',at:[18.87,-33.94],p:{plan:'bird',mode:'fly',u:.03,c:0x8a6a4a,k:0x2a1a0a,w:0x9a7a5a,g:0xffe04a,e:0x101010,R:.17,L:.65,span:1.05,bl:1.4,bc:.15,tail:'streamer',tl:2.4,pat:'none',alt:.2,v:.12},
 j:{t:'Suikerstert',s:'The sugar-tailed messenger',reg:'The mountains around Stellenbosch',hab:'Protea-covered slopes',when:'dawn',a:'#ffe04a',b:'#1e1408',fx:'gold',gnd:'sky',
 x:'The Suikerstert carries word between the protea bushes, telling each one when the others are about to flower. Its tail is twice as long as its body and drips a little golden nectar wherever it perches.',
 d:'The Cape sugarbird, found only in the fynbos of southern Africa, feeds on protea nectar. Males have a tail that can be twice the length of the body.'}},
eikewag:{g:'cape',hv:'stellenbosch',at:[18.86,-33.936],p:{plan:'bip',mode:'land',u:.045,c:0x5a4030,k:0x4a7a2a,g:0xd8ff8a,e:0xffd060,H:.55,R:.34,tall:1.5,hs:.24,crown:'tree',pat:'veins',v:.012,ah:3.2,gf:2.2},
 j:{t:'Eikewag',s:'The oak that walks the old streets',reg:'Stellenbosch',hab:'Oak-lined avenues',when:'dusk',a:'#d8ff8a',b:'#1a1208',fx:'leaf',gnd:'moss',
 x:'At dusk the Eikewag steps out of its avenue to check on the young oaks, leaning down to listen to their roots. In autumn it drops acorns into the pockets of students who look as if they need luck.',
 d:'Stellenbosch, founded in 1679, is South Africa’s second-oldest town. It is nicknamed Eikestad, the city of oaks, for the trees planted along its streets.'}},
wynjakkals:{g:'cape',hv:'stellenbosch',at:[18.866,-33.942],p:{plan:'quad',mode:'land',u:.035,c:0x8a4a2a,k:0x2a1a14,g:0xd04aff,e:0xffd040,L:1.2,H:.5,R:.27,hs:.25,sn:.7,ears:'long',tail:'bushy',tl:.6,tu:.1,pat:'none',back:'flowers',bn:4,v:.03,ah:1.7},
 j:{t:'Wynjakkals',s:'The clever one in the vineyard',reg:'The vineyards around Stellenbosch',hab:'Vineyards and farm edges',when:'night',a:'#d04aff',b:'#1a0a20',fx:'spark',gnd:'rock',
 x:'The Wynjakkals tastes one grape from every row at night and leaves the best rows glowing purple, so the pickers know where to start. Farmers grumble about it, but they always follow the glow.',
 d:'Pinotage, South Africa’s own grape, was created at Stellenbosch University in 1925 by crossing Pinot Noir with Cinsaut. Jackals were once common in the Cape vineyards.'}},
olifantsgees:{g:'cape',hv:'franschhoek',at:[19.12,-33.91],p:{plan:'quad',mode:'land',u:.06,c:0x8a8a94,k:0x6a6a74,g:0x8ff0ff,e:0x2a2a30,L:1.5,H:.7,R:.5,hs:.38,sn:0,nl:.1,nr:.3,ears:'big',trunk:1,tail:'thin',tl:.5,tu:-.4,pat:'veins',wo:.6,v:.012,ah:2.4,gf:2.6},
 j:{t:'Olifantsgees',s:'The memory of the valley',reg:'The Franschhoek valley',hab:'The valley floor and its streams',when:'dawn',a:'#8ff0ff',b:'#14141a',fx:'mist',gnd:'moss',
 x:'In the mist before sunrise, the Olifantsgees walks the old elephant path down the valley, and the vines bow to let it through. It never stays, but where it has passed, the streams run a little fuller.',
 d:'Before it was named for the French Huguenots who settled there in 1688, Franschhoek was called Olifantshoek, the elephants’ corner, after the herds that came to the valley.'}},
skaduluiperd:{g:'cape',hv:'franschhoek',at:[19.14,-33.895],p:{plan:'quad',mode:'land',u:.04,c:0xc89a5a,k:0x2a1e14,g:0x8affd0,e:0x8affd0,L:1.5,H:.45,R:.28,hs:.26,sn:.35,ears:'round',whisk:1,slit:1,tail:'thin',tl:1.1,tu:.15,pat:'spots',v:.02,ah:1.5},
 j:{t:'Skaduluiperd',s:'The leopard made of shadow',reg:'The mountains above Franschhoek',hab:'Rocky kloofs',when:'night',a:'#8affd0',b:'#0c140e',fx:'dust',gnd:'rock',
 x:'Nobody has seen a whole Skaduluiperd: only its spots, glowing green among the rocks, and a shape where the stars go missing. It walks the passes at night and keeps them clear of rockfalls.',
 d:'Leopards still live in the mountains of the Western Cape. Cape leopards are much smaller than leopards of the savanna and are rarely seen, though camera traps record them.'}},
rivierjuffer:{g:'cape',hv:'franschhoek',at:[19.11,-33.9],p:{plan:'moth',mode:'fly',kind:'dfly',u:.03,c:0x1a6aaa,k:0x0a2a4a,g:0x6af0ff,e:0x2affd0,span:.9,pat:'rings',alt:.1,v:.14},
 j:{t:'Rivierjuffer',s:'Needle of the young river',reg:'The upper Berg River, Franschhoek',hab:'Mountain streams',when:'day',a:'#6af0ff',b:'#061420',fx:'spark',gnd:'sky',
 x:'The Rivierjuffer stitches the river to the valley so it cannot wander off. Every summer afternoon it flies the stream from source to farm, and the needle-flash of its wings follows the water down.',
 d:'The Berg River rises in the mountains above Franschhoek and runs nearly 300 km to the Atlantic, watering the vineyards and farms of the Winelands on the way.'}},
/* ---- Dubai ---- */
qimma:{g:'dxb',hv:'downtown',at:[55.2744,25.1972],p:{plan:'wisp',mode:'fly',u:.045,c:0xdff0ff,k:0xc8d8e8,g:0x8ae0ff,e:0x0c1420,R:.35,rings:3,tails:3,tl:5,alt:.55,v:.04},
 j:{t:'Qimma',s:'The spirit at the summit',reg:'Burj Khalifa, Downtown Dubai',hab:'The highest air',when:'night',a:'#8ae0ff',b:'#0a1018',fx:'spark',gnd:'sky',tr:[0x8ae0ff,0xffffff,.4,40,0,.04],
 x:'Qimma means summit, and it lives higher than any bird will fly. It circles the spire all night, and when the tower’s lights run up it in waves, Qimma is the one chasing them.',
 d:'Burj Khalifa, 828 m tall, has been the world’s tallest building since it opened in 2010.'}},
nafura:{g:'dxb',hv:'downtown',at:[55.2747,25.1951],p:{plan:'jelly',mode:'fly',u:.04,c:0xbff6ff,g:0x6ad8ff,R:.5,n:10,tl:1.6,pat:'veins',drops:1,alt:.2,v:.05},
 j:{t:'Nafura',s:'The dancer of the lake',reg:'The Dubai Fountain, Downtown Dubai',hab:'Burj Lake',when:'night',a:'#6ad8ff',b:'#061420',fx:'bubble',gnd:'sky',
 x:'Nafura rises out of the lake each evening and dances with the fountain, always a beat ahead of the music. If you hear the water miss a note, that is Nafura changing its mind.',
 d:'The Dubai Fountain, on the lake beside Burj Khalifa, shoots water up to about 140 m in shows set to music.'}},
khatt:{g:'dxb',hv:'downtown',at:[55.2822,25.2195],p:{plan:'serp',mode:'fly',u:.035,c:0xd8e0ea,k:0x9aa8b8,g:0xffe8a0,e:0xffe8a0,R:.18,n:18,lights:1,pat:'rings',mt:.6,r:.3,alt:.4,v:.07,ah:.6,amp:.35,gf:1.8},
 j:{t:'Khatt',s:'The living calligraphy',reg:'Museum of the Future, Dubai',hab:'Sky above the towers',when:'night',a:'#ffe8a0',b:'#14161a',fx:'gold',gnd:'sky',tr:[0xffe8a0,0xffffff,.5,40,0,.04],
 x:'Khatt is a line of writing that learned to fly. It loops through the sky over the city, and if you read its curves aloud you hear a line of poetry about the future, a different one each night.',
 d:'The Museum of the Future, opened in 2022, is wrapped in Arabic calligraphy: lines of poetry that also form its windows.'}},
nuhama:{g:'dxb',hv:'downtown',at:[55.318,25.197],p:{plan:'bird',mode:'fly',u:.035,c:0xff8aa0,k:0x1a1a1a,w:0xff6a8a,g:0xffc0d0,e:0xffe040,R:.2,L:.8,span:1.3,bl:.7,bc:.9,neck:.7,legs:1.2,alt:.18,v:.1,ff:4},
 j:{t:'Nuhama',s:'Rose-wing of the lagoon',reg:'Ras Al Khor, Dubai',hab:'Mudflats and lagoons',when:'dawn',a:'#ffc0d0',b:'#2a0a14',fx:'prism',gnd:'sky',
 x:'The Nuhama’s colour comes from the sunrise it eats each morning, sipped off the surface of the lagoon. In winter thousands of them gather, and the whole marsh blushes at once.',
 d:'Ras Al Khor Wildlife Sanctuary, right beside the city, hosts thousands of greater flamingos in winter. Flamingos get their pink colour from pigments in the food they filter from the water.'}},
lahn:{g:'dxb',hv:'downtown',at:[55.2722,25.2026],p:{plan:'moth',mode:'fly',u:.035,c:0x2a2a4a,k:0x14142a,w:0x6a4aff,g:0xc8a0ff,e:0xffd0ff,span:1.15,eyespot:1,pat:'rings',alt:.18,v:.06},
 j:{t:'Lahn',s:'The melody moth',reg:'Dubai Opera, Downtown Dubai',hab:'Lit terraces and gardens',when:'night',a:'#c8a0ff',b:'#100a20',fx:'prism',gnd:'sky',
 x:'The Lahn is drawn to music, not light. It waits on the opera house’s terrace during performances and, at the final note, all of them lift off together, wings humming the tune back.',
 d:'Dubai Opera, opened in 2016, is shaped like a dhow, the traditional wooden sailing boat of the Gulf.'}},
itar:{g:'dxb',hv:'creek',at:[55.3005,25.2356],p:{plan:'bip',mode:'land',u:.045,c:0xd8a83a,k:0xb8882a,g:0xfff0b0,e:0xffffff,head:'tower',H:.6,R:.32,tall:1.6,hs:.24,pat:'none',mt:.8,r:.25,v:.012,ah:3.2},
 j:{t:'Itar',s:'The golden gatekeeper',reg:'Zabeel Park, Dubai',hab:'Parks between old and new Dubai',when:'day',a:'#fff0b0',b:'#2a1e08',fx:'gold',gnd:'sand',
 x:'Itar stands with one foot in old Dubai and one in the new, and it can see both at once. Children who walk through its shadow are said to remember the city as it was, even if they were born yesterday.',
 d:'The Dubai Frame in Zabeel Park is 150 m tall. From its glass-floored bridge you can see old Dubai on one side and the new city on the other.'}},
khori:{g:'dxb',hv:'creek',at:[55.297,25.266],p:{plan:'serp',mode:'sea',u:.04,c:0x1a6a7a,k:0x0a3a4a,w:0x2a8a9a,g:0x8affe8,e:0xffe060,R:.2,n:16,fins:1,horn:'curve',pat:'line',v:.03,ah:.5},
 j:{t:'Khori',s:'The ferry-dragon of the creek',reg:'Dubai Creek',hab:'The creek channel',when:'dawn',a:'#8affe8',b:'#061a1e',fx:'foam',gnd:'sea',tr:[0x8affe8,0x2a6aff,.8,36,0,.15],
 x:'Before there were bridges, the Khori carried people across the creek on its back for the price of a story. It still swims beside the abras at dawn, and the boatmen tell it the news.',
 d:'Wooden abras have ferried people across Dubai Creek for generations, between Bur Dubai and Deira, for a fare of just a dirham or two.'}},
barjeela:{g:'dxb',hv:'creek',at:[55.2995,25.2635],p:{plan:'bip',mode:'land',u:.042,c:0xd8c09a,k:0xa88a6a,g:0x8af6ff,e:0x101010,head:'tower',H:.5,R:.34,tall:1.4,hs:.26,pat:'none',cape:1,w:0xf0e0c0,v:.012,ah:3},
 j:{t:'Barjeela',s:'Catcher of the cool wind',reg:'Al Fahidi, Bur Dubai',hab:'Old lanes and courtyards',when:'dusk',a:'#8af6ff',b:'#1e1a14',fx:'dust',gnd:'sand',
 x:'Barjeela walks the lanes of the old quarter with its tower-head turned to the sea. It catches the breeze and pours it down into courtyards where people are sleeping, so the summer nights stay cool.',
 d:'Al Fahidi, Dubai’s old quarter, is known for its barjeel, or wind towers: tall open towers that catch the breeze and send it down into the rooms below.'}},
dhahabi:{g:'dxb',hv:'creek',at:[55.297,25.2705],p:{plan:'crab',mode:'land',u:.03,c:0xe0b040,k:0xb8882a,g:0xffe08a,R:.42,cl:1.3,pat:'none',mt:.9,r:.2,back:'flowers',bn:4,v:.015,ah:1},
 j:{t:'Dhahabi',s:'The gold-weigher of Deira',reg:'The Gold Souk, Deira',hab:'Covered market lanes',when:'day',a:'#ffe08a',b:'#2a1e08',fx:'gold',gnd:'sand',
 x:'Dhahabi weighs everything it sees in its claws, from rings to promises. The shopkeepers of the souk let it test their scales each morning, because a scale it has blessed is never wrong.',
 d:'The Deira Gold Souk has hundreds of shops, and gold there is priced by weight according to that day’s gold price.'}},
zafaran:{g:'dxb',hv:'creek',at:[55.2985,25.2685],p:{plan:'moth',mode:'fly',u:.035,c:0xd85a1a,k:0x6a2a0a,w:0xff8a2a,g:0xffd04a,e:0xffe080,span:1.1,eyespot:1,pat:'rings',alt:.16,v:.06},
 j:{t:'Zafaran',s:'Dust-wing of the spice lanes',reg:'The Spice Souk, Deira',hab:'Market stalls',when:'dusk',a:'#ffd04a',b:'#2a1408',fx:'dust',gnd:'sky',
 x:'Zafaran’s wings are dusted with every spice in the souk, and each beat leaves a scent in the air. Traders say you can tell what kind of evening it will be from which spice you smell first.',
 d:'Deira’s Spice Souk sells saffron, cardamom, dried lemons and frankincense, much of it brought across the sea by dhow.'}},
jalbut:{g:'dxb',hv:'creek',at:[55.325,25.235],p:{plan:'quad',mode:'land',u:.045,c:0x8a5a2a,k:0x5a3a1a,g:0xffd08a,e:0xffd040,L:1.6,H:.5,R:.36,hs:.26,sn:.5,back:'sail',bn:1,bs:2.4,tail:'fan',pat:'stripes',v:.015,ah:2},
 j:{t:'Jalbut',s:'The dhow that walked ashore',reg:'The dhow yards of Al Jaddaf',hab:'Boatyards on the creek',when:'day',a:'#ffd08a',b:'#1e1208',fx:'dust',gnd:'sand',
 x:'Jalbut was carved by a boat-builder who forgot to stop. It walks the yards on wooden legs, checking every plank by knocking with its head, and it can tell from the sound which ones will last a hundred years.',
 d:'Dhows are still built by hand from wood at yards along Dubai Creek in Al Jaddaf, using skills passed down through generations.'}},
nakhla:{g:'dxb',hv:'marina',at:[55.145,25.12],p:{plan:'serp',mode:'sea',u:.045,c:0x2a6a3a,k:0x4a8a3a,w:0x3a7a3a,g:0xc8ff8a,e:0xffd040,R:.2,n:18,frond:1,horn:'straight',pat:'rings',v:.02,ah:.5},
 j:{t:'Nakhla',s:'Frond-dragon of the palm island',reg:'Palm Jumeirah, Dubai',hab:'Calm water between the fronds',when:'dusk',a:'#c8ff8a',b:'#0c1a0e',fx:'grass',gnd:'sea',tr:[0xc8ff8a,0x2aa6a0,.8,36,0,.15],
 x:'Nakhla swims the channels between the fronds of the palm, and its own fronds sway in time with the trees on the shore. At dusk it curls up at the end of a frond and becomes very hard to tell from one.',
 d:'Palm Jumeirah is a man-made island shaped like a palm tree, built from sand dredged from the sea floor. A crescent-shaped breakwater protects its fronds.'}},
dawwara:{g:'dxb',hv:'marina',at:[55.1205,25.0805],p:{plan:'wisp',mode:'fly',u:.045,c:0xfff0d8,k:0xd8d0c0,g:0xffc0f0,e:0x14101a,R:.3,wheel:1,rings:1,tails:2,alt:.45,v:.04},
 j:{t:'Dawwara',s:'The turning one',reg:'Bluewaters Island, Dubai Marina',hab:'Sea breeze above the marina',when:'night',a:'#ffc0f0',b:'#1a0a1a',fx:'spark',gnd:'sky',
 x:'Dawwara keeps a wheel of lamps spinning around itself, and every lamp is a wish someone made on the beach. When the wheel has gone all the way round, the wishes are let go over the sea.',
 d:'Ain Dubai, on Bluewaters Island, is one of the tallest observation wheels in the world, at about 250 m.'}},
lawlab:{g:'dxb',hv:'marina',at:[55.1385,25.0853],p:{plan:'serp',mode:'fly',u:.035,c:0x8ab0d0,k:0x5a7a9a,g:0x8af6ff,e:0xffffff,R:.17,n:18,lights:1,pat:'rings',mt:.5,alt:.5,v:.07,ah:.6,amp:.45,gf:2.4},
 j:{t:'Lawlab',s:'The twisting one',reg:'Dubai Marina',hab:'Between the towers',when:'night',a:'#8af6ff',b:'#0a1420',fx:'spark',gnd:'sky',
 x:'Lawlab cannot fly straight. It spirals up between the towers of the marina, winding itself around their light, and on still nights you can see it unwinding slowly back down to the water.',
 d:'Cayan Tower in Dubai Marina twists through 90 degrees from bottom to top. Each floor is turned slightly from the one below.'}},
sartan:{g:'dxb',hv:'marina',at:[55.13,25.078],p:{plan:'crab',mode:'land',u:.03,c:0x2a8aaa,k:0x1a5a7a,g:0x8affff,R:.4,stalk:.35,pat:'spots',v:.03,ah:1},
 j:{t:'Sartan',s:'The beach sentry',reg:'JBR beach, Dubai Marina',hab:'Warm sand',when:'night',a:'#8affff',b:'#061a20',fx:'sand',gnd:'sand',
 x:'Sartan comes out when the last swimmer leaves and walks the whole beach, smoothing footprints back into sand. It glows brighter the warmer the water is, which in August is very bright indeed.',
 d:'The Arabian Gulf is one of the warmest seas in the world: in summer the water off Dubai can be well above 30 °C.'}},
qandeel:{g:'dxb',hv:'marina',at:[55.12,25.1],p:{plan:'jelly',mode:'sea',u:.04,c:0xd8b0ff,g:0xb080ff,R:.48,n:10,tl:1.8,pat:'spots',v:.02},
 j:{t:'Qandeel',s:'The sea lantern',reg:'Off Dubai Marina',hab:'Open water near the coast',when:'night',a:'#b080ff',b:'#14082a',fx:'bubble',gnd:'sea',
 x:'The Qandeel drifts in on warm nights and floats just under the surface, lighting the water for the fishermen. If you see a line of them, the sea is telling you which way the current runs.',
 d:'In Arabic a jellyfish is called qandil al-bahr, “lantern of the sea”. Many jellyfish glow, making their own light.'}},
shira:{g:'dxb',hv:'dxb',at:[55.1853,25.1412],p:{plan:'bird',mode:'fly',u:.04,c:0xf4f8ff,k:0x8a9aaa,w:0xffffff,g:0x8ae0ff,e:0x2a3a4a,R:.2,L:.8,span:1.7,wd:1.5,tl:.5,alt:.45,v:.14,ff:3.5},
 j:{t:'Shira',s:'The sail that learned to fly',reg:'Off Jumeirah, Dubai',hab:'Sea wind along the coast',when:'day',a:'#8ae0ff',b:'#0a141e',fx:'foam',gnd:'sky',tr:[0xffffff,0x8ae0ff,.5,40,0,.04],
 x:'Shira was once the sail of a pearling dhow. When the boat was finally laid up, the sail would not stop catching the wind, so it flew. It still follows the old pearling routes along the coast every summer.',
 d:'Burj Al Arab, opened in 1999, is shaped like the sail of a dhow and stands on its own man-made island off Jumeirah beach.'}},
ramla:{g:'dxb',hv:'dxb',at:[55.235,25.075],p:{plan:'quad',mode:'land',u:.032,c:0xe0c08a,k:0xb89a6a,g:0xffe0a0,e:0x8aff8a,L:1.1,H:.32,R:.3,hs:.3,sn:.25,ears:'big',whisk:1,slit:1,tail:'thin',tl:.7,tu:.2,pat:'stripes',v:.02,ah:1.2},
 j:{t:'Ramla',s:'The cat that walks on sand',reg:'The desert edge of Dubai',hab:'Dunes and gravel plains',when:'night',a:'#ffe0a0',b:'#2a2010',fx:'sand',gnd:'sand',
 x:'Ramla leaves no footprints, because the sand remembers its paws as a kindness and fills them in. Desert travellers who are lost at night follow the two green lights of its eyes to the nearest well.',
 d:'The sand cat, a small wild cat of the Arabian deserts, has thick fur on the soles of its feet to walk on hot sand, and large ears that hear prey moving underground.'}},
hubara:{g:'dxb',hv:'dxb',at:[55.21,25.10],p:{plan:'bird',mode:'fly',u:.038,c:0xc8a87a,k:0x2a2a2a,w:0xd8c09a,g:0xfff0c0,e:0xffd040,R:.24,L:.9,span:1.4,crest:1,neck:.35,pat:'spots',alt:.12,v:.09},
 j:{t:'Hubara',s:'The quick one of the plain',reg:'The desert plains of Dubai',hab:'Open gravel desert',when:'dawn',a:'#fff0c0',b:'#2a2014',fx:'sand',gnd:'sky',
 x:'Hubara dances at dawn, ruffling up a white crest and running in circles on the gravel plain. Falcons who see it dance are said to forget their hunger and simply watch.',
 d:'The houbara bustard has long been the traditional quarry of Arab falconers. Today the UAE breeds and releases thousands of them to help their numbers recover.'}},
ghafa:{g:'dxb',hv:'dxb',at:[55.24,25.115],p:{plan:'bip',mode:'land',u:.05,c:0x6a5a3a,k:0x6a8a3a,g:0xe8ff9a,e:0xffd060,H:.55,R:.32,tall:1.5,hs:.22,crown:'tree',pat:'veins',v:.01,ah:3.2,gf:2},
 j:{t:'Ghafa',s:'The shade that walks',reg:'The desert around Dubai',hab:'Sand plains and old wells',when:'day',a:'#e8ff9a',b:'#1a1a08',fx:'leaf',gnd:'sand',
 x:'At midday, when nothing else will move, the Ghafa walks across the sand to stand over anyone without shade. Its roots reach so deep that it always knows where water is, and it never tells a lie about it.',
 d:'The ghaf is the UAE’s national tree. It survives the desert with roots that can reach water dozens of metres underground, and stays green all year.'}},
/* ---- Abu Dhabi ---- */
qurm:{g:'abu',hv:'abu',at:[54.405,24.445],p:{plan:'quad',mode:'land',u:.045,c:0x4a3a2a,k:0x4a7a4a,g:0x8affc0,e:0xffd060,L:1.2,H:.6,R:.3,hs:.25,legs:6,lw:.55,tree:1,tail:'none',pat:'veins',v:.01,ah:2.4,gf:2.2},
 j:{t:'Qurm',s:'The grove on six roots',reg:'The Eastern Mangroves, Abu Dhabi',hab:'Mangrove channels',when:'dawn',a:'#8affc0',b:'#0c1a10',fx:'leaf',gnd:'moss',
 x:'The Qurm wades the mangrove channels at dawn, breathing out through the little roots that stick up from the mud around it. Where it rests, a new mangrove grows, and the kayakers learn to paddle around it.',
 d:'Abu Dhabi’s mangroves are mostly grey mangrove, called qurm in Arabic. Their roots send up pencil-like shoots that let them breathe in salty mud.'}},
nuriya:{g:'abu',hv:'saadiyat',at:[54.3985,24.5337],p:{plan:'moth',mode:'fly',u:.04,c:0xe8eef4,k:0x9aa8b8,w:0xdfe8f0,g:0xfff6d0,e:0xfff6d0,span:1.2,eyespot:1,pat:'rings',alt:.2,v:.05,mt:.5},
 j:{t:'Nuriya',s:'Rain-of-light moth',reg:'Louvre Abu Dhabi, Saadiyat',hab:'Shaded courtyards by the sea',when:'day',a:'#fff6d0',b:'#14161a',fx:'dust',gnd:'sky',
 x:'Nuriya’s wings are cut into a lace of stars, and when it rests in the sun the light falls through them in a spotted rain. Visitors under the great dome sometimes cannot tell which light is the building’s and which is the moth’s.',
 d:'Louvre Abu Dhabi, opened in 2017, sits under a vast lattice dome that scatters sunlight below in a “rain of light”.'}},
shabah:{g:'abu',hv:'saadiyat',at:[54.43,24.548],p:{plan:'crab',mode:'land',u:.03,c:0xf0e0c0,k:0xe0d0b0,g:0xffd0a0,R:.4,stalk:.5,pat:'none',v:.04,ah:1.1},
 j:{t:'Shabah',s:'Guard of the turtle dunes',reg:'Saadiyat beach',hab:'Dunes and beach',when:'night',a:'#ffd0a0',b:'#1e1a14',fx:'sand',gnd:'sand',
 x:'When the turtle hatchlings come out of the sand, Shabah runs ahead of them with its eyes lit, showing them the way to the sea and not to the lights of the town.',
 d:'Saadiyat beach is protected because hawksbill turtles nest in its dunes. At night, ghost crabs come out of their burrows along the shore.'}},
saqr:{g:'abu',hv:'saadiyat',at:[54.405,24.531],p:{plan:'bird',mode:'fly',u:.038,c:0x6a5a4a,k:0xd8c8a8,w:0x7a6a5a,g:0xffd07a,e:0x101010,R:.24,L:.85,span:1.6,bl:.45,bc:.7,pat:'spots',alt:.4,v:.18},
 j:{t:'Saqr',s:'The falcon of the feathered towers',reg:'Saadiyat Cultural District',hab:'High air over the islands',when:'day',a:'#ffd07a',b:'#1e160e',fx:'gold',gnd:'sky',tr:[0xffd07a,0xffffff,.4,40,0,.04],
 x:'Saqr nests on the tips of the tallest feathers of the museum, and once a year it drops one of its own into the courtyard. Whoever finds it is said to grow a little braver.',
 d:'Zayed National Museum on Saadiyat tells the story of Sheikh Zayed and the UAE. Its towers are shaped like a falcon’s wing feathers; falconry is a deeply rooted Emirati tradition.'}},
hisan:{g:'abu',hv:'yas',at:[54.6075,24.4836],p:{plan:'quad',mode:'land',u:.048,c:0xb81a1a,k:0x2a0a0a,g:0xffa040,e:0xffe060,L:1.4,H:.7,R:.32,hs:.26,sn:.7,mane:1,tail:'flame',tl:.6,tu:.2,pat:'stripes',v:.04,ah:2.2,gf:6},
 j:{t:'Hisan',s:'The horse that outran the wind',reg:'Yas Island',hab:'Open ground by the race tracks',when:'dusk',a:'#ffa040',b:'#2a0808',fx:'ember',gnd:'sand',tr:[0xffa040,0xff2a1a,.5,36,0,.04],
 x:'Hisan’s mane is a fire that the wind cannot put out, because it never catches up. It races the roller coasters on Yas at dusk, and it has never once been beaten.',
 d:'Formula Rossa at Ferrari World on Yas Island is one of the fastest roller coasters in the world, reaching 240 km/h in under five seconds.'}},
shabaka:{g:'abu',hv:'yas',at:[54.6035,24.4675],p:{plan:'jelly',mode:'fly',u:.045,c:0x9ad8ff,g:0x6af0ff,R:.55,n:10,tl:1.6,lattice:1,pat:'veins',alt:.35,v:.05},
 j:{t:'Shabaka',s:'The net of lights',reg:'Yas Marina',hab:'Above the marina',when:'night',a:'#6af0ff',b:'#061420',fx:'spark',gnd:'sky',
 x:'Shabaka is a bell of light wrapped in a net that changes colour as it breathes. It hangs over the marina on race nights, and when the cars roar past, its whole net flickers in reply.',
 d:'The hotel at Yas Marina straddles the race track under a curving gridshell of thousands of glass panels that light up in changing colours at night.'}},
hamour:{g:'abu',hv:'yas',at:[54.618,24.462],p:{plan:'fish',mode:'sea',u:.045,kind:'fish',c:0x8a6a4a,k:0xff8a3a,w:0x7a5a3a,g:0xffa040,e:0xffd040,L:1.3,R:.36,fy:1.1,bw:1.2,spots2:1,lure:1,pat:'none',v:.02,sub:.4,ah:.6},
 j:{t:'Hamour',s:'The lantern-grouper',reg:'The waters around Yas',hab:'Reefs and rocky seabed',when:'night',a:'#ffa040',b:'#1e140a',fx:'bubble',gnd:'sea',
 x:'Hamour hangs a lantern in front of its mouth and waits. Small fish come to see what the light is, and Hamour, who is patient and very polite, lets most of them go.',
 d:'Hamour, the orange-spotted grouper, is the Gulf’s best-loved fish. Groupers start life as females and some change to males as they grow older.'}},
siraj:{g:'abu',hv:'corniche',at:[54.335,24.475],p:{plan:'bip',mode:'land',u:.04,c:0x3a4a6a,k:0x2a3a5a,g:0xfff0a0,e:0xffe060,H:.55,R:.3,tall:1.3,hs:.25,hood:1,held:'lantern',cape:1,w:0x2a3a5a,pat:'none',v:.018,ah:2.6},
 j:{t:'Siraj',s:'The lamplighter of the Corniche',reg:'The Corniche, Abu Dhabi',hab:'Waterfront paths',when:'dusk',a:'#fff0a0',b:'#0e1220',fx:'spark',gnd:'sand',
 x:'Every dusk Siraj walks the whole length of the Corniche with its lantern, and the street lights come on one by one as it passes. It walks back at dawn to put them out, saying good morning to the joggers.',
 d:'The Corniche runs for about 8 km along Abu Dhabi’s waterfront, with beaches, gardens and cycle paths.'}},
haris:{g:'abu',hv:'corniche',at:[54.3549,24.4824],p:{plan:'bip',mode:'land',u:.05,c:0xd8c4a0,k:0xb8a07a,g:0xffd07a,e:0xffd07a,H:.55,R:.38,tall:1.2,hs:.3,rock:1,crown:'crystal',pat:'none',v:.008,ah:3},
 j:{t:'Haris',s:'The watchman of the old fort',reg:'Qasr Al Hosn, Abu Dhabi',hab:'Coral-stone walls',when:'night',a:'#ffd07a',b:'#1e1a10',fx:'dust',gnd:'sand',
 x:'Haris is made of the same coral stone as the old fort, and it stood guard over the island’s well long before the city grew up around it. It still walks the walls at night, and it knows everyone by their footsteps.',
 d:'Qasr Al Hosn is the oldest stone building in Abu Dhabi. Its watchtower was built in the 1760s to guard the island’s freshwater well.'}},
dhabi:{g:'abu',hv:'corniche',at:[54.356,24.487],p:{plan:'quad',mode:'land',u:.04,c:0xd8b07a,k:0xf4ecdc,g:0x8affe8,e:0x101010,L:1.2,H:.62,R:.26,hs:.22,sn:.6,horn:'curve',hl:.55,ears:'long',tail:'thin',tl:.3,tu:.3,pat:'belly',v:.025,ah:1.9},
 j:{t:'Dhabi',s:'The gazelle that found the water',reg:'Central Abu Dhabi',hab:'Parks and gardens',when:'dawn',a:'#8affe8',b:'#1e160a',fx:'drip',gnd:'sand',
 x:'Dhabi’s hooves leave little pools of light wherever it steps, and those pools never dry. If you follow its trail at dawn, it always ends at water.',
 d:'Abu Dhabi means “father of the gazelle”. Legend says hunters followed a gazelle to fresh water on the island in the 1760s and settled there.'}},
sajjada:{g:'abu',hv:'mosque',at:[54.4755,24.4125],p:{plan:'fish',mode:'fly',u:.045,kind:'ray',c:0x2a5a3a,k:0xc8a04a,w:0x3a6a4a,g:0xffd07a,e:0xffd07a,L:1.2,R:.32,fringe:1,pat:'veins',alt:.3,v:.06,ah:.5},
 j:{t:'Sajjada',s:'The carpet that flies by moonlight',reg:'Sheikh Zayed Grand Mosque',hab:'Above the courtyards',when:'night',a:'#ffd07a',b:'#0e1e14',fx:'gold',gnd:'sky',tr:[0xffd07a,0x2aff8a,.6,36,0,.04],
 x:'Sajjada is woven, not born, and its pattern changes with every knot it adds by night. It glides over the courtyards with its fringe trailing, and anyone who sees it is said to sleep well.',
 d:'The prayer hall of the Sheikh Zayed Grand Mosque is covered by one of the world’s largest hand-knotted carpets, made by about 1,200 artisans.'}},
inikas:{g:'abu',hv:'mosque',at:[54.4735,24.4145],p:{plan:'wisp',mode:'fly',u:.04,c:0xf4f8ff,k:0xd0dce8,g:0xa0c8ff,e:0x0c1424,R:.32,rings:2,tails:3,alt:.15,v:.04},
 j:{t:'In’ikas',s:'The reflection that came loose',reg:'The reflecting pools of the Grand Mosque',hab:'Still water',when:'night',a:'#a0c8ff',b:'#0a1020',fx:'moon',gnd:'sky',
 x:'In’ikas was the reflection of a lantern in the pools that one night floated up out of the water. It drifts above the pools now, and if you look down you see two of it.',
 d:'The Sheikh Zayed Grand Mosque is surrounded by reflecting pools lined with dark tiles, which mirror its white arcades and lit columns at night.'}},
dalfa:{g:'abu',hv:'corniche',at:[54.32,24.49],p:{plan:'fish',mode:'sea',u:.045,kind:'dolphin',c:0x8a9aaa,k:0xe8d8e0,w:0x7a8a9a,g:0xffb0d0,e:0x101010,L:1.5,R:.28,er:.12,pat:'belly',v:.04,sub:.3,ah:.6},
 j:{t:'Dalfa',s:'The pink-backed jumper',reg:'Off the Corniche',hab:'Shallow coastal water',when:'day',a:'#ffb0d0',b:'#14161c',fx:'foam',gnd:'sea',tr:[0xffb0d0,0x8af6ff,.6,36,0,.1],
 x:'Dalfa leaps beside boats just to see who is on them. The older it gets, the pinker its back becomes, and the oldest ones glow like coral in the evening light.',
 d:'Indo-Pacific humpback dolphins live in the shallow waters around Abu Dhabi. Older animals often turn pale or pinkish.'}},
makhrut:{g:'abu',hv:'saadiyat',at:[54.395,24.541],p:{plan:'serp',mode:'fly',u:.04,c:0xd8dce4,k:0xa0a8b4,g:0xffe0a0,e:0x2a2a30,R:.2,n:15,cones:1,pat:'rings',alt:.35,v:.06,ah:.6,amp:.3},
 j:{t:'Makhrut',s:'The cone-backed flyer',reg:'Saadiyat Cultural District',hab:'Above the museum cones by the sea',when:'dusk',a:'#ffe0a0',b:'#14161a',fx:'dust',gnd:'sky',
 x:'Makhrut collects cones the way magpies collect spoons, and wears them on its back. Each one catches a little wind, and on hot evenings it flies low over the island cooling the visitors below.',
 d:'The Guggenheim Abu Dhabi, designed by Frank Gehry, opened on Saadiyat on 11 December 2026. Its galleries cluster around giant cones inspired by traditional wind towers.'}},
dhalul:{g:'abu',hv:'corniche',at:[54.327,24.479],p:{plan:'quad',mode:'land',u:.05,c:0xc8a06a,k:0x8a6a4a,g:0xffe0a0,e:0x101010,L:1.4,H:.85,R:.3,hs:.24,sn:.7,nl:.75,nr:.85,hump:1,ears:'round',tail:'thin',tl:.4,tu:-.5,pat:'none',v:.02,ah:2.6,gf:3},
 j:{t:'Dhalul',s:'The patient one',reg:'The Heritage Village, Abu Dhabi',hab:'Sand tracks and old wells',when:'dusk',a:'#ffe0a0',b:'#2a1e10',fx:'sand',gnd:'sand',
 x:'Dhalul carries water nobody asked it to and gives it to anyone who looks thirsty. Its hump glows faintly with all the stars it has walked under, which is all of them.',
 d:'Arabian camels can go days without water in desert heat, then drink well over 100 litres in a few minutes. Their hump stores fat, not water.'}},
mamar:{g:'abu',hv:'mosque',at:[54.49,24.405],p:{plan:'serp',mode:'sea',u:.04,c:0x2a5a8a,k:0x1a3a5a,w:0x3a7aaa,g:0x8af6ff,e:0xffe060,R:.19,n:16,fins:1,frill:1,pat:'line',v:.025,ah:.5},
 j:{t:'Mamar',s:'Keeper of the crossing',reg:'Khor Al Maqta, Abu Dhabi',hab:'The channel around the island',when:'dawn',a:'#8af6ff',b:'#08142a',fx:'foam',gnd:'sea',tr:[0x8af6ff,0x2a4aff,.7,36,0,.15],
 x:'Mamar coils in the channel where the island meets the mainland, and in the old days it would only let travellers cross if they had something kind to say. It still lifts its frill to greet the morning traffic.',
 d:'Al Maqta Fort, about two centuries old, was built to guard the shallow crossing between Abu Dhabi island and the mainland.'}},
fanar:{g:'abu',hv:'abu',at:[54.39,24.50],p:{plan:'moth',mode:'fly',u:.04,c:0x2a3a5a,k:0x14182a,w:0x3a6aaa,g:0x8af6ff,e:0x8af6ff,span:1.2,eyespot:1,pat:'rings',alt:.3,v:.07},
 j:{t:'Fanar',s:'The moth of the lit towers',reg:'Al Maryah Island, Abu Dhabi',hab:'Glass towers and walkways',when:'night',a:'#8af6ff',b:'#0a1020',fx:'spark',gnd:'sky',
 x:'Fanar lands on the tallest lit windows late at night and reads what the people inside are working on. By morning it has flown away with their worries, which are, it turns out, its favourite food.',
 d:'Al Maryah Island is Abu Dhabi’s financial district, home to Abu Dhabi Global Market and a cluster of glass towers.'}},
dhubb:{g:'abu',hv:'abu',at:[54.56,24.41],p:{plan:'quad',mode:'land',u:.035,c:0xb8a060,k:0x6a5a3a,g:0xffb04a,e:0xffd040,L:1.3,H:.22,R:.3,hs:.25,lx:.95,nl:.05,nr:.2,sn:.4,back:'spines',bn:7,tail:'club',tl:.8,tr:.1,tu:0,pat:'dots',ga:.3,v:.01,ah:1},
 j:{t:'Dhubb',s:'The sun-drinker',reg:'The desert east of the city',hab:'Gravel plains',when:'day',a:'#ffb04a',b:'#1e1608',fx:'sand',gnd:'sand',
 x:'Dhubb lies on a stone all morning drinking the sun, and its spines go from grey to gold as it fills up. In the evening it lets the warmth out slowly so the desert does not get too cold.',
 d:'The spiny-tailed lizard, or dhub, lives in the UAE’s deserts. It eats plants, digs deep burrows and changes colour as it warms up in the sun.'}},
hayya:{g:'abu',hv:'abu',at:[54.30,24.43],p:{plan:'serp',mode:'sea',u:.035,c:0xe8d040,k:0x1a1a1a,w:0xe8d040,g:0x6affd0,e:0xffe060,R:.16,n:17,pat:'stripes',v:.03,ah:.5},
 j:{t:'Hayya',s:'The breath-holder',reg:'The sea west of Abu Dhabi',hab:'Warm open water',when:'day',a:'#6affd0',b:'#1a1806',fx:'bubble',gnd:'sea',
 x:'Hayya can hold its breath for an hour and uses the time to listen to the sea floor. When it surfaces, it tells the gulls everything it heard.',
 d:'Several kinds of sea snake live in the Gulf. They breathe air, can stay underwater for long periods and have paddle-shaped tails for swimming.'}},
ghars:{g:'abu',hv:'abu',at:[54.40,24.47],p:{plan:'bip',mode:'land',u:.05,c:0x5a4a30,k:0x5a8a3a,g:0xd8ff9a,e:0xffd060,H:.55,R:.32,tall:1.4,hs:.22,crown:'tree',held:'orb',pat:'veins',v:.01,ah:3.2,gf:2},
 j:{t:'Ghars',s:'The tree-planter',reg:'Abu Dhabi island',hab:'Parks and tree-lined avenues',when:'dawn',a:'#d8ff9a',b:'#141a0a',fx:'leaf',gnd:'moss',
 x:'Ghars carries a seed of light in its hand and plants it wherever the ground is bare. Most of the trees along the city’s avenues, they say, were Ghars’s idea first.',
 d:'Sheikh Zayed made greening the desert a lifelong aim. Millions of trees were planted across Abu Dhabi under his leadership.'}}};

/* a field-journal sigil for each new creature, drawn from its body plan */
const SIGS={
 quad:'M4 15c0-3 3-5 7-5h5c2 0 3-2 5-2-1 2-1 4-3 5v2M6 15v5M10 15v5M15 15v5M18 15v5M4 15c-1 0-2-1-2-2',
 frog:'M5 17c0-4 3-7 7-7s7 3 7 7M8 10a2 2 0 1 1 0-.1M16 10a2 2 0 1 1 0-.1M5 17l-2 3M19 17l2 3M9 17h6',
 horned:'M5 15c0-3 3-5 7-5h3c2 0 3-1 4-3M19 7c0-2 1-4 2-5M18 8c-1-2-1-4-2-5M6 15v5M10 15v5M15 15v5M18 15v5',
 trunk:'M4 14c0-4 3-6 8-6h3c3 0 4 2 4 5v3c0 2 1 3 2 3M6 14v6M10 14v6M15 14v6M14 9c-2-2-4-2-5 0',
 tree:'M12 3c-3 0-5 2-5 4s2 3 5 3 5-1 5-3-2-4-5-4zM12 10v4M5 15h14M6 15l-1 5M10 15v5M14 15v5M18 15l1 5',
 bip:'M12 3a3 3 0 1 1-.01 0zM12 9v6M7 11l5-2 5 2M12 15l-3 6M12 15l3 6',
 clock:'M12 2a4 4 0 1 1-.01 0zM12 4v2l1.5 1M12 10v5M7 12h10M12 15l-3 6M12 15l3 6',
 tower:'M9 2h6v7H9zM10 4h4M12 9v6M7 12h10M12 15l-3 6M12 15l3 6',
 lantern:'M10 3a2 2 0 1 1-.01 0zM10 7v8M6 10l4-2 6 3M16 11v3M15 14h2v3h-2zM10 15l-3 6M10 15l3 6',
 bird:'M2 12c4-4 7-4 10 0 3-4 6-4 10 0M12 12v4l-2 3M12 16l2 3',
 streamer:'M3 9c3-3 6-3 9 0 3-3 6-3 9 0M12 9v3M12 12c-1 3-3 6-6 9M12 12c1 3 3 6 6 9',
 owl:'M12 4c-4 0-6 3-6 7s2 8 6 8 6-4 6-8-2-7-6-7zM9 10a1.5 1.5 0 1 1-.01 0M15 10a1.5 1.5 0 1 1-.01 0M12 12l-1 2h2z',
 flamingo:'M14 3c-2 0-3 2-2 4s1 4-2 5c-3 1-5 3-3 5h6c2-1 2-3 0-4M10 17v5M13 17l1 5',
 serp:'M3 6c3-2 5 0 5 3s2 5 5 5 4-2 4-4 2-4 4-3M3 6l-1-2M21 7c0 4-2 10-8 12s-9-2-10-4',
 frond:'M3 18c4-1 6-4 7-8s4-6 8-6M6 16l-2-3M8 13l-3-2M10 10l-2-3M13 7l-1-3M8 16l3 1M10 13l3 1M12 10l3 0',
 fish:'M3 12c3-4 9-5 14-2l4-3v10l-4-3c-5 3-11 2-14-2zM7 11a1 1 0 1 1-.01 0',
 shark:'M2 13c4-3 10-4 15-2l5-4-1 6 1 6-5-4c-5 2-11 1-15-2zM11 9l2-5 2 6',
 turtle:'M12 6c-4 0-7 3-7 6s3 6 7 6 7-3 7-6-3-6-7-6zM12 6V3M5 9l-3-2M19 9l3-2M5 15l-3 2M19 15l3 2M9 9l3 3 3-3M9 15l3-3 3 3',
 whale:'M2 14c2-4 8-6 13-5 3 1 5 3 7 2-1 3-4 5-8 5-5 1-10 0-12-2zM19 9l2-4M19 9l-2-4',
 ray:'M12 5c-6 1-10 5-10 7 3 0 6 1 10 3 4-2 7-3 10-3 0-2-4-6-10-7zM12 15v7',
 seal:'M4 16c0-4 4-7 9-7 3 0 5 1 6-1 1 2 0 4-2 5l3 4H4zM18 9a1 1 0 1 1-.01 0M20 10l2-1M20 11h2',
 jelly:'M4 12c0-5 4-8 8-8s8 3 8 8zM6 12c0 3-1 6-1 9M9 12c0 3 1 6 0 9M12 12v9M15 12c0 3-1 6 0 9M18 12c0 3 1 6 1 9',
 octo:'M7 11c0-4 2-7 5-7s5 3 5 7c0 2-1 3-1 3M7 11c0 2 1 3 1 3M8 14c-2 2-4 3-6 3M10 14c0 3-1 5-3 7M14 14c0 3 1 5 3 7M16 14c2 2 4 3 6 3M10 9a1 1 0 1 1-.01 0M14 9a1 1 0 1 1-.01 0',
 crab:'M6 13c0-3 3-5 6-5s6 2 6 5-3 4-6 4-6-1-6-4zM6 11c-2-1-3-3-2-6 2 0 3 2 3 3M18 11c2-1 3-3 2-6-2 0-3 2-3 3M7 16l-3 3M9 17l-2 4M17 16l3 3M15 17l2 4',
 moth:'M12 6v13M12 8c-3-4-9-4-9 1s4 5 9 3M12 8c3-4 9-4 9 1s-4 5-9 3M12 12c-3 1-7 3-6 6 2 1 5-1 6-3M12 12c3 1 7 3 6 6-2 1-5-1-6-3M12 6l-2-3M12 6l2-3',
 dfly:'M12 4v17M12 7c-4-2-9-2-10 0 2 2 7 2 10 1M12 7c4-2 9-2 10 0-2 2-7 2-10 1M12 10c-4 0-8 1-9 3 3 1 7 0 9-2M12 10c4 0 8 1 9 3-3 1-7 0-9-2',
 wisp:'M12 4a5 5 0 1 1-.01 0zM12 14c-2 2-4 4-7 6M12 14v7M12 14c2 2 4 4 7 6',
 cloud:'M6 15a4 4 0 0 1 1-8 5 5 0 0 1 9-1 4 4 0 0 1 2 9zM8 15c0 2-1 4-2 5M12 15v5M16 15c0 2 1 4 2 5',
 beam:'M10 8a3 3 0 1 1 4 0v8h-4zM9 16h6M12 4V2M3 6l6 2M21 6l-6 2M3 10l6 0M21 10l-6 0',
 wheel:'M12 3a8 8 0 1 1-.01 0zM12 7a4 4 0 1 1-.01 0M12 3v4M12 15v4M4 11h4M16 11h4M12 19l-3 3M12 19l3 3'};
function sigOf(p){const P=p.plan;
 if(P=='quad')return p.frog?SIGS.frog:p.tree?SIGS.tree:p.trunk?SIGS.trunk:(p.horn||p.casque)?SIGS.horned:SIGS.quad;
 if(P=='bip')return p.head=='clock'?SIGS.clock:p.head=='tower'?SIGS.tower:p.held=='lantern'?SIGS.lantern:p.crown=='tree'?SIGS.tree:SIGS.bip;
 if(P=='bird')return p.face?SIGS.owl:p.neck>.5?SIGS.flamingo:p.tail=='streamer'?SIGS.streamer:SIGS.bird;
 if(P=='serp')return p.frond?SIGS.frond:SIGS.serp;
 if(P=='fish')return SIGS[{shark:'shark',turtle:'turtle',whale:'whale',ray:'ray',seal:'seal',dolphin:'whale'}[p.kind]]||SIGS.fish;
 if(P=='jelly')return p.oct?SIGS.octo:SIGS.jelly;
 if(P=='moth')return p.kind=='dfly'?SIGS.dfly:SIGS.moth;
 if(P=='wisp')return p.cloud?SIGS.cloud:p.beam?SIGS.beam:p.wheel?SIGS.wheel:SIGS.wisp;
 return SIGS[P]||SIGS.wisp}
const NEWAT={},HOME={};
for(const id in NEW){const n=NEW[id];SPEC[id]=genSpec(n.p);J[id]=Object.assign({sig:sigOf(n.p)},n.j);NEWAT[id]=n.at;HOME[id]=n.hv}

const HUNT={sey:['lodoice','granmoun','lalinn','sousouri','katonwar','rosgranit'],cape:['suikerbos','spheni','wingerdraak','kaapdokter','callosa','rooikat'],dxb:['shaheen','lulu','maha','zawbaa'],abu:['sulhafa','barq','qamariya','arous']};
for(const id in NEW)HUNT[NEW[id].g].push(id);
const REGN={sey:'Seychelles',cape:'Cape Town & Winelands',dxb:'Dubai',abu:'Abu Dhabi'};
{let n=0;for(const g in HUNT)for(const k of HUNT[g]){J[k].no=++n;J[k].grp=g}}
const META={};for(const k in SPEC)META[k]={t:J[k].t,s:J[k].s,x:J[k].x,d:J[k].d,zd:Math.max(.24,SPEC[k].u*(SPEC[k].mode=='fly'?5.5:6)),sea:SPEC[k].mode=='sea'?1:0,fly:SPEC[k].mode=='fly'?1:0};
F.HUNT=HUNT;F.J=J;F.HOME=HOME;F.REGN=REGN;
const WHEN={dawn:['At dawn','M3 18h18M6 18a6 6 0 0 1 12 0M12 6v3M5.6 10.6l1.6 1.4M18.4 10.6l-1.6 1.4M9 21h6'],dusk:['At dusk','M3 17h18M6 17a6 6 0 0 1 12 0M12 4v5M9.5 6.5 12 9l2.5-2.5M8 21h8'],night:['At night','M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z'],day:['By day','M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8']};
const xs=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const svg=(d,c='')=>`<svg class="${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;F.svg=svg;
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
F.figure=(nm,cv,opt={})=>{if(FG){cancelAnimationFrame(FG.raf);if(FG.key&&FG.key.shadow&&FG.key.shadow.map)FG.key.shadow.map.dispose();FG.sc.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)[].concat(o.material).forEach(m=>{if(m.map&&m.map!==GLOWT&&m.map!==STREAKT&&!WT.includes(m.map))m.map.dispose();if(m.alphaMap)m.alphaMap.dispose();m.dispose()})});FG.r.renderLists.dispose();FG.off();FG=null}if(!nm||!SPEC[nm]||!cv)return;
 /* one renderer per canvas for the page's lifetime: iOS Safari allows only a few WebGL contexts */
 let r=cv._fr;if(!r){try{r=cv._fr=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:true,preserveDrawingBuffer:true})}catch(e){if(cv.parentNode)cv.parentNode.hidden=true;return}}
 r.setPixelRatio(Math.min(2,devicePixelRatio||1));r.outputEncoding=T.sRGBEncoding;r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=.95;r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;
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
 const kd=e=>{if(e.key=='ArrowLeft'){az+=.3;e.preventDefault();e.stopPropagation()}else if(e.key=='ArrowRight'){az-=.3;e.preventDefault();e.stopPropagation()}};cv.addEventListener('keydown',kd);
 const loop=now=>{FG.raf=requestAnimationFrame(loop);if(document.hidden)return;const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;if(cv.width!==Math.round(w*r.getPixelRatio())){r.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}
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
 FG={r,c,cam,sc,key,raf:requestAnimationFrame(loop),off:()=>{cv.removeEventListener('pointerdown',down);cv.removeEventListener('pointermove',move);cv.removeEventListener('pointerup',up);cv.removeEventListener('pointercancel',up);cv.removeEventListener('keydown',kd)}}};

/* ---------- placing creatures by longitude and latitude (for areas such as Abu Dhabi) ---------- */
const GEO={sey:[55.625,-4.545],mahe:[55.465,-4.68],victoria:[55.452,-4.62],praslin:[55.722,-4.316],ladigue:[55.835,-4.355],
 city:[18.41,-33.932],capetown:[18.45,-34.08],winelands:[18.99,-33.84],capepoint:[18.485,-34.345],boulders:[18.448,-34.193],constantia:[18.425,-34.008],stellenbosch:[18.862,-33.937],franschhoek:[19.12,-33.905],
 dxb:[55.232,25.152],downtown:[55.279,25.207],marina:[55.135,25.1],creek:[55.303,25.256],
 abu:[54.46,24.46],corniche:[54.345,24.478],saadiyat:[54.412,24.538],yas:[54.603,24.472],mosque:[54.4746,24.4135]};
const AT={sulhafa:[54.4345,24.5545],barq:[54.6032,24.4672],qamariya:[54.4744,24.4128],arous:[54.352,24.486]};Object.assign(AT,NEWAT);
/* local equirectangular metres from the view centre (x east, z south), then to map units */
function geoXZ(lon,lat,c,k){return{x:(lon-c[0])*111320*Math.cos(c[1]*PI/180)*k,z:-(lat-c[1])*110574*k}}
/* ---------- public ---------- */
F.init=o=>{({T,root,scene,U,RAD}=o);V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);C=h=>new T.Color(h);MM=_m();G=new T.Group();root.add(G);FL=new T.PointLight(0xbfe8ff,0,3.5,1.6);root.add(FL);buildEnv();F.show(false)};
function disposeGroup(grp){const sharedM=new Set(Object.values(MM||{}));const seenG=new Set(),seenM=new Set();
 grp.traverse(o2=>{if(o2.geometry&&!seenG.has(o2.geometry)){seenG.add(o2.geometry);o2.geometry.dispose()}if(o2.isInstancedMesh&&o2.dispose)o2.dispose();
  if(o2.material){for(const m of [].concat(o2.material)){if(!m||sharedM.has(m)||seenM.has(m))continue;seenM.add(m);
   if(m.map&&m.map!==GLOWT&&m.map!==STREAKT&&!WT.includes(m.map))m.map.dispose();if(m.alphaMap)m.alphaMap.dispose();m.dispose()}}})}
F.setView=(grp,id,o)=>{if(U.uFanDesert)U.uFanDesert.value=grp=='dxb'||grp=='abu'?1:0;disposeGroup(G);crs=[];FL.intensity=0;G.clear();info=o;region=grp;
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
 if(ctr)for(const nm of HUNT[grp]||[]){const ll=AT[nm];if(!ll)continue;if(HOME[nm]&&HOME[nm]!=id&&!(o.S<=9000))continue;const p=geoXZ(ll[0],ll[1],ctr,o.k),d=Math.hypot(p.x,p.z);if(d>RAD*1.25)continue;const md=SPEC[nm].mode;
  if(md=='fly')S(nm,fc(p,Math.min(RAD*.22,.55)));else if(md=='sea')S(nm,d<RAD*.95?nearest(D.sea,p.x,p.z,.05):null);else S(nm,d<RAD*.95?nearest(D.land,p.x,p.z,.03):null)}
 try{flora()}catch(e){console.warn('flora',e)}
 }catch(e){console.warn('fantasy',e)}
 F.built=crs.length;F.ms=performance.now()-t0};
F.debug=()=>crs.map(c=>{c.obj.traverse(o=>{if(o.geometry)o.geometry.computeBoundingBox()});const b=new T.Box3().setFromObject(c.obj);return{n:c.name,c:b.getCenter(V()).toArray().map(v=>+v.toFixed(3)),s:b.getSize(V()).toArray().map(v=>+v.toFixed(3))}});
F.show=v=>{on=v;G.visible=ENV.visible=sky.visible=v;if(!v)FL.intensity=0};
F.tick=(t,dt,live,cam)=>{if(!on)return;if(F.hold!=null){t=F.hold;dt=1e-4}sky.position.copy(cam.position);G.visible=live;if(info)envTick(t);if(!live)return;for(let i=0;i<crs.length;i++){const c=crs[i];try{c.tick(t,dt)}catch(e){console.warn(e)}const m=FM[i];if(m&&m.cre==c.name){const a=c.obj.visible!==false?anchorOf(c):null;if(a){m.p[0]=a.x;m.p[1]=a.y+.05;m.p[2]=a.z}else{m.p[0]=m.p[1]=m.p[2]=1e4}}}};
})();
