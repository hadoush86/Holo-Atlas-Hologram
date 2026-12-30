/* Holo Atlas · the sun over a place: where it stands at any moment, when it rises and sets, and the light that goes
   with its height. Pure maths, no page and no network, so tests/sun.js can check it against published tables.
   Position after the NOAA solar calculator (Meeus, Astronomical Algorithms), good to about 0.02° for this century. */
(function(root){'use strict';
const R=Math.PI/180,DAY=864e5,mod=(a,n)=>((a%n)+n)%n;
/* declination (radians) and equation of time (minutes) */
function orbit(ms){const T=(ms/DAY+2440587.5-2451545)/36525,L=mod(280.46646+T*(36000.76983+T*.0003032),360),M=(357.52911+T*(35999.05029-.0001537*T))*R,e=.016708634-T*(.000042037+.0000001267*T);
 const C=Math.sin(M)*(1.914602-T*(.004817+.000014*T))+Math.sin(2*M)*(.019993-.000101*T)+Math.sin(3*M)*.000289,om=(125.04-1934.136*T)*R,lam=(L+C-.00569-.00478*Math.sin(om))*R;
 const ob=(23+(26+(21.448-T*(46.815+T*(.00059-T*.001813)))/60)/60+.00256*Math.cos(om))*R,y=Math.tan(ob/2)**2,l=L*R;
 return {dec:Math.asin(Math.sin(ob)*Math.sin(lam)),eot:4/R*(y*Math.sin(2*l)-2*e*Math.sin(M)+4*e*y*Math.sin(M)*Math.cos(2*l)-.5*y*y*Math.sin(4*l)-1.25*e*e*Math.sin(2*M))}}
/* height above the horizon and compass bearing (0 north, 90 east), in degrees, without the air's bending of light */
function pos(ms,lat,lon){const o=orbit(ms),H=(mod(mod(ms,DAY)/6e4+o.eot+4*lon,1440)/4-180)*R,la=lat*R,sd=Math.sin(o.dec),cd=Math.cos(o.dec);
 const el=Math.asin(Math.max(-1,Math.min(1,Math.sin(la)*sd+Math.cos(la)*cd*Math.cos(H))));
 return {el:el/R,az:mod(Math.atan2(-cd*Math.sin(H),sd*Math.cos(la)-cd*Math.sin(la)*Math.cos(H))/R,360)}}
/* how far a time zone is ahead of UTC at a moment, in ms */
const F={};
function offset(tz,ms){try{const f=F[tz]||(F[tz]=new Intl.DateTimeFormat('en-GB',{year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',second:'numeric',hourCycle:'h23',timeZone:tz})),p={};for(const x of f.formatToParts(ms))p[x.type]=+x.value;
  return Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second)-Math.floor(ms/1000)*1000}catch(e){return 0}}
/* the moment the place's own calendar day began */
function midnight(tz,ms){const o=offset(tz,ms),d=Math.floor((ms+o)/DAY)*DAY-o,o2=offset(tz,d);return d+o-o2}
/* first and last sight of the sun's upper edge on the day that starts at t0; null where it never crosses the horizon */
function day(t0,lat,lon){const f=t=>pos(t,lat,lon).el+.833;let noon=t0+DAY/2;for(let i=0;i<3;i++){const m=mod(noon,DAY)/6e4+orbit(noon).eot+4*lon-720;noon-=(mod(m+720,1440)-720)*6e4}
 const cross=(a,b)=>{const fa=f(a);if(fa>0===f(b)>0)return null;for(let i=0;i<30;i++){const m=(a+b)/2;if(f(m)>0===fa>0)a=m;else b=m}return (a+b)/2};
 return {noon,rise:cross(noon-DAY/2,noon),set:cross(noon,noon+DAY/2)}}
/* light by the sun's height: s/si sun colour and strength, m the strength of the soft moonlight that takes over in the
   dark, top/hor/g sky and ground, hi sky light, n night (window lights). Heights in between are blended, so nothing jumps. */
const K=[
 [-14,0x8ea6ff,0,.45,0x02050d,0x1a2848,0x060606,.18,1],
 [-8, 0x8ea6ff,0,.2, 0x0a1634,0x47507f,0x0e0d12,.3,.88],
 [-4, 0x8ea6ff,0,0,  0x1b2d5c,0xb8705e,0x241b1c,.42,.62],
 [-1, 0xff7a3c,0,0,  0x274275,0xe8855a,0x332523,.46,.42],
 [3,  0xff8a48,1.9,0,0x2b4677,0xf29a63,0x3b2c26,.46,.3],
 [8,  0xff9a55,2.6,0,0x2f5290,0xf4ab78,0x40322a,.45,.18],
 [16, 0xffd2a0,2.4,0,0x3668b4,0xdfc9b8,0x51453a,.43,.04],
 [28, 0xfff3e2,2.15,0,0x3a78d0,0xc5dcf0,0x5b5244,.42,0]];
/* the fantasy world keeps its own violet sky and only borrows the sun's height */
const KF=[
 [-14,0x9a8cff,0,.6, 0x0c0a26,0x3b2f6e,0x120e22,.34,1],
 [-4.01,0x9a8cff,0,0,0x2c2766,0xa06aa8,0x221c38,.55,.62],/* the moon's colour goes only when its light is out */
 [-4, 0xff9a7a,0,0,  0x2c2766,0xa06aa8,0x221c38,.55,.62],
 [3,  0xffa070,1.8,0,0x4a4aa6,0xf0a8b8,0x2a2542,.68,.42],
 [14, 0xffd6ae,2.3,0,0x5a60c2,0xe0c0f4,0x2e2948,.74,.32],
 [30, 0xffe6c4,2.35,0,0x5d63c9,0xd9c4ff,0x2f2a4a,.75,.3]];
const mix=(a,b,t)=>{let r=0;for(const s of [16,8,0]){const x=a>>s&255,y=b>>s&255;r|=Math.round(x+(y-x)*t)<<s}return r};
function light(el,fan){const k=fan?KF:K,N=['s','si','m','top','hor','g','hi','n'];let i=1;while(i<k.length-1&&el>k[i][0])i++;const a=k[i-1],b=k[i],t=Math.max(0,Math.min(1,(el-a[0])/(b[0]-a[0]))),o={};
 N.forEach((q,j)=>{const x=a[j+1],y=b[j+1];o[q]=q=='si'||q=='m'||q=='hi'||q=='n'?x+(y-x)*t:mix(x,y,t)});return o}
const wind=['north','north-east','east','south-east','south','south-west','west','north-west'];
const SUN={pos,day,midnight,offset,light,bearing:az=>wind[Math.round(az/45)%8]};
if(typeof module!='undefined'&&module.exports)module.exports=SUN;else root.SUN=SUN;
})(typeof self!='undefined'?self:this);
