/* Holo Atlas · the sun dial and the postcard.
   The Light button opens the dial: today's real path of the sun over the place, drawn as an arc. Drag along it to any
   time, play the 24 hours, or go back to Live. The postcard is a picture of the map without the controls, stamped
   with the place, its coordinates and the time shown. engine.js owns the clock and the light and calls init(). */
(()=>{'use strict';
const $=s=>document.querySelector(s),B=document.body,DAY=1440,NS='http://www.w3.org/2000/svg';
const D=window.SUNDIAL={init,open,close,sync,postcard,isOpen:()=>on};
let c=null,on=false,back=null,W=0,HT=0,key='',day=null,drag=null,was=false,busy=false,file=null,url='',postBack=null;
const P=$('#sunP'),arc=$('#sdA'),svg=arc.querySelector('svg'),play=$('#sdPlay'),live=$('#sdLive'),post=$('#postS'),pic=$('#postI');
const F={};
/* 12 or 24 hours, as the device is set */
const fmt=(ms,tz)=>{try{return (F[tz]||(F[tz]=new Intl.DateTimeFormat([],{hour:'numeric',minute:'2-digit',timeZone:tz}))).format(ms)}catch(e){return ''}};
D.time=()=>c?fmt(c.now(),c.place().tz):'';
const hex=h=>'#'+h.toString(16).padStart(6,'0'),el=(n,a,p)=>{const e=document.createElementNS(NS,n);for(const k in a)e.setAttribute(k,a[k]);p&&p.appendChild(e);return e};
/* height of the sun to height on the arc: the horizon sits low, so the day gets most of the room */
const Y=e=>{const h=HT*.66;return e>=0?h-e/90*(h-10):h-e/90*(HT-h-3)};
let knob,ghost;
function draw(){const p=c.place(),t0=c.midnight();W=arc.clientWidth;HT=arc.clientHeight;if(!W)return;
 const k=[p.id,t0,W,HT].join();if(k===key)return;key=k;day=SUN.day(t0,p.lat,p.lon);svg.setAttribute('viewBox',`0 0 ${W} ${HT}`);svg.textContent='';
 const g=el('linearGradient',{id:'sdG'},el('defs',{},svg));let d='';
 for(let i=0;i<=96;i++){const s=SUN.pos(t0+i*9e5,p.lat,p.lon);d+=(i?'L':'M')+(i/96*W).toFixed(1)+' '+Y(s.el).toFixed(1);if(i%2==0){const l=SUN.light(s.el);el('stop',{offset:(i/96).toFixed(4),'stop-color':hex(l.hor)},g)}}
 const hz=Y(0);el('rect',{width:W,height:HT,fill:'url(#sdG)',opacity:.42},svg);el('rect',{y:hz,width:W,height:HT-hz,fill:'#04070c',opacity:.5},svg);
 el('path',{d:`M0 ${hz}H${W}`,class:'hz'},svg);el('path',{d,class:'pa'},svg);
 const tick=(t,cl)=>{if(t==null)return;const x=(t-t0)/864e5*W;if(x<0||x>W)return;const o=el('text',{x:Math.max(26,Math.min(W-26,x)),y:HT-6,'text-anchor':'middle',class:cl},svg);o.textContent=fmt(t,p.tz)};
 tick(day.rise,'ti');tick(day.set,'ti');
 ghost=el('path',{class:'nw'},svg);knob=el('g',{class:'kn'},svg);el('circle',{r:15,class:'ha'},knob);el('circle',{r:8.5,class:'su'},knob)}
const minNow=ms=>(ms-c.midnight())/6e4;
function sync(){if(!c)return;const p=c.place(),ms=c.now(),s=SUN.pos(ms,p.lat,p.lon),lv=c.live();todBtn(p,ms,s,lv);if(!on)return;draw();if(!knob)return;
 const m=Math.max(0,Math.min(DAY,minNow(ms))),x=m/DAY*W;knob.setAttribute('transform',`translate(${Math.max(9,Math.min(W-9,x)).toFixed(1)} ${Y(s.el).toFixed(1)})`);knob.classList.toggle('dn',s.el<-.833);
 const nx=minNow(Date.now())/DAY*W;ghost.setAttribute('d',lv?'':`M${nx.toFixed(1)} 4V${HT-20}`);
 const t=fmt(ms,p.tz),e=Math.round(s.el),w=s.el<-.833?(s.el<-14?'Night':'Sun below the horizon'):e<1?'Sun on the horizon, '+SUN.bearing(s.az):`Sun ${e}° up in the ${SUN.bearing(s.az)}`;
 $('#sdT').textContent=t;$('#sdE').textContent=c.fanLive()?'Fantasy light. Drag to move the sun':w;arc.setAttribute('aria-valuenow',Math.floor(m));arc.setAttribute('aria-valuetext',t+', '+(c.fanLive()?'Fantasy light':w));
 live.setAttribute('aria-pressed',lv);const pl=c.playing();if(play.dataset.on!==String(+pl)){play.dataset.on=+pl;play.setAttribute('aria-label',pl?'Pause':'Play 24 hours')}}
let bk='';function todBtn(p,ms,s,lv){const b=$('#tod'),t=lv?'live':s.el>8?'day':s.el>-5?'sunset':'night',l=lv?'Live':fmt(ms,p.tz),k=t+l+on;if(k===bk)return;bk=k;b.dataset.t=t;b.classList.toggle('dial',!lv);b.setAttribute('aria-expanded',on);b.setAttribute('aria-label',`Light: ${lv?'live':l}. Sun dial`);$('#todL').textContent=lv?'Live light':l}
function open(){if(on||!c)return;on=true;back=document.activeElement;if(!back||back===B)back=$('#tod');P.classList.add('on');B.classList.add('dialing');P.removeAttribute('aria-hidden');key='';sync();room();arc.focus({preventScroll:true})}
function close(){if(!on)return;on=false;c.play(false);c.save();const f=P.contains(document.activeElement);P.classList.remove('on');P.setAttribute('aria-hidden','true');B.classList.remove('dialing');if(f&&back&&back.isConnected)back.focus({preventScroll:true});sync();room()}
/* names keep clear of the open dial: now, and once it has finished sliding */
function room(){if(!window._hud)return;_hud();setTimeout(_hud,450)}

function init(x){c=x;
 $('#tod').addEventListener('click',e=>{on?close():open();c.ping(520)});
 $('#sdX').addEventListener('click',close);
 play.addEventListener('click',()=>{c.play(!c.playing());c.ping(c.playing()?660:520);sync();c.save()});
 live.addEventListener('click',()=>{c.goLive();c.ping(600);sync()});
 $('#sdPic').addEventListener('click',postcard);$('#setPic').addEventListener('click',()=>{window._closeSet&&window._closeSet();postcard()});
 /* drag anywhere on the arc: the sun goes to the finger's time of day */
 const at=e=>{const r=arc.getBoundingClientRect();c.set(Math.max(0,Math.min(DAY-1,(e.clientX-r.left)/r.width*DAY)))};
 arc.addEventListener('pointerdown',e=>{if(e.button)return;drag=e.pointerId;try{arc.setPointerCapture(drag)}catch(_){}was=c.playing();c.play(false);at(e);e.preventDefault();arc.focus({preventScroll:true})});
 arc.addEventListener('pointermove',e=>{if(e.pointerId===drag)at(e)});
 const up=e=>{if(e.pointerId!==drag)return;drag=null;if(was)c.play(true);c.save()};arc.addEventListener('pointerup',up);arc.addEventListener('pointercancel',up);
 arc.addEventListener('keydown',e=>{const s={ArrowRight:10,ArrowUp:10,ArrowLeft:-10,ArrowDown:-10,PageUp:60,PageDown:-60}[e.key];let m=Math.floor(minNow(c.now())+.01);
  if(s)m=(m+s+DAY)%DAY;else if(e.key=='Home')m=0;else if(e.key=='End')m=DAY-1;else return;e.preventDefault();e.stopPropagation();c.play(false);c.set(m);c.save()});
 P.addEventListener('keydown',e=>{if(e.key=='Escape'){e.stopPropagation();close()}else if(/^Arrow/.test(e.key))e.stopPropagation()});/* on the dial's buttons the arrows must not turn to another place behind it */
 if(window.ResizeObserver)new ResizeObserver(()=>{if(on){key='';sync()}}).observe(arc);
 /* any other panel or card takes the screen: the dial steps away and the light stays where it was put */
 new MutationObserver(()=>{if(on&&(B.classList.contains('carded')||B.classList.contains('dimmed')||B.classList.contains('coaching')))close()}).observe(B,{attributes:true,attributeFilter:['class']});
 $('#postX').addEventListener('click',closePost);
 $('#postShare').addEventListener('click',async()=>{try{await navigator.share({files:[file],title:'Holo Atlas'})}catch(e){if(e&&e.name!='AbortError')say('Sharing did not work here. '+(app()?HOLD:'Save the picture instead.'))}});
 post.addEventListener('keydown',e=>{if(e.key=='Escape'){e.stopPropagation();closePost()}});
 sync()}

/* ---------- postcard ---------- */
/* opened from the iPhone's home screen there is no browser around the page, and a download can leave the person on a bare
   file with no way back: there the share sheet saves the picture, or a long press on it */
const app=()=>navigator.standalone===true,HOLD='Press and hold the picture to save it.';
const say=t=>{$('#postN').textContent=t||''};
function closePost(){if(!post.classList.contains('on'))return;post.classList.remove('on');if(postBack&&postBack.isConnected&&postBack.offsetParent!==null)postBack.focus({preventScroll:true});postBack=null}
D.closePost=closePost;
const deg=(v,a,b)=>Math.abs(v).toFixed(3)+'° '+(v<0?b:a);
/* the largest size up to s at which the words fit in w */
const fit=(g,t,w,s,f)=>{do{g.font=f(s);if(g.measureText(t).width<=w)break;s-=2}while(s>18);return s};
function stamp(g,x,y,w,h,p,ms){const s=SUN.pos(ms,p.lat,p.lon),l=c.fanLive()?SUN.light(30,true):SUN.light(s.el,c.fan()),m=9,n=Math.round(w/22),q=Math.round(h/22);
 g.save();g.translate(x+w/2,y+h/2);g.rotate(.035);g.translate(-w/2,-h/2);g.shadowColor='rgba(0,0,0,.35)';g.shadowBlur=18;g.shadowOffsetY=5;
 g.beginPath();g.moveTo(0,0);const r=w/n/3.4,ry=h/q/3.4;/* perforated edge */
 for(let i=0;i<n;i++)g.arc((i+.5)*w/n,0,r,Math.PI,0,true);g.lineTo(w,0);for(let i=0;i<q;i++)g.arc(w,(i+.5)*h/q,ry,-Math.PI/2,Math.PI/2,true);g.lineTo(w,h);
 for(let i=n-1;i>=0;i--)g.arc((i+.5)*w/n,h,r,0,Math.PI,true);g.lineTo(0,h);for(let i=q-1;i>=0;i--)g.arc(0,(i+.5)*h/q,ry,Math.PI/2,-Math.PI/2,true);g.closePath();
 g.fillStyle='#fbf8f1';g.fill();g.shadowColor='transparent';
 const X=m+7,V=m+7,ww=w-2*X,hh=h-2*V-30,hz=V+hh*.68;g.beginPath();g.rect(X,V,ww,hh);g.clip();
 const k=g.createLinearGradient(0,V,0,hz);k.addColorStop(0,hex(l.top));k.addColorStop(1,hex(l.hor));g.fillStyle=k;g.fillRect(X,V,ww,hh);
 /* today's arc, with the sun where it stood */
 const t0=c.midnight(),yy=e=>e>=0?hz-e/90*hh*.58:hz-e/90*hh*.28,xx=t=>X+(t-t0)/864e5*ww;g.beginPath();for(let i=0;i<=48;i++){const t=t0+i*18e5;g.lineTo(xx(t),yy(SUN.pos(t,p.lat,p.lon).el))}g.strokeStyle='rgba(255,255,255,.6)';g.lineWidth=2;g.stroke();
 g.fillStyle=hex(l.g);g.globalAlpha=.82;g.fillRect(X,hz,ww,hh);g.globalAlpha=1;
 g.beginPath();g.arc(xx(ms),yy(s.el),9,0,7);g.fillStyle=s.el<-.833?'#aebcff':'#fff1c4';g.fill();g.restore();
 g.save();g.translate(x+w/2,y+h/2);g.rotate(.035);g.fillStyle='#22303a';g.textAlign='center';g.font='600 17px Inter,sans-serif';g.fillText(fmt(ms,p.tz),0,h/2-17);g.restore()}
async function postcard(){if(!c||busy||post.classList.contains('on'))return;busy=true;try{await make(document.activeElement)}catch(e){console.warn(e);c.toast('The postcard could not be made here')}finally{busy=false}}
async function make(from){let o;try{o=c.capture()}catch(e){console.warn(e)}if(!o){c.toast('The postcard could not be made here');return}
 const p=c.place(),ms=c.now(),M=36,S=o.width,H=o.height,cap=172,k=document.createElement('canvas');k.width=S+2*M;k.height=H+M+cap;const g=k.getContext('2d');
 try{await Promise.all([document.fonts.load('500 60px "Cormorant Garamond"','Aé'),document.fonts.load('600 20px Inter','A1')])}catch(_){}
 g.fillStyle='#fbf8f1';g.fillRect(0,0,k.width,k.height);g.drawImage(o,M,M);o.width=o.height=0;/* give the memory back at once */
 stamp(g,M+S-190,M+26,164,204,p,ms);
 const y=M+H,date=new Intl.DateTimeFormat([],{day:'numeric',month:'long',year:'numeric',timeZone:p.tz}).format(ms);
 g.textBaseline='alphabetic';g.fillStyle='#1b2830';const s=fit(g,p.name,S*.62,62,q=>`500 ${q}px "Cormorant Garamond",Georgia,serif`);g.fillText(p.name,M,y+40+s*.55);
 g.fillStyle='#4d5f69';g.font='500 22px Inter,sans-serif';g.fillText(deg(p.lat,'N','S')+'   '+deg(p.lon,'E','W'),M,y+114);
 g.textAlign='right';g.fillStyle='#1b2830';g.font='600 26px Inter,sans-serif';g.fillText(fmt(ms,p.tz),M+S,y+62);g.fillStyle='#4d5f69';g.font='500 20px Inter,sans-serif';g.fillText(date,M+S,y+92);
 g.fillStyle='#84929a';g.font='500 14px Inter,sans-serif';g.fillText('Holo Atlas',M+S,y+148);g.textAlign='left';
 /* the map's sources ask to be named wherever a picture of it goes */
 const cr=c.credit();fit(g,cr,S*.8,14,q=>`500 ${q}px Inter,sans-serif`);g.fillText(cr,M,y+148);
 const b=await new Promise(r=>k.toBlob(r,'image/jpeg',.92)),kw=k.width,kh=k.height;k.width=k.height=0;if(!b){c.toast('The postcard could not be made here');return}
 const hm=new Date(ms+SUN.offset(p.tz,ms)).toISOString().slice(11,16).replace(':','');file=new File([b],`holo-atlas-${p.id}-${hm}.jpg`,{type:'image/jpeg'});
 if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(b);pic.src=url;pic.width=kw;pic.height=kh;pic.alt=`Postcard of ${p.name}, ${fmt(ms,p.tz)}, ${date}`;const a=$('#postSave');a.href=url;a.download=file.name;
 let sh=false;try{sh=!!(navigator.share&&navigator.canShare&&navigator.canShare({files:[file]}))}catch(_){}const ap=app();$('#postShare').hidden=!sh;$('#postShare').textContent=ap?'Save or share':'Share';a.hidden=ap;say(ap&&!sh?HOLD:'');
 postBack=from;if(P.contains(postBack))postBack=$('#tod');post.classList.add('on');const to=sh?$('#postShare'):ap?$('#postX'):a,go=n=>{if(!post.classList.contains('on'))return;to.focus({preventScroll:true});if(document.activeElement!==to&&n)setTimeout(go,80,n-1)};setTimeout(go,40,12);/* the sheet can take a moment to become visible on a busy phone */c.ping(760)}
})();
