/* Holo Atlas · Travel Passport with backup.
   A private passport saved only on this device: stamp landmarks visited, save dream trips, keep plain-text notes
   (up to 500 characters), and back up or restore via a JSON file or a copyable UTF-8 code.
   No accounts, no tracking, no network calls, no Cache Storage, and nothing placed in the web address. */
(()=>{'use strict';
const KEY='atlas-passport',RAW_KEY='atlas-passport-raw',VER=1,MAX_BYTES=1048576,MAX_NOTE=500;
const $=s=>document.querySelector(s);
const newMap=()=>Object.create(null);
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const setProp=(o,k,v)=>Object.defineProperty(o,k,{value:v,enumerable:true,writable:true,configurable:true});
const isObj=o=>!!o&&typeof o=='object'&&!Array.isArray(o)&&(Object.getPrototypeOf(o)===Object.prototype||Object.getPrototypeOf(o)===null);
const pad2=n=>String(n).padStart(2,'0');
const localYmd=(d=new Date())=>d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate());
const isIso=s=>typeof s=='string'&&s.length>=10&&s.length<=40&&!Number.isNaN(Date.parse(s));
function validYmd(s){
 if(typeof s!='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;
 const p=s.split('-').map(Number),y=p[0],m=p[1],d=p[2];
 if(y<1900)return false;
 const dt=new Date(Date.UTC(y,m-1,d));
 return dt.getUTCFullYear()===y&&dt.getUTCMonth()===m-1&&dt.getUTCDate()===d;
}
function fmtDate(ymd){
 if(!validYmd(ymd))return '';
 const p=ymd.split('-').map(Number),dt=new Date(p[0],p[1]-1,p[2]);
 try{return new Intl.DateTimeFormat([],{day:'numeric',month:'short',year:'numeric'}).format(dt)}catch(_){return ymd}
}
function fmtStamp(iso){
 if(!isIso(iso))return '';
 try{return new Intl.DateTimeFormat([],{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(iso))}catch(_){return iso}
}
function mkEl(tag,cls,txt){
 const e=document.createElement(tag);
 if(cls)e.className=cls;
 if(txt!==undefined)e.textContent=txt;
 return e;
}
function cloneEntry(e){
 return{visited:e.visited,date:e.date,dream:e.dream,note:e.note,view:e.view,lon:e.lon,lat:e.lat,updated:e.updated};
}
function cloneEntries(src){
 const out=newMap();
 for(const k of Object.keys(src))setProp(out,k,cloneEntry(src[k]));
 return out;
}
function emptyData(){return{v:VER,updated:null,lastBackup:null,entries:newMap()}}
function sameContent(a,b){
 return a.visited===b.visited&&a.date===b.date&&a.dream===b.dream&&a.note===b.note;
}

/* ---------- CRC-32 & UTF-8 safe base64url ---------- */
const CRC_T=(()=>{const t=new Uint32Array(256);for(let i=0;i<256;i++){let c=i;for(let j=0;j<8;j++)c=(c&1)?(0xedb88320^(c>>>1)):(c>>>1);t[i]=c>>>0}return t})();
function crc32(bytes){
 let c=0xffffffff;
 for(let i=0;i<bytes.length;i++)c=CRC_T[(c^bytes[i])&255]^(c>>>8);
 return ((c^0xffffffff)>>>0).toString(16).padStart(8,'0');
}
const ENC=new TextEncoder(),DEC=new TextDecoder('utf-8',{fatal:true});
function bytesToB64u(bytes){
 let bin='';const step=8192;
 for(let i=0;i<bytes.length;i+=step){
  bin+=String.fromCharCode.apply(null,bytes.subarray(i,Math.min(i+step,bytes.length)));
 }
 return btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function b64uToBytes(str){
 if(!str||!/^[A-Za-z0-9_-]+$/.test(str)||str.length%4===1)return null;
 let s=str.replace(/-/g,'+').replace(/_/g,'/');
 while(s.length%4)s+='=';
 try{
  const bin=atob(s),out=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i);
  return out;
 }catch(_){return null}
}
function encodeCode(payload){
 const bytes=ENC.encode(JSON.stringify(payload));
 return 'HOLO'+VER+':'+bytesToB64u(bytes)+':'+crc32(bytes);
}

/* ---------- strict entry & backup validation ---------- */
function validateEntry(title,e){
 if(typeof title!='string'||title.length<1||title.length>200||/[\x00-\x1f]/.test(title))return{ok:false,reason:'invalid place name'};
 if(!isObj(e))return{ok:false,reason:'entry is not an object'};
 if(typeof e.visited!='boolean')return{ok:false,reason:'invalid visited flag'};
 if(typeof e.dream!='boolean')return{ok:false,reason:'invalid dream flag'};
 if(typeof e.date!='string'||(e.date!==''&&!validYmd(e.date)))return{ok:false,reason:'invalid date'};
 if(!e.visited&&e.date!=='')return{ok:false,reason:'date without visited stamp'};
 if(typeof e.note!='string')return{ok:false,reason:'invalid note'};
 if(e.note.length>MAX_NOTE)return{ok:false,reason:'note is longer than '+MAX_NOTE+' characters'};
 if(!(e.view===null||(typeof e.view=='string'&&e.view.length<=60)))return{ok:false,reason:'invalid map id'};
 if(!(e.lon===null||(typeof e.lon=='number'&&Number.isFinite(e.lon)&&e.lon>=-180&&e.lon<=180)))return{ok:false,reason:'invalid longitude'};
 if(!(e.lat===null||(typeof e.lat=='number'&&Number.isFinite(e.lat)&&e.lat>=-90&&e.lat<=90)))return{ok:false,reason:'invalid latitude'};
 if(!isIso(e.updated))return{ok:false,reason:'invalid timestamp'};
 if(!e.visited&&!e.dream&&e.note.length===0)return{ok:false,reason:'empty entry'};
 return{ok:true,entry:{visited:e.visited,date:e.date,dream:e.dream,note:e.note,view:e.view,lon:e.lon,lat:e.lat,updated:e.updated}};
}
function validateBackupObj(obj){
 if(!isObj(obj))return{ok:false,error:'This backup format is not recognised. Nothing was changed.'};
 if(typeof obj.v=='number'&&obj.v>VER)return{ok:false,error:'This backup was made by a newer version of Holo Atlas. Nothing was changed.'};
 if(obj.v!==VER||!isObj(obj.entries))return{ok:false,error:'This backup format is not recognised. Nothing was changed.'};
 const good=newMap(),bad=[],keys=Object.keys(obj.entries);
 for(const k of keys){
  const r=validateEntry(k,obj.entries[k]);
  if(r.ok)setProp(good,k,r.entry);
  else bad.push({title:k,reason:r.reason});
 }
 if(!Object.keys(good).length&&bad.length)return{ok:false,error:'All '+bad.length+' entries in this backup are invalid ('+bad[0].reason+'). Nothing was changed.'};
 return{ok:true,good,bad};
}
function parseBackupText(text){
 if(typeof text!='string')return{ok:false,error:'No backup data found. Nothing was changed.'};
 if(ENC.encode(text).length>MAX_BYTES)return{ok:false,error:'This backup is larger than the 1 MB limit. Nothing was changed.'};
 const trimmed=text.trim();
 if(!trimmed)return{ok:false,error:'No backup data found. Nothing was changed.'};
 const compact=trimmed.replace(/\s+/g,'');
 if(/^HOLO/i.test(compact)){
  const vm=compact.match(/^HOLO(\d+):/i);
  if(vm&&Number(vm[1])>VER)return{ok:false,error:'This backup was made by a newer version of Holo Atlas. Nothing was changed.'};
  const m=compact.match(/^HOLO1:([A-Za-z0-9_-]+):([0-9a-fA-F]{8})$/i);
  if(!m)return{ok:false,error:'This backup code is damaged or cut off. Nothing was changed.'};
  const bytes=b64uToBytes(m[1]);
  if(!bytes)return{ok:false,error:'This backup code is damaged or cut off. Nothing was changed.'};
  if(crc32(bytes)!==m[2].toLowerCase())return{ok:false,error:'This backup code is damaged or cut off (checksum failed). Nothing was changed.'};
  let parsed;
  try{parsed=JSON.parse(DEC.decode(bytes))}catch(_){return{ok:false,error:'This backup code is damaged or unreadable. Nothing was changed.'}}
  return validateBackupObj(parsed);
 }
 let parsed;
 try{parsed=JSON.parse(trimmed)}catch(_){return{ok:false,error:'This backup file is damaged or not a valid passport backup. Nothing was changed.'}}
 return validateBackupObj(parsed);
}

/* ---------- storage ---------- */
function readStore(){
 let raw;
 try{raw=localStorage.getItem(KEY)}catch(_){return{ok:false,reason:'blocked',raw:null,partial:null,badCount:0}}
 if(raw===null)return{ok:true,data:emptyData()};
 if(raw==='')return{ok:false,reason:'corrupt',raw,partial:null,badCount:0};
 let p;
 try{p=JSON.parse(raw)}catch(_){return{ok:false,reason:'corrupt',raw,partial:null,badCount:0}}
 if(!isObj(p))return{ok:false,reason:'corrupt',raw,partial:null,badCount:0};
 if(typeof p.v=='number'&&p.v>VER)return{ok:false,reason:'newer',raw,partial:null,badCount:0};
 if(p.v!==VER||!isObj(p.entries))return{ok:false,reason:'corrupt',raw,partial:null,badCount:0};
 const badUpd=p.updated!==null&&p.updated!==undefined&&!isIso(p.updated);
 const badBak=p.lastBackup!==null&&p.lastBackup!==undefined&&!isIso(p.lastBackup);
 const entries=newMap();
 let goodCount=0,badCount=0;
 for(const k of Object.keys(p.entries)){
  const r=validateEntry(k,p.entries[k]);
  if(r.ok){setProp(entries,k,r.entry);goodCount++}
  else badCount++;
 }
 const data={v:VER,updated:(!badUpd&&p.updated)||null,lastBackup:(!badBak&&p.lastBackup)||null,entries};
 if(badUpd||badBak||badCount>0){
  return{ok:false,reason:'corrupt',raw,partial:goodCount>0?data:null,badCount};
 }
 return{ok:true,data};
}
function verifyRawCopy(raw){
 if(raw===null)return false;
 try{return localStorage.getItem(RAW_KEY)===raw}catch(_){return false}
}
function quarantine(raw,reason){
 if(raw===null||(reason!=='corrupt'&&reason!=='newer'))return false;
 try{
  if(localStorage.getItem(RAW_KEY)!==raw)localStorage.setItem(RAW_KEY,raw);
  return localStorage.getItem(RAW_KEY)===raw;
 }catch(_){return false}
}
function lockMsg(r){
 const kind=r||lockState;
 if(kind==='blocked')return'Browser storage is unavailable here, so the passport cannot be read or saved.';
 if(kind==='newer'){
  return'Your saved passport was made by a newer version of Holo Atlas. It was left untouched'
   +(rawCopyOk?' and copied to '+RAW_KEY+'.':', but copying it to '+RAW_KEY+' failed.');
 }
 const lead=lockBadCount>0&&Object.keys(state.entries).length>0
  ?(lockBadCount+' saved '+(lockBadCount===1?'entry':'entries')+' could not be read. Valid entries are shown read-only below. ')
  :'Your saved passport could not be read. ';
 return lead+'It was left untouched'
  +(rawCopyOk?' and copied to '+RAW_KEY+'.':', but copying it to '+RAW_KEY+' failed.');
}

/* ---------- runtime state ---------- */
let api=null,state=emptyData(),lockState=null,lockRaw=null,lockBadCount=0,rawCopyOk=false;
let writeErr='',persisted=false,noteDirty=false;
let activeMark=null,noteOpen=false,lastKnownNote='',editBlurT=0;
let tab='journal',filter='all',pendingRestore=null,undoSnap=null,restOpen=false;
let dlUrl='',rawDlUrl='',pendingDlPayload=null,codeMode='backup';
const viewCountry=newMap(),countryOrder=[],knownViews=new Set();
const isStandalone=()=>navigator.standalone===true;

function focusEl(el){
 if(!el||!el.isConnected||el.disabled||el.hidden||el.offsetParent===null)return false;
 try{el.focus({preventScroll:true});return document.activeElement===el}catch(_){return false}
}
function focusRestoreBtn(){
 return focusEl($('#passRestFile'))||focusEl($('#passRestToggle'))||focusEl($('#tabPass'))||focusEl($('#jourX'));
}
function setTextIfChanged(el,txt){
 if(el&&el.textContent!==txt)el.textContent=txt;
}
function setNoteStat(txt,isErr){
 const stat=$('#cpStat');
 if(!stat)return;
 setTextIfChanged(stat,txt||'');
 stat.classList.toggle('err',!!isErr);
}

function indexAtlas(){
 const A=(api&&api.atlas)||window.ATLAS||{};
 (A.views||[]).forEach(v=>knownViews.add(v.id));
 (A.countries||[]).forEach(c=>{
  countryOrder.push({id:c.id,name:c.name});
  (c.cities||[]).forEach(t=>{
   const vids=[t.ov,...(t.views||[])];
   vids.forEach(vid=>{if(vid)setProp(viewCountry,vid,{id:c.id,name:c.name,city:t.name})});
  });
 });
}
function isKnownLandmark(title,viewId){
 if(!viewId||!knownViews.has(viewId))return false;
 const A=(api&&api.atlas)||window.ATLAS||{};
 if(A.info&&has(A.info,title))return true;
 if(A.desc&&has(A.desc,title))return true;
 if(api&&api.cur&&api.cur()===viewId&&api.marks){
  return api.marks().some(m=>!m.cre&&m.t===title);
 }
 return false;
}
function makePayload(){
 const updMs=state.updated?Date.parse(state.updated):0;
 const exp=new Date(Math.max(Date.now(),Number.isFinite(updMs)?updMs:0)).toISOString();
 return{app:'holo-atlas-passport',v:VER,exported:exp,entries:cloneEntries(state.entries)};
}
function applyReadFailure(res){
 lockState=res.reason;
 lockRaw=res.raw;
 lockBadCount=res.badCount||0;
 rawCopyOk=quarantine(res.raw,res.reason);
 state=res.partial||emptyData();
}
function loadFromStore(){
 const res=readStore();
 if(res.ok){
  state=res.data;lockState=null;lockRaw=null;lockBadCount=0;rawCopyOk=false;
  if(Object.keys(state.entries).length>0)persisted=true;
 }else{
  applyReadFailure(res);
 }
 return res.ok;
}
function askPersist(){
 if(persisted)return;
 persisted=true;
 try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist().catch(()=>{})}catch(_){}
}
function mutate(fn,opts){
 const fresh=readStore();
 if(!fresh.ok){
  applyReadFailure(fresh);
  const msg=lockMsg(fresh.reason);
  writeErr=msg;
  renderCard();renderPass();
  api&&api.toast&&api.toast('Passport is locked to protect your saved data',3400);
  api&&api.announce&&api.announce(msg);
  return{ok:false,reason:fresh.reason};
 }
 const hadCount=Object.keys(fresh.data.entries).length;
 fn(fresh.data);
 if(!(opts&&opts.keepUpdated)){
  const nowMs=Date.now();
  const prevMs=fresh.data.updated?Date.parse(fresh.data.updated):0;
  const bakMs=fresh.data.lastBackup?Date.parse(fresh.data.lastBackup):0;
  fresh.data.updated=new Date(Math.max(nowMs,prevMs+1,bakMs+1)).toISOString();
 }
 try{
  localStorage.setItem(KEY,JSON.stringify(fresh.data));
 }catch(e){
  writeErr='Could not save: device storage is full.';
  renderCard(noteDirty);renderPass();
  api&&api.toast&&api.toast(writeErr,3400);
  api&&api.announce&&api.announce(writeErr);
  return{ok:false,reason:'full'};
 }
 state=fresh.data;lockState=null;lockRaw=null;lockBadCount=0;rawCopyOk=false;writeErr='';
 if(!(opts&&opts.keepUpdated))undoSnap=null;
 if(hadCount===0&&Object.keys(state.entries).length>0)askPersist();
 return{ok:true};
}
function entryFor(title){return has(state.entries,title)?state.entries[title]:null}
function baseEntry(m,existing){
 return{
  visited:existing?existing.visited:false,
  date:existing?existing.date:'',
  dream:existing?existing.dream:false,
  note:existing?existing.note:'',
  view:(api&&api.cur&&api.cur())||(existing&&existing.view)||null,
  lon:typeof m.lon=='number'&&Number.isFinite(m.lon)?m.lon:(existing?existing.lon:null),
  lat:typeof m.lat=='number'&&Number.isFinite(m.lat)?m.lat:(existing?existing.lat:null),
  updated:new Date().toISOString()
 };
}
function putOrDrop(data,title,entry){
 if(!entry.visited&&!entry.dream&&entry.note.length===0)delete data.entries[title];
 else{entry.updated=new Date().toISOString();setProp(data.entries,title,entry)}
}

/* ---------- card UI ---------- */
function fitCardForKb(){
 const card=$('#card');
 if(!card||!card.classList.contains('editing'))return;
 const vv=window.visualViewport;
 if(vv&&vv.height<innerHeight-80){
  const gap=Math.max(0,innerHeight-vv.height-vv.offsetTop);
  card.style.bottom=(gap+4)+'px';
  card.style.maxHeight=Math.max(150,vv.height-12)+'px';
 }else{
  card.style.bottom='';
  card.style.maxHeight='';
 }
 const ae=document.activeElement;
 if(ae&&card.contains(ae)&&typeof ae.scrollIntoView=='function'){
  try{ae.scrollIntoView({block:'nearest'})}catch(_){}
 }
}
function clearCardEdit(){
 clearTimeout(editBlurT);
 const card=$('#card');
 if(!card)return;
 card.classList.remove('editing');
 card.style.bottom='';
 card.style.maxHeight='';
}
function renderCard(preserveInput){
 const box=$('#cpass');
 if(!box)return;
 if(!activeMark||activeMark.cre){box.hidden=true;return}
 box.hidden=false;
 const title=activeMark.t,e=entryFor(title);
 const warn=$('#cpWarn');
 if(warn){
  const txt=lockState?lockMsg(lockState):writeErr;
  warn.hidden=!txt;
  setTextIfChanged(warn,txt||'');
 }
 const stBtn=$('#cpStamp'),drBtn=$('#cpDream'),nbBtn=$('#cpNoteBtn');
 const dateRow=$('#cpDateRow'),dateIn=$('#cpDate'),clrBtn=$('#cpClearDate');
 const noteWrap=$('#cpNoteWrap'),noteEl=$('#cpNote'),cnt=$('#cpCount');
 const visited=!!(e&&e.visited),dream=!!(e&&e.dream),note=e?e.note:'',date=e?e.date:'';
 if(stBtn){
  stBtn.setAttribute('aria-pressed',String(visited));
  setTextIfChanged(stBtn,visited?'Visited':'Stamp visited');
  stBtn.setAttribute('aria-label',visited?'Remove visited stamp from '+title:'Stamp '+title+' as visited');
 }
 if(drBtn){
  drBtn.setAttribute('aria-pressed',String(dream));
  setTextIfChanged(drBtn,dream?'Dream trip ✓':'Dream trip');
  drBtn.setAttribute('aria-label',dream?'Remove '+title+' from dream trips':'Add '+title+' to dream trips');
 }
 if(dateRow)dateRow.hidden=!visited;
 if(dateIn&&document.activeElement!==dateIn)dateIn.value=date;
 if(clrBtn)clrBtn.hidden=!date;
 const keepNote=!!(preserveInput||noteDirty);
 const showNote=!!(noteOpen||note||noteDirty);
 if(noteWrap)noteWrap.hidden=!showNote;
 if(nbBtn){
  nbBtn.setAttribute('aria-expanded',String(showNote));
  setTextIfChanged(nbBtn,(note||(noteDirty&&noteEl&&noteEl.value))?'Edit note':'Add note');
 }
 if(noteEl&&!keepNote){
  noteEl.value=note;
  lastKnownNote=note;
 }
 if(cnt)setTextIfChanged(cnt,(noteEl?noteEl.value.length:note.length)+' / '+MAX_NOTE);
 if(!keepNote&&!writeErr)setNoteStat('',false);
}
function onCard(m){
 clearCardEdit();
 if(noteDirty&&activeMark&&m&&!m.cre&&m.t===activeMark.t){activeMark=m;renderCard(true);return}
 writeErr='';
 noteDirty=false;
 activeMark=m&&!m.cre?m:null;
 noteOpen=false;
 if(!activeMark){renderCard();return}
 loadFromStore();
 renderCard(false);
}
function onCloseCard(){
 clearCardEdit();
 noteDirty=false;
 activeMark=null;
 noteOpen=false;
 const box=$('#cpass');
 if(box)box.hidden=true;
}

/* ---------- passport tab UI ---------- */
function setTab(next){
 if(next!=='journal'&&next!=='passport')next='journal';
 tab=next;
 const tj=$('#tabJour'),tp=$('#tabPass'),pj=$('#jourPane'),pp=$('#passPane');
 if(tj){tj.setAttribute('aria-selected',String(tab==='journal'));tj.tabIndex=tab==='journal'?0:-1}
 if(tp){tp.setAttribute('aria-selected',String(tab==='passport'));tp.tabIndex=tab==='passport'?0:-1}
 if(pj)pj.hidden=tab!=='journal';
 if(pp)pp.hidden=tab!=='passport';
 const js=$('#jourS');if(js)js.setAttribute('aria-labelledby',tab==='passport'?'passH':'jourH');
 if(tab==='passport'){loadFromStore();renderCard(false);renderPass()}
}
function resetTab(){
 hideCodePanel();
 hideDlConfirm();
 hidePreview();
 const rc=$('#passResetConf');if(rc)rc.hidden=true;
 const rm=$('#passRawMsg');if(rm){rm.textContent='';rm.classList.remove('err')}
 setTab('journal');
}
function updateBakInfo(){
 const el=$('#passBakInfo');
 if(!el)return;
 if(!state.lastBackup){el.textContent='Not backed up yet.';return}
 const dirty=state.updated&&Date.parse(state.updated)>Date.parse(state.lastBackup);
 el.textContent='Last backup: '+fmtStamp(state.lastBackup)+(dirty?' · Changes since last backup.':' · Up to date.');
}
function renderPass(){
 const pane=$('#passPane');
 if(!pane)return;
 const lockedRecoverable=lockState==='corrupt'||lockState==='newer';
 if(lockedRecoverable)rawCopyOk=verifyRawCopy(lockRaw);
 const alertEl=$('#passAlert');
 if(alertEl){
  const msg=lockState?lockMsg(lockState):writeErr;
  alertEl.hidden=!msg;alertEl.textContent=msg||'';
 }
 const lockBox=$('#passLockBox'),resetAsk=$('#passResetAsk'),resetConf=$('#passResetConf'),rawMsg=$('#passRawMsg');
 if(lockBox){
  lockBox.hidden=!lockedRecoverable;
  if(!lockedRecoverable){
   if(resetConf)resetConf.hidden=true;
   if(rawMsg){rawMsg.textContent='';rawMsg.classList.remove('err')}
  }else{
   if(resetAsk)resetAsk.disabled=!rawCopyOk;
   if(!rawCopyOk){
    if(resetConf)resetConf.hidden=true;
    if(rawMsg&&!rawMsg.textContent){
     rawMsg.textContent='Start again is unavailable because copying to '+RAW_KEY+' failed. Save the original text first.';
     rawMsg.classList.add('err');
    }
   }
  }
 }
 const undoBar=$('#passUndoBar');
 if(undoBar)undoBar.hidden=!undoSnap;
 const allKeys=Object.keys(state.entries);
 let nVis=0,nDream=0;
 for(const k of allKeys){const e=state.entries[k];if(e.visited)nVis++;if(e.dream)nDream++}
 const sub=$('#passSub');
 if(sub){
  if(!allKeys.length)sub.textContent='No saved landmarks yet';
  else sub.textContent=nVis+' visited · '+nDream+' dream'+(nDream===1?' trip':' trips');
 }
 const flt=$('#passFilter');
 if(flt){
  const btns=flt.querySelectorAll('button[data-f]');
  const counts={all:allKeys.length,visited:nVis,dream:nDream};
  const labels={all:'All',visited:'Visited',dream:'Dream'};
  btns.forEach(b=>{
   const f=b.dataset.f;
   b.setAttribute('aria-pressed',String(filter===f));
   b.textContent=labels[f]+' ('+counts[f]+')';
  });
 }
 updateBakInfo();
 const listEl=$('#passList');
 if(!listEl)return;
 listEl.textContent='';
 const matched=allKeys.filter(k=>{
  const e=state.entries[k];
  if(filter==='visited')return e.visited;
  if(filter==='dream')return e.dream;
  return true;
 }).sort((a,b)=>{
  const ea=state.entries[a],eb=state.entries[b];
  const da=ea.date||'',db=eb.date||'';
  if(da!==db)return db.localeCompare(da);
  return a.localeCompare(b);
 });
 if(!matched.length){
  const emp=mkEl('div','pempty');
  emp.appendChild(mkEl('p','pempty-t',allKeys.length?'No places match this filter.':'Your passport is empty.'));
  emp.appendChild(mkEl('p','pempty-s',allKeys.length?'Try switching to All above to see your other entries.':'Open any landmark on the map to stamp it visited, save a dream trip, or write a note.'));
  listEl.appendChild(emp);
  return;
 }
 const groups=newMap(),order=[];
 countryOrder.forEach(c=>{order.push(c.id);setProp(groups,c.id,{name:c.name,items:[]})});
 setProp(groups,'other',{name:'Other places',items:[]});
 order.push('other');
 for(const k of matched){
  const e=state.entries[k];
  const ci=e.view&&has(viewCountry,e.view)?viewCountry[e.view]:null;
  const gid=ci?ci.id:'other';
  groups[gid].items.push({title:k,entry:e});
 }
 for(const gid of order){
  const g=groups[gid];
  if(!g.items.length)continue;
  const sec=mkEl('section','psec');
  sec.appendChild(mkEl('h4','pgrp',g.name));
  for(const item of g.items){
   const t=item.title,e=item.entry;
   const known=isKnownLandmark(t,e.view);
   const row=known?mkEl('button','pitem'):mkEl('div','pitem pitem-orphan');
   if(known){row.type='button';row.dataset.title=t;row.dataset.view=e.view||''}
   const top=mkEl('div','ptop');
   top.appendChild(mkEl('b','pname',t));
   const badges=mkEl('span','pbadges');
   if(e.visited)badges.appendChild(mkEl('span','pbadge vis','Visited'));
   if(e.dream)badges.appendChild(mkEl('span','pbadge drm','Dream'));
   top.appendChild(badges);
   row.appendChild(top);
   const meta=[];
   if(e.date)meta.push(fmtDate(e.date));
   if(!known)meta.push('Saved place');
   else if(e.view&&has(viewCountry,e.view))meta.push(viewCountry[e.view].city);
   if(meta.length)row.appendChild(mkEl('small','pmeta',meta.join(' · ')));
   if(e.note)row.appendChild(mkEl('p','pnote',e.note));
   sec.appendChild(row);
  }
  listEl.appendChild(sec);
 }
}

/* ---------- backup & restore actions ---------- */
function setBakMsg(txt,isErr){
 const el=$('#passBakMsg');
 if(!el)return;
 el.textContent=txt||'';
 el.classList.toggle('err',!!isErr);
}
function setRestMsg(txt,isErr){
 const el=$('#passRestMsg');
 if(!el)return;
 el.textContent=txt||'';
 el.classList.toggle('err',!!isErr);
 if(isErr)el.setAttribute('role','alert');else el.setAttribute('role','status');
}
function setRawMsg(txt,isErr){
 const el=$('#passRawMsg');
 if(!el)return;
 el.textContent=txt||'';
 el.classList.toggle('err',!!isErr);
}
function markBackedUp(payload){
 const stamp=payload&&isIso(payload.exported)?payload.exported:new Date().toISOString();
 const r=mutate(d=>{d.lastBackup=stamp},{keepUpdated:true});
 if(r.ok)updateBakInfo();
 return r.ok;
}
function hideDlConfirm(){
 pendingDlPayload=null;
 const el=$('#passDlConfirm');
 if(el)el.hidden=true;
}
function hideCodePanel(){
 codeMode='backup';
 const out=$('#passCodeOut'),tx=$('#passCodeTxt'),lbl=out&&out.querySelector('label');
 if(lbl)lbl.textContent='Backup code';
 if(out)out.hidden=true;
 if(tx)tx.value='';
}
function showCodePanel(code,msg,isErr){
 const out=$('#passCodeOut'),tx=$('#passCodeTxt'),lbl=out&&out.querySelector('label');
 if(lbl)lbl.textContent=codeMode==='raw'?'Original saved text':'Backup code';
 if(out)out.hidden=false;
 if(tx)tx.value=code;
 if(codeMode==='raw')setRawMsg(msg,isErr);
 else setBakMsg(msg,isErr);
}
async function copyText(text,txEl){
 try{
  if(navigator.clipboard&&navigator.clipboard.writeText){
   await navigator.clipboard.writeText(text);
   return true;
  }
 }catch(_){}
 try{
  if(txEl){
   txEl.focus({preventScroll:true});
   txEl.select();
   txEl.setSelectionRange(0,text.length);
   if(document.execCommand&&document.execCommand('copy'))return true;
  }
 }catch(_){}
 return false;
}
function canShareFile(file){
 try{return!!(navigator.share&&navigator.canShare&&navigator.canShare({files:[file]}))}catch(_){return false}
}
async function shareFile(file){
 try{
  await navigator.share({files:[file],title:'Holo Atlas Travel Passport'});
  return'shared';
 }catch(e){
  if(e&&e.name==='AbortError')return'abort';
  return'failed';
 }
}
async function backupFile(){
 loadFromStore();
 renderCard(false);
 if(lockState){
  renderPass();
  const m=lockMsg(lockState);
  setBakMsg(m,true);api&&api.announce&&api.announce(m);return;
 }
 hideDlConfirm();
 const payload=makePayload(),json=JSON.stringify(payload,null,2),ymd=localYmd();
 if(isStandalone()){
  const fJson=new File([json],'holo-atlas-passport-'+ymd+'.json',{type:'application/json'});
  if(canShareFile(fJson)){
   const r1=await shareFile(fJson);
   if(r1==='shared'){markBackedUp(payload);setBakMsg('Backup shared.');api&&api.announce&&api.announce('Passport backup shared');return}
   if(r1==='abort'){setBakMsg('');return}
  }
  const fTxt=new File([json],'holo-atlas-passport-'+ymd+'.txt',{type:'text/plain'});
  if(canShareFile(fTxt)){
   const r2=await shareFile(fTxt);
   if(r2==='shared'){markBackedUp(payload);setBakMsg('Backup shared as text.');api&&api.announce&&api.announce('Passport backup shared');return}
   if(r2==='abort'){setBakMsg('');return}
  }
  codeMode='backup';
  showCodePanel(encodeCode(payload),'File sharing is not available here. Copy your backup code below.',false);
  api&&api.announce&&api.announce('File sharing unavailable. Backup code shown.');
  return;
 }
 try{
  const blob=new Blob([json],{type:'application/json'});
  if(dlUrl){try{URL.revokeObjectURL(dlUrl)}catch(_){}}
  dlUrl=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=dlUrl;a.download='holo-atlas-passport-'+ymd+'.json';a.style.display='none';
  document.body.appendChild(a);a.click();a.remove();
  pendingDlPayload=payload;
  const conf=$('#passDlConfirm');if(conf)conf.hidden=false;
  setBakMsg('Download started. Check that the file is saved.',false);
  api&&api.announce&&api.announce('Download started. Check that the file is saved.');
 }catch(_){
  setBakMsg('Could not download the backup file here. Try copying the backup code instead.',true);
 }
}
async function backupCode(){
 loadFromStore();
 renderCard(false);
 if(lockState){
  hideCodePanel();
  renderPass();
  const m=lockMsg(lockState);
  setBakMsg(m,true);api&&api.announce&&api.announce(m);return;
 }
 hideDlConfirm();
 codeMode='backup';
 const payload=makePayload(),code=encodeCode(payload);
 showCodePanel(code,'',false);
 const ok=await copyText(code,$('#passCodeTxt'));
 if(ok){
  markBackedUp(payload);
  setBakMsg('Backup code copied.',false);
  api&&api.announce&&api.announce('Passport backup code copied');
 }else{
  const tx=$('#passCodeTxt');
  if(tx){tx.focus({preventScroll:true});tx.select()}
  setBakMsg('Select and copy the backup code below.',false);
 }
}
async function saveRawText(){
 let raw=null;
 try{raw=localStorage.getItem(KEY)}catch(_){}
 if(raw===null)raw=lockRaw;
 if(raw===null){setRawMsg('No original text is available to save.',true);return}
 const ymd=localYmd();
 if(isStandalone()){
  const fJson=new File([raw],'holo-atlas-passport-raw-'+ymd+'.json',{type:'application/json'});
  if(canShareFile(fJson)){
   const r1=await shareFile(fJson);
   if(r1==='shared'){setRawMsg('Original text shared.',false);api&&api.announce&&api.announce('Original passport text shared');return}
   if(r1==='abort'){setRawMsg('',false);return}
  }
  const fTxt=new File([raw],'holo-atlas-passport-raw-'+ymd+'.txt',{type:'text/plain'});
  if(canShareFile(fTxt)){
   const r2=await shareFile(fTxt);
   if(r2==='shared'){setRawMsg('Original text shared as text.',false);api&&api.announce&&api.announce('Original passport text shared');return}
   if(r2==='abort'){setRawMsg('',false);return}
  }
  codeMode='raw';
  showCodePanel(raw,'File sharing is not available here. Copy the original text below.',false);
  const out=$('#passCodeOut');if(out&&out.scrollIntoView)out.scrollIntoView({block:'nearest'});
  const tx=$('#passCodeTxt');if(tx){tx.focus({preventScroll:true});tx.select()}
  api&&api.announce&&api.announce('Original text shown for copying.');
  return;
 }
 try{
  const blob=new Blob([raw],{type:'text/plain'});
  if(rawDlUrl){try{URL.revokeObjectURL(rawDlUrl)}catch(_){}}
  rawDlUrl=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=rawDlUrl;a.download='holo-atlas-passport-raw-'+ymd+'.txt';a.style.display='none';
  document.body.appendChild(a);a.click();a.remove();
  setRawMsg('Download started. Check that the file is saved.',false);
  api&&api.announce&&api.announce('Original text download started.');
 }catch(_){
  codeMode='raw';
  showCodePanel(raw,'Could not download the file here. Copy the original text below.',false);
  const out=$('#passCodeOut');if(out&&out.scrollIntoView)out.scrollIntoView({block:'nearest'});
  const tx=$('#passCodeTxt');if(tx){tx.focus({preventScroll:true});tx.select()}
 }
}
function hidePreview(){
 pendingRestore=null;
 const pv=$('#passPreview');
 if(pv){pv.hidden=true;pv.textContent=''}
}
function entryMetaText(e){
 const parts=[];
 if(e.visited)parts.push(e.date?'Visited '+fmtDate(e.date):'Visited (no date)');
 else parts.push('Not visited');
 parts.push(e.dream?'Dream trip':'Not a dream trip');
 return parts.join(' · ');
}
function previewRestore(text,notice){
 hidePreview();
 const fresh=readStore();
 if(!fresh.ok){
  applyReadFailure(fresh);
  const m=lockMsg(fresh.reason);
  setRestMsg(m,true);renderPass();api&&api.announce&&api.announce(m);
  return;
 }
 state=fresh.data;
 renderCard(false);
 renderPass();
 const parsed=parseBackupText(text);
 if(!parsed.ok){
  setRestMsg(parsed.error,true);
  api&&api.announce&&api.announce(parsed.error);
  return;
 }
 setRestMsg(notice||'',false);
 const added=[],same=[],diff=[];
 for(const k of Object.keys(parsed.good)){
  const inc=parsed.good[k];
  if(!has(state.entries,k))added.push(k);
  else if(sameContent(state.entries[k],inc))same.push(k);
  else diff.push(k);
 }
 pendingRestore={text,baseUpdated:fresh.data.updated,good:parsed.good,bad:parsed.bad,added,same,diff};
 const pv=$('#passPreview');
 if(!pv)return;
 pv.hidden=false;
 pv.appendChild(mkEl('p','pprev-sum',added.length+' new · '+same.length+' unchanged · '+diff.length+' different'));
 if(parsed.bad.length){
  const w=mkEl('p','pprev-bad',parsed.bad.length+' invalid '+(parsed.bad.length===1?'entry was':'entries were')+' skipped ('+parsed.bad[0].reason+'). You can still restore the valid entries below.');
  w.setAttribute('role','alert');
  pv.appendChild(w);
 }
 diff.forEach((k,idx)=>{
  const fs=mkEl('fieldset','pconflict');
  fs.dataset.title=k;
  fs.appendChild(mkEl('legend',null,k));
  const addOpt=(val,hd,entry,chk)=>{
   const l=mkEl('label','popt-card');
   const inp=document.createElement('input');
   inp.type='radio';inp.name='passConflict_'+idx;inp.value=val;inp.checked=chk;
   const body=mkEl('span','popt-body');
   body.appendChild(mkEl('span','popt-hd',hd));
   body.appendChild(mkEl('span','pdiff-meta',entryMetaText(entry)));
   if(entry.note)body.appendChild(mkEl('span','pdiff-note',entry.note));
   else body.appendChild(mkEl('span','pdiff-meta','No note'));
   l.appendChild(inp);l.appendChild(body);
   fs.appendChild(l);
  };
  addOpt('keep','Keep this device’s version',state.entries[k],true);
  addOpt('backup','Use the backup’s version',parsed.good[k],false);
  pv.appendChild(fs);
 });
 const actions=mkEl('div','pprev-act');
 const applyBtn=mkEl('button','pl acc-btn',added.length||diff.length?(parsed.bad.length?'Restore valid entries':'Restore'):'Nothing new to restore');
 applyBtn.type='button';applyBtn.id='passRestApply';
 applyBtn.disabled=added.length===0&&diff.length===0;
 applyBtn.addEventListener('click',applyRestore);
 const cancelBtn=mkEl('button','pl','Cancel');
 cancelBtn.type='button';cancelBtn.id='passRestCancel';
 cancelBtn.addEventListener('click',()=>{hidePreview();setRestMsg('Restore cancelled.',false);focusRestoreBtn()});
 actions.appendChild(applyBtn);actions.appendChild(cancelBtn);
 pv.appendChild(actions);
 api&&api.announce&&api.announce(notice||('Preview ready: '+added.length+' new, '+same.length+' unchanged, '+diff.length+' different'));
}
function applyRestore(){
 if(!pendingRestore)return;
 const pr=pendingRestore;
 const fresh=readStore();
 if(!fresh.ok){
  applyReadFailure(fresh);
  setRestMsg(lockMsg(fresh.reason),true);renderPass();
  return;
 }
 if(fresh.data.updated!==pr.baseUpdated){
  previewRestore(pr.text,'Your passport changed since this preview was built. Review the updated preview below before restoring.');
  const ab=$('#passRestApply');
  if(!focusEl(ab))focusEl($('#passRestCancel'));
  return;
 }
 const choices=newMap();
 pr.diff.forEach((k,idx)=>{
  const sel=$('#passPreview input[name="passConflict_'+idx+'"]:checked');
  setProp(choices,k,sel?sel.value:'keep');
 });
 let willChange=0;
 for(const k of Object.keys(pr.good)){
  const inc=pr.good[k];
  if(!has(fresh.data.entries,k))willChange++;
  else if(!sameContent(fresh.data.entries[k],inc)&&has(choices,k)&&choices[k]==='backup')willChange++;
 }
 if(willChange===0){
  hidePreview();
  const pasteIn=$('#passPasteIn'),pasteWrap=$('#passPasteWrap');
  if(pasteIn)pasteIn.value='';
  if(pasteWrap)pasteWrap.hidden=true;
  restOpen=false;
  const rt=$('#passRestToggle');if(rt)rt.setAttribute('aria-expanded','false');
  setRestMsg('No changes were made.',false);
  renderPass();
  api&&api.announce&&api.announce('No changes were made');
  focusRestoreBtn();
  return;
 }
 const snap={entries:cloneEntries(fresh.data.entries),afterUpdated:null};
 let count=0;
 const r=mutate(d=>{
  for(const k of Object.keys(pr.good)){
   const inc=pr.good[k];
   if(!has(d.entries,k)){setProp(d.entries,k,cloneEntry(inc));count++}
   else if(!sameContent(d.entries[k],inc)&&has(choices,k)&&choices[k]==='backup'){setProp(d.entries,k,cloneEntry(inc));count++}
  }
 });
 if(!r.ok)return;
 snap.afterUpdated=state.updated;
 undoSnap=snap;
 renderCard(false);
 hidePreview();
 const pasteIn=$('#passPasteIn'),pasteWrap=$('#passPasteWrap');
 if(pasteIn)pasteIn.value='';
 if(pasteWrap)pasteWrap.hidden=true;
 restOpen=false;
 const rt=$('#passRestToggle');if(rt)rt.setAttribute('aria-expanded','false');
 const uTxt=$('#passUndoTxt');
 if(uTxt)uTxt.textContent='Restored '+count+' '+(count===1?'entry':'entries')+'.';
 renderPass();
 setRestMsg('',false);
 api&&api.announce&&api.announce('Restored '+count+(count===1?' entry':' entries')+'. Undo is available.');
 focusEl($('#passUndo'));
}
function undoRestore(){
 if(!undoSnap)return;
 const snap=undoSnap;
 const fresh=readStore();
 if(!fresh.ok){
  applyReadFailure(fresh);
  setRestMsg(lockMsg(fresh.reason),true);renderPass();
  return;
 }
 if(fresh.data.updated!==snap.afterUpdated){
  undoSnap=null;
  state=fresh.data;
  renderCard(false);
  renderPass();
  const msg='Your passport changed after the restore, so Undo is no longer available.';
  setRestMsg(msg,false);
  api&&api.announce&&api.announce(msg);
  focusRestoreBtn();
  return;
 }
 const r=mutate(d=>{d.entries=cloneEntries(snap.entries)});
 if(!r.ok)return;
 undoSnap=null;
 renderPass();
 renderCard(false);
 setRestMsg('Restore undone.',false);
 api&&api.announce&&api.announce('Restore undone');
 focusRestoreBtn();
}

/* ---------- cross-tab sync ---------- */
function syncFromStorage(){
 const prevTitle=activeMark?activeMark.t:null;
 const prevEntry=prevTitle?entryFor(prevTitle):null;
 const prevNote=prevEntry?prevEntry.note:'';
 loadFromStore();
 if(activeMark){
  const curEntry=entryFor(activeMark.t);
  const curNote=curEntry?curEntry.note:'';
  const noteEl=$('#cpNote');
  const preserve=noteDirty||(noteEl&&document.activeElement===noteEl&&curNote===prevNote);
  renderCard(preserve);
  if(noteEl&&!preserve)lastKnownNote=curNote;
 }
 if(tab==='passport')renderPass();
}

/* ---------- event binding ---------- */
function bind(){
 const stBtn=$('#cpStamp'),rmBtn=$('#cpRemoveStamp'),drBtn=$('#cpDream');
 const dateIn=$('#cpDate'),clrBtn=$('#cpClearDate'),nbBtn=$('#cpNoteBtn'),noteEl=$('#cpNote');
 const cpass=$('#cpass');
 const removeStamp=()=>{
  if(!activeMark)return;
  const t=activeMark.t;
  const r=mutate(d=>{
   const cur=has(d.entries,t)?d.entries[t]:null;
   if(!cur)return;
   const next=cloneEntry(cur);next.visited=false;next.date='';
   putOrDrop(d,t,next);
  });
  if(r.ok){renderCard(noteDirty);focusEl(stBtn);api&&api.announce&&api.announce('Removed visited stamp from '+t)}
 };
 if(stBtn)stBtn.addEventListener('click',()=>{
  if(!activeMark)return;
  const t=activeMark.t,ex=entryFor(t);
  if(ex&&ex.visited){removeStamp();return}
  const r=mutate(d=>{
   const cur=has(d.entries,t)?d.entries[t]:null;
   const next=baseEntry(activeMark,cur);
   next.visited=true;if(!next.date)next.date=localYmd();
   putOrDrop(d,t,next);
  });
  if(r.ok){renderCard(noteDirty);api&&api.ping&&api.ping(780);api&&api.announce&&api.announce('Stamped '+t+' as visited')}
 });
 if(rmBtn)rmBtn.addEventListener('click',removeStamp);
 if(dateIn){
  dateIn.addEventListener('change',()=>{
   if(!activeMark)return;
   const t=activeMark.t,val=(dateIn.value||'').trim();
   const bad=(dateIn.validity&&dateIn.validity.badInput)||(val!==''&&!validYmd(val));
   if(bad){
    if(document.activeElement!==dateIn)dateIn.value=entryFor(t)?entryFor(t).date:'';
    return;
   }
   const r=mutate(d=>{
    const cur=has(d.entries,t)?d.entries[t]:null;
    const next=baseEntry(activeMark,cur);
    next.visited=true;next.date=val;
    putOrDrop(d,t,next);
   });
   if(r.ok){renderCard(noteDirty);api&&api.announce&&api.announce(val?'Date updated to '+fmtDate(val):'Date cleared')}
   else if(document.activeElement!==dateIn){dateIn.value=entryFor(t)?entryFor(t).date:''}
  });
  dateIn.addEventListener('blur',()=>{
   if(!activeMark)return;
   const t=activeMark.t,saved=entryFor(t)?entryFor(t).date:'';
   const val=(dateIn.value||'').trim();
   const bad=(dateIn.validity&&dateIn.validity.badInput)||(val!==''&&!validYmd(val));
   if(bad||val!==saved)dateIn.value=saved;
  });
 }
 if(clrBtn)clrBtn.addEventListener('click',()=>{
  if(!activeMark)return;
  const t=activeMark.t;
  const r=mutate(d=>{
   const cur=has(d.entries,t)?d.entries[t]:null;
   if(!cur)return;
   const next=cloneEntry(cur);next.date='';
   putOrDrop(d,t,next);
  });
  if(r.ok){renderCard(noteDirty);focusEl(dateIn);api&&api.announce&&api.announce('Date cleared')}
 });
 if(drBtn)drBtn.addEventListener('click',()=>{
  if(!activeMark)return;
  const t=activeMark.t,ex=entryFor(t),turnOn=!(ex&&ex.dream);
  const r=mutate(d=>{
   const cur=has(d.entries,t)?d.entries[t]:null;
   const next=baseEntry(activeMark,cur);
   next.dream=turnOn;
   putOrDrop(d,t,next);
  });
  if(r.ok){renderCard(noteDirty);api&&api.ping&&api.ping(640);api&&api.announce&&api.announce(turnOn?'Added '+t+' to dream trips':'Removed '+t+' from dream trips')}
 });
 if(nbBtn)nbBtn.addEventListener('click',()=>{
  if(!activeMark)return;
  const ex=entryFor(activeMark.t),nw=$('#cpNoteWrap');
  const openNow=nw&&!nw.hidden;
  if(openNow&&!(ex&&ex.note)&&!noteDirty){noteOpen=false;renderCard(false);return}
  noteOpen=true;renderCard(noteDirty);
  if(noteEl){noteEl.focus({preventScroll:true});fitCardForKb()}
 });
 if(noteEl)noteEl.addEventListener('input',()=>{
  if(!activeMark)return;
  const t=activeMark.t,val=noteEl.value.length>MAX_NOTE?noteEl.value.slice(0,MAX_NOTE):noteEl.value;
  if(noteEl.value!==val)noteEl.value=val;
  noteDirty=true;
  const cnt=$('#cpCount');
  setTextIfChanged(cnt,val.length+' / '+MAX_NOTE);
  const r=mutate(d=>{
   const cur=has(d.entries,t)?d.entries[t]:null;
   const next=baseEntry(activeMark,cur);
   next.note=val;
   putOrDrop(d,t,next);
  });
  if(r.ok){
   noteDirty=false;
   lastKnownNote=val;
   noteEl.setAttribute('aria-invalid','false');
   setTextIfChanged(nbBtn,val?'Edit note':'Add note');
   setNoteStat(val?'Saved':'',false);
   const warn=$('#cpWarn');if(warn){warn.hidden=true;setTextIfChanged(warn,'')}
  }else{
   noteEl.setAttribute('aria-invalid','true');
   setNoteStat(r.reason==='full'?'Not saved — storage is full':'Not saved',true);
  }
 });
 if(cpass){
  cpass.addEventListener('focusin',e=>{
   if(!e.target.closest('textarea,input'))return;
   clearTimeout(editBlurT);
   const card=$('#card');if(card)card.classList.add('editing');
   fitCardForKb();
  });
  cpass.addEventListener('focusout',e=>{
   if(cpass.contains(e.relatedTarget))return;
   editBlurT=setTimeout(()=>{if(!cpass.contains(document.activeElement))clearCardEdit()},150);
  });
 }
 if(window.visualViewport){
  const onVv=()=>{const card=$('#card');if(card&&card.classList.contains('editing'))fitCardForKb()};
  window.visualViewport.addEventListener('resize',onVv);
  window.visualViewport.addEventListener('scroll',onVv);
 }

 const mode=$('#jourMode');
 if(mode){
  mode.addEventListener('click',e=>{
   const b=e.target.closest('button[role="tab"]');
   if(!b)return;
   setTab(b.id==='tabPass'?'passport':'journal');
  });
  mode.addEventListener('keydown',e=>{
   if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
   e.preventDefault();e.stopPropagation();
   const next=e.key==='Home'?'journal':e.key==='End'?'passport':(tab==='journal'?'passport':'journal');
   setTab(next);
   const target=next==='journal'?$('#tabJour'):$('#tabPass');
   target&&target.focus({preventScroll:true});
  });
 }
 const flt=$('#passFilter');
 if(flt)flt.addEventListener('click',e=>{
  const b=e.target.closest('button[data-f]');
  if(!b)return;
  filter=b.dataset.f;renderPass();
 });
 const listEl=$('#passList');
 if(listEl)listEl.addEventListener('click',e=>{
  const b=e.target.closest('button.pitem');
  if(!b)return;
  const title=b.dataset.title,vid=b.dataset.view;
  if(api&&api.goToLandmark)api.goToLandmark(title,vid);
 });
 const bakFile=$('#passBakFile'),bakCode=$('#passBakCode'),bakDone=$('#passBakDone');
 const codeCopy=$('#passCodeCopy'),codeHide=$('#passCodeHide');
 const restFile=$('#passRestFile'),fileIn=$('#passFileIn');
 const restTog=$('#passRestToggle'),pasteWrap=$('#passPasteWrap'),pasteGo=$('#passPasteGo');
 const undoBtn=$('#passUndo');
 const saveRawBtn=$('#passSaveRaw'),resetAsk=$('#passResetAsk'),resetGo=$('#passResetGo'),resetNo=$('#passResetNo');
 if(bakFile)bakFile.addEventListener('click',backupFile);
 if(bakCode)bakCode.addEventListener('click',backupCode);
 if(bakDone)bakDone.addEventListener('click',()=>{
  const p=pendingDlPayload;
  hideDlConfirm();
  if(p&&markBackedUp(p)){setBakMsg('Backup recorded.',false);api&&api.announce&&api.announce('Passport backup recorded')}
  focusEl(bakFile);
 });
 if(codeCopy)codeCopy.addEventListener('click',async()=>{
  if(codeMode==='raw'){
   const tx=$('#passCodeTxt');if(!tx||!tx.value)return;
   const ok=await copyText(tx.value,tx);
   if(ok){setRawMsg('Original text copied.',false);api&&api.announce&&api.announce('Original passport text copied')}
   else{tx.focus({preventScroll:true});tx.select();setRawMsg('Select and copy the original text below.',false)}
   return;
  }
  await backupCode();
 });
 if(codeHide)codeHide.addEventListener('click',()=>{
  const wasRaw=codeMode==='raw'||!!lockState;
  hideCodePanel();
  if(!focusEl(wasRaw?saveRawBtn:bakCode))focusRestoreBtn();
 });
 if(saveRawBtn)saveRawBtn.addEventListener('click',saveRawText);
 if(resetAsk)resetAsk.addEventListener('click',()=>{
  rawCopyOk=verifyRawCopy(lockRaw);
  if(!rawCopyOk){
   renderPass();
   setRawMsg('Start again is unavailable because copying to '+RAW_KEY+' failed. Save the original text first.',true);
   return;
  }
  const rc=$('#passResetConf');
  if(rc){rc.hidden=false;focusEl(resetNo)||focusEl(resetGo)}
 });
 if(resetNo)resetNo.addEventListener('click',()=>{
  const rc=$('#passResetConf');if(rc)rc.hidden=true;
  focusEl(resetAsk);
 });
 if(resetGo)resetGo.addEventListener('click',()=>{
  rawCopyOk=verifyRawCopy(lockRaw);
  if(!rawCopyOk){
   renderPass();
   setRawMsg('Start again is unavailable because copying to '+RAW_KEY+' failed. Save the original text first.',true);
   return;
  }
  let curRaw=null;
  try{curRaw=localStorage.getItem(KEY)}catch(_){
   setRawMsg('Could not check the passport storage.',true);
   return;
  }
  if(curRaw!==lockRaw){
   const rc=$('#passResetConf');if(rc)rc.hidden=true;
   loadFromStore();renderCard(false);renderPass();
   const msg='Your passport changed in another window, so nothing was cleared.';
   setRestMsg(msg,false);
   api&&api.announce&&api.announce(msg);
   focusRestoreBtn();
   return;
  }
  try{localStorage.removeItem(KEY)}catch(_){
   setRawMsg('Could not clear the passport storage.',true);
   return;
  }
  lockState=null;lockRaw=null;lockBadCount=0;rawCopyOk=false;writeErr='';
  state=emptyData();undoSnap=null;hidePreview();hideCodePanel();hideDlConfirm();
  const rc=$('#passResetConf');if(rc)rc.hidden=true;
  renderPass();renderCard(false);
  const msg='Passport cleared. The original copy stays in '+RAW_KEY+'. You can start fresh or restore a backup.';
  setRestMsg(msg,false);
  api&&api.announce&&api.announce(msg);
  focusRestoreBtn();
 });
 if(restFile&&fileIn)restFile.addEventListener('click',()=>{fileIn.value='';fileIn.click()});
 if(fileIn)fileIn.addEventListener('change',async()=>{
  const f=fileIn.files&&fileIn.files[0];fileIn.value='';
  if(!f)return;
  if(f.size>MAX_BYTES){const m='This backup file is larger than the 1 MB limit. Nothing was changed.';setRestMsg(m,true);hidePreview();api&&api.announce&&api.announce(m);return}
  try{const text=await f.text();previewRestore(text)}catch(_){setRestMsg('Could not read that file. Nothing was changed.',true)}
 });
 if(restTog&&pasteWrap)restTog.addEventListener('click',()=>{
  restOpen=!restOpen;pasteWrap.hidden=!restOpen;restTog.setAttribute('aria-expanded',String(restOpen));
  if(restOpen){const p=$('#passPasteIn');p&&p.focus({preventScroll:true})}
 });
 if(pasteGo)pasteGo.addEventListener('click',()=>{
  const p=$('#passPasteIn');previewRestore(p?p.value:'');
 });
 if(undoBtn)undoBtn.addEventListener('click',undoRestore);
 addEventListener('storage',e=>{if(e.key===KEY||e.key===null)syncFromStorage()});
 addEventListener('pageshow',()=>syncFromStorage());
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')syncFromStorage()});
}

function init(opts){
 api=opts||{};
 indexAtlas();
 loadFromStore();
 bind();
}
const P={
 init,onCard,onCloseCard,resetTab,setTab,renderPass,
 parseBackupText,encodeCode,validateEntry,localYmd,validYmd,
 getKey:()=>KEY,getRawKey:()=>RAW_KEY
};
window.PASSPORT=P;
if(typeof module!='undefined'&&module.exports)module.exports=P;
})();
