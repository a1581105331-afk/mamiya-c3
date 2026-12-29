import assert from 'node:assert/strict'
import {spool,roll,rows120,feed,rollRadius,slotAngle,resting,threadPosition,aligned,
        offGuide,full,gateForFrame,gateBetween,crankForGate,travelForFrame,paperFeed,edgeWidth} from '../../src/camera/transport/stock.mjs'

const close=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,a+' vs '+b)
const within=(v,a,b)=>assert.ok(v>=a&&v<=b,String(v))
// ISO 732, dimensions for a straight-flange spool. These are reference
// envelopes, not a claim to a particular manufacturer's tooling.
within(2*spool.half,65.4,66.1)
within(2*spool.inside,62.6,62.9)
within(2*spool.flange,25,25.3)
within(2*spool.bore,5.1,5.5)
within(2*spool.core,11.2,12.1)
within(2*spool.keyHalfWidth,2.2,2.8)
assert.ok(spool.keyLength>=10&&spool.boreDepth>=9)
within(roll.filmWidth,60.7,61.7)
within(roll.paperWidth,roll.filmWidth,2*spool.inside)
within(roll.lightSensitive,820,850)
within(roll.mark,237,277)
within(roll.first-roll.mark,246,250)
assert.ok(roll.total>=1475&&roll.total-roll.attach-roll.lightSensitive>=230)
assert.ok(roll.attach-roll.mark>=190&&roll.attach-roll.mark<=205)
for(const {count,first,pitch} of rows120){
 const half=({8:42,12:28,16:21})[count]
 const last=first+pitch*(count-1)
 assert.ok(first-half>=roll.attach&&last+half<=roll.attach+roll.lightSensitive)
 assert.ok(roll.attach+roll.lightSensitive-last-half>=15)
 assert.ok(pitch>2*half)
}
close(paperFeed(aligned).point({},roll.mark).y,feed.red)
close(paperFeed(threadPosition).upperAngle,slotAngle)
close(crankForGate(threadPosition),0)
close(Math.sin(paperFeed(full).upperAngle-slotAngle),0)
close(Math.cos(paperFeed(full).upperAngle-slotAngle),1)
close(edgeWidth(roll.mark),roll.paperWidth/2)
assert.ok(edgeWidth(0)<19.25)
assert.ok(rollRadius<spool.flange&&rollRadius>spool.core)
for(let i=1;i<=12;i++){
 const at=gateForFrame(i)
 close(at,rows120[1].first+(i-1)*rows120[1].pitch)
 close(paperFeed(at).point({},at).y,feed.centre)
 if(i>=2&&i<=11)assert.ok(travelForFrame(i)<travelForFrame(i-1))
}
const core=spool.core+.033
const cut=(s,start,len)=>Math.max(0,Math.min(len,s-start))
const area=s=>cut(s,0,roll.total)*roll.paper+cut(s,roll.attach,roll.lightSensitive)*roll.film
    +cut(s,roll.attach-9,20)*roll.paster
close(Math.PI*(rollRadius**2-core**2),area(roll.total))
let prev={b:{radius:core},a:{radius:rollRadius}}
let stations=0
for(let frame=-1;frame<=12;frame++){
 const from=frame<0?threadPosition:gateForFrame(frame),to=gateForFrame(frame+1)
 const step=crankForGate(to)-crankForGate(from)
 assert.ok(step>0)
 for(let n=0;n<=89;n++){
   const t=n/89
   const G=gateBetween(from,to,t),p=paperFeed(G)
   close(crankForGate(G),crankForGate(from)+step*t,.00006)
   assert.ok(p.first<p.last&&p.first>=0&&p.last<=roll.total)
   for(const q of [p.a,p.b])within(q.radius,core-1e-6,rollRadius+1e-6)
   assert.ok(p.a.radius<=prev.a.radius+1e-6&&p.b.radius>=prev.b.radius-1e-6)
   close(Math.PI*(p.b.radius**2-core**2),area(p.b.s),.00001)
   close(Math.PI*(rollRadius**2-p.a.radius**2),area(p.a.s),.00001)
   // Continuity of position and tangent on each side of both guides.
   for(const [q,sign] of [[p.a,1],[p.b,-1]])for(const distance of [0,q.bend,q.bend+q.bridge]){
     const s=G+sign*(feed.guide+distance),h=.0002
     if(s<=feed.tip+.05||s>=roll.total||s<=p.first+h||s>=p.last-h||G>=offGuide)continue
     const left=p.point({},s-h),mid=p.point({},s),right=p.point({},s+h)
     close(Math.hypot(left.y-right.y,left.z-right.z),2*h,.000005)
     assert.ok(Math.hypot(left.y-2*mid.y+right.y,left.z-2*mid.z+right.z)<.000005)
   }
   prev=p;stations++
 }
}
const parked=paperFeed(full)
for(let n=0;n<=21;n++){
 const p=paperFeed(offGuide+(full-offGuide)*n/21)
 for(const s of [p.first,roll.total-11.85,roll.total]){
   const v=p.point({},s),w=parked.point({},s)
   const r=a=>Math.hypot(a.y-feed.upper,a.z-feed.axle)
   close(r(v),r(w))
 }
}
for(let i=0;i<=87;i++){
 const p=paperFeed(resting+(threadPosition-resting)*i/87)
 close(p.upperAngle,slotAngle)
}
console.log('120 film passed. '+stations+' feed positions, two guide tangencies, three number tracks, conserved stock area and aligned driver.')
