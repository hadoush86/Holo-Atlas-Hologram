/* The sun's place in the sky against an independent astronomy library (PyEphem, no refraction), and the day's edges. */
const S=require('../sun.js'),bad=[];const ok=(c,m)=>{if(!c)bad.push(m)};
const P={dubai:[25.2,55.279],city:[-33.932,18.41],victoria:[-4.62,55.452]};
for(const [p,t,el,az] of [
 ['dubai','2026-03-20T05:00Z',34.11,108.81],['dubai','2026-06-21T12:00Z',40.36,280.19],['dubai','2026-09-23T14:00Z',2.44,268.60],['dubai','2026-12-30T09:00Z',40.74,191.76],['dubai','2026-12-30T18:00Z',-57.75,266.12],
 ['city','2026-03-20T05:00Z',1.36,89.28],['city','2026-06-21T12:00Z',30.14,340.91],['city','2026-09-23T14:00Z',32.13,294.65],['city','2026-12-30T09:00Z',63.90,72.78],['city','2026-12-30T18:00Z',-.77,241.15],
 ['victoria','2026-03-20T05:00Z',38.44,86.53],['victoria','2026-06-21T12:00Z',29.51,300.28],['victoria','2026-09-23T14:00Z',2.64,269.99],['victoria','2026-12-30T09:00Z',69.17,206.24],['victoria','2026-12-30T18:00Z',-45.84,229.54]]){
 const r=S.pos(Date.parse(t),...P[p]);ok(Math.abs(r.el-el)<.05&&Math.abs(r.az-az)*Math.cos(el*Math.PI/180)<.05,`${p} ${t}: ${r.el.toFixed(2)}, ${r.az.toFixed(2)} not ${el}, ${az}`)}
const now=Date.parse('2026-12-30T10:00Z'),day=(tz,la,lo)=>{const t0=S.midnight(tz,now),d=S.day(t0,la,lo);return [t0,d.rise,d.set].map(x=>x==null?null:new Date(x+S.offset(tz,x)).toISOString().slice(5,19))};
const near=(a,b)=>Math.abs(Date.parse('2026-'+a+'Z')-Date.parse('2026-'+b+'Z'))<4e4;
for(const [tz,la,lo,r,s] of [['Asia/Dubai',25.2,55.279,'12-30T07:03:35','12-30T17:39:05'],['Africa/Johannesburg',-33.932,18.41,'12-30T05:37:10','12-30T20:00:16'],['Indian/Mahe',-4.62,55.452,'12-30T06:08:55','12-30T18:32:17']]){
 const d=day(tz,la,lo);ok(d[0]=='12-30T00:00:00',`${tz} midnight ${d[0]}`);ok(near(d[1],r)&&near(d[2],s),`${tz} sunrise and sunset ${d}`)}
ok(S.day(S.midnight('Europe/Oslo',now),69.65,18.96).rise===null,'no sunrise in the polar night');
/* the light never jumps from one height to the next, and no sun is left once it is well down */
for(const fan of [false,true])for(let e=-20;e<90;e+=.1){const a=S.light(e,fan),b=S.light(e+.1,fan);ok(Math.abs(a.si-b.si)<.08&&Math.abs(a.hi-b.hi)<.02&&Math.abs(a.n-b.n)<.02,`light jumps at ${e.toFixed(1)}`);if(e<-4)ok(a.si===0,`sun still shines at ${e.toFixed(1)}`);if(a.m>0)ok((a.s&255)>=(a.s>>16),`moonlight is warm at ${e.toFixed(1)}, fantasy ${fan}`)}
if(bad.length){console.error('sun: '+bad.length+' failures\n  '+bad.slice(0,20).join('\n  '));process.exit(1)}console.log('sun: all checks passed');
