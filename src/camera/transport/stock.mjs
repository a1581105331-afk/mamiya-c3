// ISO 732:2000 figs.1,3 and tables 1,3. Model values within the published
// ranges, not measurements of a specific roll or a factory gear drawing.
// All lengths are millimetres. S starts at the tip of the leading paper.
export const spool=Object.freeze({
  flange:12.562,core:5.691,half:32.88,inside:31.405,bore:2.642,
  keyHalfWidth:1.216,keyLength:10.234,keyDepth:3.32,boreDepth:10.03
})
export const roll=Object.freeze({
  paperWidth:62.17,filmWidth:61.14,paper: .085,film:.142,paster:.129,
  mark:257,first:257+248,pitch:64,frameLength:56,
  attach:257+196,lightSensitive:828,total:1511
})

// Figure 1 rows in the direction of travel. A 120 backing has alternate
// formats even though only the central series aligns with the C3 window.
// The typeface and approach marks are generic, not brand artwork.
export const rows120=Object.freeze([
  {format:'6×9',x:-19.5,count:8,first:roll.mark+300,pitch:93},
  {format:'6×6',x:0,count:12,first:roll.first,pitch:roll.pitch},
  {format:'6×4.5',x:19.5,count:16,first:roll.mark+240,pitch:48}
].map(Object.freeze))

// Crank motion, radii, leader, stock and follower share one arc-length
// coordinate. Positive G is the distance from the free tip to the centre
// of the gate. The emulsion joins the paper after the start marks.
import {axleZ} from '../dimensions.mjs'
const tau=2*Math.PI
const {paper,film,paster,attach,lightSensitive,total}=roll
const core=spool.core+.033
const changes=[[0,paper],[attach-9,paper+paster],[attach,paper+paster+film],
 [attach+11,paper+film],[attach+lightSensitive,paper],[total,0]]
const segments=[]
let start=0,r=core,angle=0
for(let k=1;k<changes.length;k++){
 const stop=changes[k][0],h=changes[k-1][1]
 segments.push({start,stop,h,r,angle})
 const end=Math.sqrt(r*r+h*(stop-start)/Math.PI)
 angle+=2*(stop-start)/(r+end)
 r=end;start=stop
}
export const rollRadius=r
const portion=(begin,end,d)=>Math.max(0,Math.min(end-begin,d-begin))
function winding(s,supply){
 const f=Math.max(0,Math.min(total,s))
 const p=segments.find(q=>q.stop>=f)
 // The area swept by paper of thickness h over ds is h*ds. Integrate
 // d-theta=ds/r analytically, including both edges of the attaching tape.
 const square=p.r*p.r+(f-p.start)*p.h/Math.PI
 if(!supply){
   const radius=Math.sqrt(square)
   return {radius,angle:p.angle+2*(f-p.start)/(p.r+radius)}
 }
 const sq=core*core+rollRadius*rollRadius
 const radius=Math.sqrt(sq-square)
 let prior=0
 for(const q of segments){
    if(f<=q.start)break
    const len=portion(q.start,q.stop,f)
    const a=Math.sqrt(sq-q.r*q.r)
    prior+=2*len/(a+Math.sqrt(a*a-len*q.h/Math.PI))
 }
 return {radius,angle:prior}
}

// IMG_4502/4503. Fit both guide centres and the red dots in the
// film plane. The aperture uses the nominal 56 mm square image.
export const feed={lower:-53,upper:38,guide:33.55,centre:-7,red:16.86,dotX:33.81,
 axle:-47.2-axleZ,roller:-.835,surface:.903,tip:10.76}
const {guide,centre,upper,lower,red,axle,roller,surface,tip}=feed
// Allow the pressure spring to yield to the leading film splice and the
// folded paper seal. The splice is on the emulsion side, the seal on the
// printed side. Only the splice changes the wrap radius at the guides.
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
function between(G,lo,hi){
 return ease((G-lo+guide+7)/4)*ease((hi-G+guide+7)/4)
}
const jointLift=G=>paster*between(G,attach-9,attach+11)
export const pressureLift=G=>jointLift(G)+.124*between(G,total-6.67,total-.41)
const gateRadius=surface-roller
const arcRadius=v=>v.radius+.069
// Common external tangent from roll to guide. Mirror in Y for the
// lower spool. The two free spans shorten as the winding grows.
function tangent(bottom,wound,rGuide=gateRadius){
 const span=bottom?centre-guide-lower:upper-centre-guide
 const depth=roller-axle,len=Math.hypot(span,depth)
 const r=arcRadius(wound)
 const theta=Math.atan2(depth,span)-Math.asin((r-rGuide)/len)
 const bridge=Math.sqrt(len*len-(r-rGuide)**2)
 const bend=rGuide*theta
 return {...wound,r,rGuide,theta,bridge,bend,distance:guide+bend+bridge}
}
const atSlot=tangent(false,winding(tip,false))
export const threadPosition=tip+atSlot.distance
export const slotAngle=atSlot.theta
export const aligned=roll.mark+red-centre
const complete=tangent(false,winding(total,false))
export const offGuide=total+complete.distance
// The yellow mark on the driving fork is aligned to the white mark after
// winding the tail (C3 user manual, printed p. 8). The paper is now wholly
// on the upper spool. Extra travel turns this wound roll as a rigid body.
const park=(slotAngle-complete.theta-complete.angle+atSlot.angle)%tau
export const finishRotation=(park+tau)%tau
export const full=offGuide+finishRotation*complete.r
export const tailAngle=complete.theta+finishRotation-tau
export const tailOrigin=total-19.4
const overrun=G=>Math.max(0,G-offGuide)/complete.r
export const resting=12-tangent(true,winding(12,true)).distance
export const gateForFrame=frame=>frame<=0?aligned:frame>=13?full:roll.first+roll.pitch*(frame-1)

function tangentAt(G,bottom){
 const radius=gateRadius+jointLift(G)
 let s=G+(bottom?1:-1)*50,t
 for(let i=0;i<5;i++){
   t=tangent(bottom,winding(bottom?s:Math.max(tip,s),bottom),radius)
   s=G+(bottom?1:-1)*t.distance
 }
 t.s=s
 return t
}
const driveAt=G=>{
 const p=tangentAt(G,false)
 return p.theta+p.angle-atSlot.angle+overrun(G)
}
export const alignTurns=2.8
// Effective reduction estimated from the illustrative lead-in. No C3
// factory gear ratio or serial-specific spool measurement is assumed.
const gear=(driveAt(aligned)-slotAngle)/(tau*alignTurns)
export const crankForGate=G=>(driveAt(G)-slotAngle)/gear
export const travelForFrame=frame=>crankForGate(gateForFrame(frame+1))-crankForGate(gateForFrame(frame))
export function gateBetween(a,b,f){
 if(f<=0)return a
 if(f>=1)return b
 const alpha=driveAt(a)*(1-f)+driveAt(b)*f
 let lo=a,hi=b
 for(let k=0;k<18;k++){
   const v=(lo+hi)/2
   if(driveAt(v)<alpha)lo=v;else hi=v
 }
 return (lo+hi)/2
}

// Invert exactly one turn using the same layers as the crank integral.
function lap(p,bottom){
 const end=bottom?total:0
 if(bottom&&p.s>=total||!bottom&&p.s<=tip)return end
 const sign=bottom?1:-1
 const target=p.angle+sign*tau
 let lo=bottom?p.s:0,hi=bottom?total:Math.min(total,p.s)
 for(let i=0;i<22;i++){
   const s=(lo+hi)/2
   if(winding(s,bottom).angle<target)lo=s;else hi=s
 }
 return (lo+hi)/2
}
export function edgeWidth(s){
 const t=Math.min(1,Math.max(0,Math.min(s-11,total-s+3.25)/10))
 return 17.24+(roll.paperWidth/2-17.24)*t*t*(3-2*t)
}
// Local coordinates of the turns inside the free outer lap, in the
// rotating spool frame. A single winding law drives all three sheets.
export function coilPoint(s,bottom){
 const inside=!bottom&&s<tip
 const q=winding(inside?tip:s,bottom)
 const a=(bottom?0:atSlot.angle)-q.angle
 const r=arcRadius(q)-(inside?tip-s:0)
 return {y:Math.sin(a)*r,z:Math.cos(a)*r,ny:inside?1:Math.sin(a),nz:inside?0:Math.cos(a)}
}
// Return one continuous paper centreline. The outer lap and the tangents
// are the only parts needing a fresh bend during each frame of travel.
export function paperFeed(G){
 const a=tangentAt(G,true),b=tangentAt(G,false)
 const extra=overrun(G)
 const topAngle=b.angle-atSlot.angle+extra
 const first=topAngle<tau?0:lap(b,false)
 const last=lap(a,true)
 function point(row,s){
   const bottom=s>G
   const y=bottom?lower:upper,direction=bottom?-1:1
   const p=bottom?a:b
   const radius=p.rGuide
   const d=Math.abs(G-s)-guide
   if(d<=0){
     row.y=centre+G-s;row.z=roller+radius
   }else if(d<=p.bend){
     const angle=d/radius
     row.y=centre+direction*(guide+Math.sin(angle)*radius)
     row.z=roller+radius*Math.cos(angle)
   }else if(d<=p.bend+p.bridge){
     const t=d-p.bend
     row.y=centre+direction*(guide+Math.sin(p.theta)*radius+t*Math.cos(p.theta))
     row.z=roller+radius*Math.cos(p.theta)-t*Math.sin(p.theta)
   }else{
     const inside=!bottom&&s<tip
     const w=winding(inside?tip:s,bottom)
     const angle=p.theta+(bottom?w.angle-p.angle:p.angle-w.angle+extra)
     const r=arcRadius(w)-(inside?tip-s:0)
     row.y=y+direction*Math.sin(angle)*r
     row.z=axle+Math.cos(angle)*r
   }
   return row
 }
 return {a,b,first,last,point,topAngle,extra,upperAngle:b.theta+topAngle,lowerAngle:a.angle-a.theta}
}
