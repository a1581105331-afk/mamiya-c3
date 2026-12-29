// node tests/browser/unload.test.mjs — exercise the source model without rebuilding either HTML entry.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'

const {outputFiles}=await build({
  stdin:{resolveDir:import.meta.dirname,contents:`
    import * as T from 'three'
    import {CameraC3} from '../../src/camera/mechanics.mjs'
    import {buildModel} from '../../src/camera/model.mjs'
    import {filmTimes} from '../../src/camera/transport/film.mjs'
    import {spool} from '../../src/camera/transport/stock.mjs'
    const m=buildModel(document.createElement('canvas')), c=new CameraC3()
    const get=name=>m.body.getObjectByName(name)
    const empty=get('120 · Empty spool'),pack=get('120 supply roll')
    const tail=get('120 exposed backing and gummed seal')
    const paper=get('120 backing paper'), layers=get('Wound leader')
    const act=a=>{
      const r=c.act(a)
      if(!r.ok)throw Error(a+' '+r.message)
      m.react(a,c,true)
    }
    function view(t=1,animate=false){
      m.update(c,start+filmTimes.unload*t,animate?1/60:3)
      const pos=layers.geometry.attributes.position
      let radius=0
      if(layers.visible)for(let i=0;i<layers.geometry.drawRange.count;i++){
        const j=layers.geometry.index.getX(i)
        radius=Math.max(radius,Math.hypot(pos.getY(j),pos.getZ(j)))
      }
      return {
        step:c.filmStep, next:c.backAction, lowerY:empty.position.y,
        emptyAction:empty.userData.action, rollAction:pack.userData.action,
        upperY:pack.position.y,z:pack.position.z,tilt:pack.rotation.y,
        visible:pack.visible,seal:tail.visible,paper:paper.visible,
        wrapped:layers.visible,thickness:radius-spool.core
      }
    }
    for(let i=0;i<12;i++){act('wind');act('cock');act('fire')}
    act('wind');act('latch');act('latch')
    let start=performance.now()
    const full=view()
    act('unload')
    start=performance.now()
    const lift=view(.30,true),out=view(.62,true),removed=view(1,true)
    act('transfer');act('insertRoll');act('thread')
    const threaded=view()
    act('align')
    const ready=view()
    act('door');act('latch');view()
    // Closing the real hinge leaves the film path inside the hollow body.
    const door=get('Hinged 120 back')
    m.body.updateMatrixWorld()
    const closed=!c.doorOpen&&!c.latchUnlocked&&Math.abs(door.parent.rotation.x)<.001
    function beam(x,y,z,dy,dz){
      const r=new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(0,dy,dz))
      const h=r.intersectObject(m.body,true).find(hit=>{
        for(let o=hit.object;o;o=o.parent)if(!o.visible)return false
        return true
      })
      return [h.object.name,h.point.y,h.point.z]
    }
    const film=beam(.1,-7,19,0,-1),mirror=beam(.1,43,19,0,-1)
    const ground=beam(.1,43.1,mirror[2],1,0)
    for(let i=0;i<3;i++)act('advance')
    act('unlock');view();m.body.updateMatrixWorld()
    const baffle=beam(.1,-7,19,0,-1)
    window.result={full,lift,out,removed,threaded,ready,closed,film,mirror,ground,baffle}
  `},bundle:true,write:false
})
const browser=await chromium.launch({
  executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
})
try{
  const page=await browser.newPage()
  page.on('pageerror',e=>console.error(e.message))
  await page.addScriptTag({content:outputFiles[0].text})
  const {full,lift,out,removed,threaded,ready,closed,film,mirror,ground,baffle}=await page.evaluate(()=>window.result)
  assert.equal(full.next,'unload')
  assert.equal(full.rollAction,'unload')
  assert.equal(full.step,-1)
  assert.ok(full.visible&&full.seal&&!full.paper&&!full.wrapped)
  assert.equal(full.upperY,38)
  for(const frame of [full,lift,out,removed])assert.equal(frame.lowerY,-53)
  assert.ok(lift.tilt>0&&lift.z>full.z&&out.z>lift.z)
  assert.ok(removed.step===0&&!removed.visible&&!removed.seal)
  assert.equal(removed.emptyAction,'transfer')
  assert.equal(threaded.lowerY,38)
  assert.equal(threaded.upperY,-53)
  assert.ok(threaded.paper&&!threaded.seal&&!threaded.wrapped)
  assert.ok(ready.wrapped&&ready.thickness>.35&&ready.thickness<.81&&closed)
  assert.equal(film[0],'120 backing paper')
  assert.equal(mirror[0],'45 degree folding mirror')
  assert.equal(ground[0],'Frosted screen substrate')
  assert.ok(Math.abs(mirror[2]-film[2]-(ground[1]-mirror[1]))<1.5)
  assert.notEqual(baffle[0],film[0])
  assert.ok(baffle[2]>10&&baffle[2]<17)
  console.log('120 roll passed: finished paper, extraction, empty spool, reloading, thickness and closure.')
}finally{await browser.close()}
