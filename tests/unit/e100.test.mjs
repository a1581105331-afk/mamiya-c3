import assert from 'node:assert/strict'
import {CameraC3,stops,speeds} from '../../src/camera/mechanics.mjs'
import {density,channel,illumination,meter,focusAt,releaseBlock} from '../../src/film/e100.mjs'
import {combination} from '../../src/film/emulsion.mjs'
import {finishAdvance,switchPair} from '../../src/film/shooting.mjs'
import {drawMM} from '../../src/camera/dimensions.mjs'
import {subjectDistance,frontPlane} from '../../src/optics/focus.mjs'

const s=new CameraC3()
s.light=illumination(4921,'lake')
assert.deepEqual(s.light,illumination(4921,'lake'))
assert.notEqual(s.light.ev,illumination(926842,'lake').ev)
assert.notEqual(s.light.i,illumination(4921,'lake',1).i)
for(const c of [0,1,2]){
 assert.ok(density(-3,c)>3)
 assert.ok(density(0,c)<.18)
 assert.ok(Math.abs(channel(1,c)-117)<=1)
 for(let i=-240;i<180;i++){
   assert.ok(channel(2**(i/30),c)<=channel(2**((i+1)/30),c))
 }
}
const pairs=combination()
for(const c of [0,1,2]){
 for(let i=-2;i<=2;i+=.125){
   const one=channel(2**i,c)
   assert.ok(Math.abs(pairs[c][one*257]-channel(2**(i+1),c))<=2)
   assert.equal(pairs[c][one*256+117],pairs[c][117*256+one])
 }
}
const d=meter(s).delta
s.speed=250
assert.ok(Math.abs(meter(s).delta+1-d)<1e-12)
s.aperture=4
assert.ok(Math.abs(meter(s).delta-d)<.035)
s.speed='B';s.bulbSeconds=.004
assert.ok(Math.abs(meter(s).delta-d)<.035)
s.bulbSeconds=1;s.speed=125
for(const action of ['fire','trip']){
 for(const mode of ['multi','roll']){
   s.mode=mode
   assert.ok(releaseBlock(s,action))
   s.cocked=true
   assert.ok(releaseBlock(s,action))
   for(const field of ['unlocked','detached','cap','needsLock','doorOpen','latchUnlocked','catchOpen','crank']){
     const body={...s,frame:1,[field]:true}
     assert.ok(releaseBlock(body,action),field)
   }
   assert.ok(releaseBlock({...s,frame:1,loaded:false},action))
   assert.ok(releaseBlock({...s,frame:1,cocked:false},action))
   assert.ok(releaseBlock({...s,frame:13},action))
 }
}
s.cocked=false
s.mode='roll'
assert.equal(finishAdvance(s).ok,true)
assert.equal(s.frame,1)
assert.equal(finishAdvance(s).ok,false)
assert.equal(s.frame,1)
s.focus=focusAt(80,1150)
let initial=s.focus
for(const lens of [105,80]){
 assert.ok(switchPair(s,lens).ok)
 assert.equal(s.lens,lens)
 assert.ok(!s.unlocked&&!s.detached&&!s.safety&&!s.catchOpen)
 assert.ok(Math.abs(subjectDistance(lens,drawMM(s.focus,lens))-1150)<5)
 for(const distance of [625,800,1200,2520]){
   const ext=drawMM(focusAt(lens,distance),lens)
   const object=subjectDistance(lens,ext)-frontPlane(lens,ext)
   assert.ok(Math.abs(1/lens-1/object-1/(lens+ext))<1e-9)
 }
 for(const f of stops(lens)){
   for(const e of [0,.1,.4,1]){
     const a=meter({...s,focus:e,aperture:f})
     assert.ok(a.loss>=0&&a.loss<=1.7)
     const next=meter({...s,focus:e,aperture:a.best.aperture,speed:a.best.speed})
     assert.ok(Math.abs(next.delta)<.57)
     assert.ok(speeds.includes(a.best.speed))
   }
 }
}
assert.ok(Math.abs(s.focus-initial)<.002)
for(let j=1;j<=12;j++){
 assert.equal(s.frame,j)
 assert.ok(releaseBlock(s))
 s.act('cock')
 assert.equal(releaseBlock(s),'')
 assert.equal(s.act('fire').taken,true)
 assert.ok(releaseBlock(s))
 assert.ok(finishAdvance(s).ok)
}
assert.equal(s.frame,13)
console.log('E100: reversal density, exposure, time, light, bellows, pairing, no dry release, 12 frames.')
