import {railX} from '../../src/camera/dimensions.mjs'
// Run with node tests/unit/mechanics.test.mjs (also supports Node 14).
import assert from 'assert'
import {seatZ,seatY,hingeX,hingeZ,catchSlot,stopFace,interlockPose} from '../../src/camera/lens/catch.mjs'
import { CameraC3, speeds, stops } from '../../src/camera/mechanics.mjs'

let cases = 0
function test(name, run) {
  const camera = new CameraC3()
  function step(action, expected, value) {
    const result = camera.act(action, value)
    assert.strictEqual(result.ok, expected, `${name}: ${action} — ${result.message}`)
    assert.ok(typeof result.message === 'string' && result.message.length)
    return result.taken === true
  }
  run(camera, (a, v) => step(a, true, v), (a, v) => step(a, false, v))
  cases++
}

test('Aligned roll, independent crank and shutter', (c, act, deny) => {
  assert.deepStrictEqual({ ...c }, {
    asa:100,safety:false,catchOpen:false,detached:false,cap:false,crank:0,sport:false,cable:false,flash:false,mx:'X',redWindow:false,
    latchUnlocked:false,doorOpen:false,filmStep:4,loaded:true,needsLock:false,
    frame: 0, mode: 'roll', locked: false, exposures: 0, hood: false, magnified: false, focus: 0,
    unlocked: false, lens: 80, aperture: 5.6, speed: 125, cocked: false,
  })
  act('hood')
  assert.ok(c.hood)
  act('hood')
  act('cock')
  deny('cock')
  deny('fire')
  assert.ok(!c.locked && c.cocked)
  act('wind')
  deny('wind')
  assert.ok(c.cocked && !c.hood)
  assert.ok(act('fire'))
  assert.ok(c.locked && !c.cocked && c.exposures === 1)
  act('cock')
  deny('fire')
  act('wind')
  assert.ok(c.frame === 2 && !c.locked && c.cocked && c.exposures === 0)
})

test('Missed cocking, rescued by lens trip', (c, act, deny) => {
  act('wind')
  assert.ok(!deny('fire'))
  assert.ok(c.locked && c.exposures === 0)
  deny('trip')
  act('cock')
  deny('fire')
  assert.ok(act('trip'))
  assert.ok(c.locked && !c.cocked && c.exposures === 1)
  deny('fire')
  act('wind')
  assert.strictEqual(c.frame, 2)
})

test('Missed cocking, rescued by multi', (c, act, deny) => {
  act('wind')
  deny('fire')
  act('multi')
  act('multi')
  act('cock')
  deny('fire')
  act('multi')
  assert.ok(act('fire'))
  act('multi')
  assert.ok(c.locked && c.exposures === 1 && c.mode === 'roll')
  deny('fire')
  act('wind')
  assert.strictEqual(c.frame, 2)
})

test('Missed cocking, blank skipped by winding', (c, act, deny) => {
  act('wind')
  deny('fire')
  act('wind')
  assert.ok(c.frame === 2 && !c.locked && !c.cocked && c.exposures === 0)
})

test('Multi exposures require individual cocking', (c, act, deny) => {
  act('wind')
  act('multi')
  deny('wind')
  for (let i = 1; i <= 3; i++) {
    act('cock')
    assert.ok(act('fire'))
    deny('fire')
    assert.ok(c.frame === 1 && c.exposures === i && !c.cocked)
  }
  act('multi')
  act('cock')
  deny('fire')
  act('wind')
  assert.ok(c.frame === 2 && c.cocked && !c.locked && c.exposures === 0)
})

test('Lens trip cannot release the film transport', (c, act, deny) => {
  act('wind')
  act('cock')
  assert.ok(act('trip'))
  assert.ok(!c.locked && c.exposures === 1)
  deny('wind')
  deny('fire')
  assert.ok(c.locked && c.exposures === 1)
  act('wind')
})

test('Dry firing in multi does not create photos or count frames', (c, act) => {
  act('multi')
  act('cock')
  assert.ok(!act('fire'))
  assert.ok(!c.locked && !c.cocked && c.exposures === 0 && c.frame === 0)
})

test('A complete 120 roll and reload', (c, act, deny) => {
  for (let frame = 1; frame <= 12; frame++) {
    act('wind')
    assert.ok(c.frame === frame && !c.locked && !c.cocked && c.exposures === 0)
    deny('wind')
    act('cock')
    assert.ok(act('fire'))
    assert.ok(c.exposures === 1 && c.locked)
  }
  act('wind')
  assert.ok(c.frame === 13 && !c.locked && c.exposures === 0)
  deny('wind')
  deny('fire')
  act('multi')
  act('cock')
  act('reload')
  assert.ok(c.mode === 'roll' && c.frame === 0 && !c.locked && c.cocked)
  act('wind')
  assert.ok(act('fire'))
  act('reload')
  assert.ok(c.frame === 0 && !c.locked && c.exposures === 0)
})

test('The last wind leaves the exposed 120 roll on the upper shaft', (c,act,deny)=>{
  deny('unload')
  for(let frame=1;frame<=12;frame++){
    for(let i=0;i<4;i++)act('advance')
    act('cock');act('fire')
  }
  assert.strictEqual(c.handleLabel,'展开收卷')
  act('advance');act('advance')
  assert.strictEqual(c.frame,13)
  deny('latch');deny('unload')
  act('advance');act('advance')
  act('latch');deny('unload');act('latch')
  assert.ok(c.doorOpen&&!c.loaded&&c.frame===0&&c.filmStep===-1)
  assert.strictEqual(c.backAction,'unload')
  assert.strictEqual(c.backLabel,'取出上仓成卷')
  for(const step of ['transfer','insertRoll','thread','align','fire','advance','door','reload'])deny(step)
  act('unload');deny('unload')
  assert.strictEqual(c.filmStep,0)
  for(const step of ['transfer','insertRoll','thread','align','door','latch']){
    assert.strictEqual(c.backAction,step);act(step)
  }
  for(let i=0;i<3;i++)act('advance')
  assert.strictEqual(c.frame,1)
  assert.ok(!c.crank&&c.loaded&&!c.doorOpen&&!c.latchUnlocked)
})

test('Bulb detent stays with its lens and obeys the release lock', (c,act,deny)=>{
  act('speed','B');deny('speed','b')
  act('wind');act('cock');act('fire')
  assert.strictEqual(c.exposures,1);deny('fire')
  for(const expected of [125,'B']){
    for(const step of ['unlock','safety','catch','lift','swap','catch','unlock'])act(step)
    assert.strictEqual(c.speed,expected)
  }
})

test('Short pin, pivoted stop and spring-wire clearance',()=>{
  for(const args of [[0,0,0,1],[0,1,0,1],[10,1,1,1],[0,1,.5,1]]){
    const pose=interlockPose(...args)
    assert.strictEqual(pose.drop,0)
    assert.strictEqual(Math.abs(pose.swing),0)
  }
  const held=interlockPose(0,0,0,0),released=interlockPose(0,1,1,0)
  assert.equal(interlockPose(15,0,0,0).pinTip,held.pinTip)
  assert.ok(released.pinTip>held.pinTip+3&&released.pinTip<held.pinTip+6)
  const land=([u,v],a)=>[u*Math.cos(a)-v*Math.sin(a)-5.56,u*Math.sin(a)+v*Math.cos(a)+54.02]
  const gap=a=>Math.min(...stopFace.map(point=>{
    const [z,y]=land(point,a)
    return Math.hypot(y-seatY,z-seatZ)-.79-.081
  }))
  assert.ok(gap(0)<.23)
  for(let k=0;k<=100;k++)assert.ok(gap(interlockPose(0,1,k/100,0).angle)>0)
  assert.ok(Math.max(...stopFace.map(point=>land(point,released.angle)[0]))<seatZ-1)
  const profile=[]
  catchSlot((x,y)=>profile.push([x-1,y]),(cx,cy,x,y)=>{
    const [u,v]=profile[profile.length-1]
    for(let i=1;i<=24;i++){
      const t=i/24,q=1-t
      profile.push([q*q*u+2*t*q*(cx-1)+t*t*(x-1),q*q*v+2*t*q*cy+t*t*y])
    }
  })
  // Intersect the rotated shaft with three planes through the casting.
  // Sample the return stroke as well, including the lip and corner radii.
  for(let k=0;k<=480;k++){
    const {swing,down}=interlockPose(0,1,1,1-Math.abs(k/240-1))
    if(swing<-.17)continue
    const C=Math.cos(swing),S=Math.sin(swing)
    for(const x of [railX-1.71,railX,railX+1.79]){
      const u=(x-hingeX-S*(seatZ-hingeZ))/C
      const z=hingeZ-S*u+C*(seatZ-hingeZ)
      const y=66.29+u*Math.tan(down)+(seatY-66.29)/Math.cos(down)
      const margin=.905/(C*Math.cos(down))+.24
      for(let i=1;i<profile.length;i++){
        const [a,b]=profile[i-1],dz=profile[i][0]-a,dy=profile[i][1]-b
        const t=Math.max(0,Math.min(1,((z-a)*dz+(y-b)*dy)/(dz*dz+dy*dy)))
        assert.ok(Math.hypot(z-a-dz*t,y-b-dy*t)>margin,'shaft overlaps the slot at sample '+k)
      }
    }
  }
})

test('The paired shutter board can only leave an open, released catch', (c,act,deny)=>{
 deny('safety');deny('catch');deny('lift');deny('swap')
 act('asa');assert.strictEqual(c.asa,200);assert.ok(!c.unlocked)
 act('unlock');deny('catch');deny('lift');deny('swap')
 act('safety');deny('swap');deny('safety')
 act('catch');deny('unlock');deny('swap')
 act('lift');deny('catch');deny('unlock');deny('fire');deny('focus',.3)
 act('lift');act('catch');act('unlock')
 assert.ok(!c.safety&&!c.catchOpen&&!c.detached&&c.lens===80)
 act('cap');act('mx');act('unlock');act('safety');act('catch');act('lift')
 act('swap');assert.ok(c.lens===105&&!c.cap&&c.mx==='X')
 deny('cap');act('lift');act('swap')
 assert.ok(c.cap&&c.mx==='M'&&c.lens===80)
})

test('Light baffle, lens memory, and body interlock', (c, act, deny) => {
  act('wind')
  act('focus', 0.5)
  deny('unlock')
  deny('swap')
  act('focus', 0)
  act('aperture', 2.8)
  act('speed', 500)
  act('cock')
  act('unlock')
  deny('fire')
  deny('trip')
  deny('focus', 0.2)
  assert.ok(c.cocked && c.unlocked && !c.locked && c.exposures === 0)
  act('safety');act('catch');act('lift');act('swap');act('catch')
  assert.ok(c.unlocked && !c.cocked && c.lens === 105 && c.speed === 125 && c.aperture === 5.6)
  deny('fire')
  act('unlock')
  deny('aperture', 2.8)
  act('aperture', 3.5)
  act('speed', 30)
  act('cock')
  assert.ok(act('fire'))
  act('unlock')
  act('safety');act('catch');act('lift');act('swap');act('catch')
  assert.ok(c.lens === 80 && c.speed === 500 && c.aperture === 2.8 && c.cocked)
  act('unlock')
  deny('fire')
  assert.ok(c.locked && c.exposures === 1)
  act('unlock')
  act('safety');act('catch');act('lift');act('swap');act('catch')
  assert.ok(c.lens === 105 && c.speed === 30 && c.aperture === 3.5 && !c.cocked)
})

test('Detents, focus limits, and invalid inputs', (c, act, deny) => {
  assert.deepStrictEqual(speeds, ['B', 1, 2, 4, 8, 15, 30, 60, 125, 250, 500])
  assert.deepStrictEqual(stops(80), [2.8, 4, 5.6, 8, 11, 16, 22, 32])
  assert.deepStrictEqual(stops(105), [3.5, 4, 5.6, 8, 11, 16, 22, 32])
  for (const speed of speeds) act('speed', speed)
  for (const stop of stops(c.lens)) act('aperture', stop)
  act('focus', 1)
  for (const value of [-1, 1.1, NaN, null, '0', Infinity]) deny('focus', value)
  deny('aperture', 1.4)
  deny('speed', 400)
  deny('unknown')
  assert.ok(c.focus === 1 && c.speed === 500 && c.aperture === 32)
})

test('Finder loupe folds down before closing the hood', (c, act, deny) => {
  deny('magnifier')
  act('hood')
  act('magnifier')
  assert.ok(c.hood && c.magnified)
  act('hood')
  assert.ok(!c.hood && !c.magnified)
})

test('Advance has separate fold, wind, return and park stops', (c, act, deny)=>{
 act('advance');assert.strictEqual(c.frame,0)
 deny('fire');act('advance')
 assert.strictEqual(c.frame,1);assert.strictEqual(c.cocked,false)
 deny('fire');act('advance');assert.strictEqual(c.frame,1)
 act('advance');assert.strictEqual(c.crank,0)
 act('cock');assert.strictEqual(c.cocked,true)
 act('fire');assert.strictEqual(c.cocked,false)
})
test('Rear lock, film indication and loading', (c, act, deny)=>{
 act('redWindow');assert.ok(c.redWindow)
 act('latch');deny('fire');act('latch');assert.ok(c.doorOpen&&!c.loaded)
 assert.strictEqual(c.filmStep,0)
 deny('advance');deny('door');deny('reload');deny('insertRoll')
 act('multi');deny('transfer');act(c.backAction)
 for(const [i,key] of ['transfer','insertRoll','thread','align'].entries()){
   assert.strictEqual(c.backAction,key)
   assert.strictEqual(c.loaded,false)
   deny('fire');deny('door');deny('advance')
   if(key!=='align')deny('align')
   act(key);deny(key)
   assert.strictEqual(c.filmStep,i+1)
 }
 assert.strictEqual(c.crank,1)
 assert.strictEqual(c.frame,0)
 deny('advance');deny('multi')
 act('door')
 assert.ok(c.needsLock);deny('advance');act('latch')
 assert.ok(c.loaded&&!c.doorOpen&&!c.latchUnlocked)
 assert.strictEqual(c.handleLabel,'顺转过片')
 act('advance')
 assert.strictEqual(c.frame,1);assert.strictEqual(c.crank,2)
 deny('fire');act('advance');act('advance')
 assert.strictEqual(c.crank,0);assert.strictEqual(c.frame,1)
 assert.ok(!c.cocked)
})
test('Cable, sync lead and frame finder', (c, act, deny)=>{
 act('toggleFlash');deny('unlock');act('mx');assert.strictEqual(c.mx,'M')
 act('toggleFlash');act('toggleCable');assert.ok(c.cable)
 act('sports');assert.ok(c.magnified&&c.hood&&c.sport)
 act('magnifier');assert.ok(c.sport&&!c.magnified)
 act('magnifier');act('sports');assert.ok(!c.sport&&c.magnified)
 act('hood');assert.ok(!c.magnified&&!c.hood&&!c.sport)
})

console.log(`Mamiya C3: ${cases} mechanical scenarios passed`)
