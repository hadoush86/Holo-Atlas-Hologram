/* Face tracking for Hologram mode: front camera -> MediaPipe face detector (both eyes) -> eye position.
   Output (read by holo.js):
     FT.ax, FT.ay  tangent of the eye's angle from the screen's centre line, horizontally and vertically
                   (relative to where the face was when tracking started or Recenter was pressed)
     FT.mm         eye distance in mm, from the pixel gap between the eyes (63 mm average IPD)
   Absolute: there is no slow drift back to the centre, so the effect does not fade while you hold still.
   Works wherever the browser allows the camera (e.g. Safari over HTTPS). The Claude viewer refuses the camera. */
(function(){
const FT=window.FaceTrack={live:false,state:'off',x:0,y:0,z:1,ax:0,ay:0,last:0,label:'',devs:[],di:-1,err:'',
 ipd:63,fov:64,kd:1,mm:0,mm0:0};
/* One Euro filter: strong smoothing when still, low lag when moving */
function OE(mc,beta,dc){let x=null,dx=0,t=0;const al=(c,dt)=>{const r=2*Math.PI*c*dt;return r/(r+1)};
 return (v,now)=>{if(x===null){x=v;t=now;return v}const dt=Math.max(1e-3,(now-t)/1000);t=now;const d=(v-x)/dt;dx+=al(dc,dt)*(d-dx);const c=mc+beta*Math.abs(dx);x+=al(c,dt)*(v-x);return x}}
let fx,fy,fs;
let det=null,vid=null,stream=null,raf=0,lastTs=-1,lastRun=0,cv=null,cx=null;
/* calibration: the centre is the average of the first frames after start / Recenter */
let cal=[],c0=null;const CALN=10;
const base=new URL('face/',location.href).href;
const CDN='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/',MODEL='https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite';
async function loadFrom(root,wasm,model){const m=await import(root+'vision_bundle.mjs');const fs=await m.FilesetResolver.forVisionTasks(wasm);
 const mk=d=>m.FaceDetector.createFromOptions(fs,{baseOptions:{modelAssetPath:model,delegate:d},runningMode:'VIDEO',minDetectionConfidence:.5});
 try{return await mk('GPU')}catch(e){return await mk('CPU')}}
async function loadDet(){if(det)return det;
 try{det=await loadFrom(base,base+'wasm',base+'bf.tflite')}catch(e){det=await loadFrom(CDN,CDN+'wasm',MODEL)}return det}
function mkVid(){
 /* iOS Safari only decodes frames reliably for a video that is in the page, so keep a 2 px invisible one */
 vid=document.createElement('video');vid.muted=true;vid.playsInline=true;vid.autoplay=true;
 ['playsinline','muted','autoplay'].forEach(a=>vid.setAttribute(a,''));
 vid.style.cssText='position:fixed;left:0;top:0;width:2px;height:2px;opacity:.01;pointer-events:none;z-index:-5';
 document.body.appendChild(vid)}
async function openCam(id){
 if(stream)stream.getTracks().forEach(t=>t.stop());
 const v={width:{ideal:640},height:{ideal:480},frameRate:{ideal:30}};if(id)v.deviceId={exact:id};else v.facingMode='user';
 stream=await navigator.mediaDevices.getUserMedia({video:v,audio:false});
 if(!vid)mkVid();
 vid.srcObject=stream;try{await vid.play()}catch(e){}
 const tr=stream.getVideoTracks()[0];FT.label=tr&&tr.label||'Camera';
 try{FT.devs=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind=='videoinput');const s=tr.getSettings&&tr.getSettings().deviceId;FT.di=Math.max(0,FT.devs.findIndex(d=>d.deviceId==s))}catch(e){}
 FT.reset();return vid}
function loop(){raf=requestAnimationFrame(loop);if(!vid||vid.readyState<2||!det)return;const now=performance.now();
 if(now-lastRun<45)return;                                     /* about 20 detections a second: leaves the GPU to the map */
 if(vid.currentTime===lastTs)return;lastTs=vid.currentTime;lastRun=now;let r;try{r=det.detectForVideo(vid,now)}catch(e){return}
 const d=r&&r.detections&&r.detections[0];if(!d||!d.keypoints||d.keypoints.length<2){if(now-FT.last>700)FT.state='search';draw(null);return}
 const a=d.keypoints[0],b=d.keypoints[1],vw=vid.videoWidth||4,vh=vid.videoHeight||3;
 const mx=fx((a.x+b.x)/2,now),my=fy((a.y+b.y)/2,now),sp=fs(Math.hypot(a.x-b.x,(a.y-b.y)*vh/vw),now);
 const tL=Math.tan(FT.fov*Math.PI/360),tH=vw>=vh?tL:tL*vw/vh,tV=tH*vh/vw;
 /* image position -> tangent of the angle from the camera axis (the raw front-camera image is not mirrored:
    moving to your right moves your face to the left of the image) */
 const ax=-(mx-.5)*2*tH,ay=-(my-.5)*2*tV;
 if(!c0){cal.push([ax,ay]);if(cal.length>=CALN){c0=[0,0];cal.forEach(p=>{c0[0]+=p[0]/cal.length;c0[1]+=p[1]/cal.length})}}
 FT.mm0=FT.ipd/Math.max(1e-4,sp*2*tH);FT.mm=FT.mm0*FT.kd;
 FT.ax=c0?ax-c0[0]:0;FT.ay=c0?ay-c0[1]:0;FT.x=FT.ax/.35;FT.y=FT.ay/.35;FT.z=1;FT.raw={x:mx,y:my,s:sp};FT.last=now;
 FT.state=c0?'tracking':'calibrating';draw({mx,my,sp})}
function draw(f){if(!cx||!vid)return;const w=cv.width,h=cv.height;cx.save();cx.translate(w,0);cx.scale(-1,1);cx.drawImage(vid,0,0,w,h);cx.restore();
 if(f){cx.fillStyle='#7fe9ff';cx.shadowColor='#7fe9ff';cx.shadowBlur=8;cx.beginPath();cx.arc((1-f.mx)*w,f.my*h,4,0,7);cx.fill();cx.shadowBlur=0}}
FT.attach=c=>{cv=c;cx=c?c.getContext('2d'):null};
FT.ok=()=>FT.live&&FT.state=='tracking'&&performance.now()-FT.last<700;
FT.start=async function(id){FT.err='';
 if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){FT.state='nocam';FT.err='NoCameraAPI';return false}
 FT.state='asking';
 try{await openCam(id)}catch(e){FT.state='denied';FT.err=e&&e.name||'Error';return false}
 FT.state='loading';
 try{await loadDet()}catch(e){FT.state='failed';FT.err='Model: '+(e&&e.message||e);FT.stop();return false}
 FT.live=true;FT.state='search';cancelAnimationFrame(raf);loop();return true};
FT.next=async function(){if(!FT.devs.length)return false;const i=(FT.di+1)%FT.devs.length;try{await openCam(FT.devs[i].deviceId);FT.di=i;return true}catch(e){return false}};
FT.stop=function(){cancelAnimationFrame(raf);if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;FT.live=false;FT.state='off';if(vid)vid.srcObject=null};
FT.recenter=()=>{cal=[];c0=null};
FT.reset=()=>{fx=OE(1.2,6,1);fy=OE(1.2,6,1);fs=OE(.8,2,1);FT.recenter();FT.ax=FT.ay=0};
FT.reset();
})();
