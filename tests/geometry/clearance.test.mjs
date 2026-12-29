// Exercise the procedural meshes directly. A dark material painted on top
// of the slide would still fail the first-hit test at the roller seat.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'

const entry=`
import * as T from 'three'
import {parkedStandard,cheekZ,halfCheekDepth,maxDraw,wheelZ} from '../../src/camera/dimensions.mjs'
import {CameraC3} from '../../src/camera/mechanics.mjs'
import {indexPanels} from '../../src/ui/picking.mjs'
import {buildModel} from '../../src/camera/model.mjs'
import {MeshBVH} from 'three-mesh-bvh'
import {makeAccessories} from '../../src/camera/accessories.mjs'

window.verify=()=>{
  const camera=buildModel(document.createElement('canvas'))
  const {body,panel,flashSocket,cableSocket}=camera
  indexPanels(body)
  const pocket=body.getObjectByName('Crank roller recess')
  const floor=pocket.getObjectByName('Recess floor')
  const index=body.getObjectByName('25 · Fixed m and ft index')
  const rails=['Right upper slide','Slotted crank-side slide','Scale-side rack','Crank-side rack','25–26 · Sliding scales'].map(n=>body.getObjectByName(n))
  const wheels=['Focus wheel left','Focus wheel right'].map(n=>body.getObjectByName(n))
  const ray=new T.Raycaster()
  ray.firstHitOnly=true
  const v=new T.Vector3()
  let samples=0
  for(const open of [false,true]){
    const state=new CameraC3()
    for(const a of open?['latch','latch','transfer','insertRoll','thread','align']:['advance']){
      if(!state.act(a).ok)throw Error(a)
      camera.react(a,state)
    }
    for(const focus of [0,.01,.03,.05,.07,.085,.09,.095,.105,.5,1]){
      state.focus=focus
      camera.update(state,performance.now()+20000,4)
      body.updateMatrixWorld(true)
      if(Math.abs(panel.position.z-parkedStandard-focus*maxDraw[80])>.001)throw Error('Wrong draw')
      for(const wheel of wheels)if(Math.abs(wheel.getWorldPosition(v).z-wheelZ)>.001)throw Error('Drifting focus shaft')
      // The upper slides run inside the cheeks. The racks run underneath,
      // in the bed projecting forward of the cheek. The teeth must span
      // the shaft centreline at both limits, including the uncut front lip.
      for(const slide of rails){
        const rack=slide.name.endsWith('rack')
        const track=new T.Box3().setFromObject(rack?slide.children.at(-1):slide,true)
        if(rack){
          if(track.min.z>wheelZ-2||track.max.z<wheelZ+2)throw Error('Rack disengaged '+[slide.name,focus])
        }else if(track.min.z>cheekZ+halfCheekDepth-.35)throw Error('Slide free of body '+slide.name)
      }
      // The distance tick marks lie behind the skin plane, inside a rebate.
      // A cheek or grip over the opening must fail even if the scale still moves.
      const sight=new T.Box3().setFromObject(index,true)
      sight.max.x=100
      const obstacles=[]
      body.traverseVisible(o=>{
        if(o.isMesh&&sight.intersectsBox(new T.Box3().setFromObject(o)))obstacles.push(o)
      })
      ray.ray.direction.set(-1,0,0)
      for(const mark of [2.56,5.14,7.91,11.28,15.48,20.16,24.44,28.86]){
        ray.ray.origin.set(1.01,-mark,30).applyMatrix4(index.matrixWorld)
        const visible=ray.intersectObjects(obstacles,false)[0]?.object
        if(!visible||!index.getObjectById(visible.id))throw Error('Covered m scale '+[open,focus,mark])
      }
      // Select candidate meshes only once per pose.
      const box=new T.Box3(new T.Vector3(-5,-5,-2),new T.Vector3(5,5,10)).applyMatrix4(pocket.matrixWorld)
      const candidates=[]
      body.traverseVisible(o=>{
        if(o.isMesh&&box.intersectsBox(new T.Box3().setFromObject(o)))candidates.push(o)
      })
      ray.ray.direction.set(0,0,-1).transformDirection(pocket.matrixWorld)
      for(let x=-20;x<=20;x++)for(let y=-20;y<=20;y++){
        if(x*x+y*y>400)continue
        ray.ray.origin.set(x/4,y/4,10).applyMatrix4(pocket.matrixWorld)
        const hit=ray.intersectObjects(candidates,false)[0]
        if(hit?.object!==floor)throw Error('Obstructed crank seat at '+[open,focus,x/4,y/4,hit?.object.name])
        samples++
      }
    }
  }
  const gear=makeAccessories(body,panel,cableSocket,flashSocket)
  const plug=body.getObjectByName('PC terminal plug')
  const state=new CameraC3()
  for(const lens of [80,105]){
    state.lens=lens
    for(const focus of [0,.5,1]){
      state.focus=focus
      camera.update(state,performance.now()+20000,4)
      const extension=panel.position.z-parkedStandard
      gear.sync({flash:true,extension})
      const port=plug.parent
      if(!port.parent.visible||!port.getObjectByName('21 · Bent sync bracket'))throw Error('Inactive lens socket')
      port.getWorldDirection(v)
      if(v.x<.8||v.y<.4||Math.abs(v.z)>.01)throw Error('Tube must run up and right along the lens board')
      if(!plug.visible||plug.position.length()>.001)throw Error('Plug did not seat')
      gear.sync({flash:false,extension,dt:.2})
      if(plug.position.z<3||plug.position.x||plug.position.y)throw Error('Off-axis plug removal')
      gear.sync({flash:false,extension})
      if(plug.visible)throw Error('Plug did not release')
      const union=cableSocket.getObjectByName('Tapered release coupling')
      const rod=union.getObjectByName('Release · push rod')
      gear.sync({cable:true,extension,dt:.425})
      if(!union.visible||union.position.z<=0)throw Error('Missing cable insertion travel')
      for(const mix of [0,.25,.5,1]){
        gear.sync({cable:true,press:mix,extension})
        if(union.position.z!==0)throw Error('Threaded fitting not seated')
        camera.release.position.y=-5.2*mix
        body.updateMatrixWorld(true)
        ray.ray.origin.set(0,0,-4.602).applyMatrix4(rod.matrixWorld)
        ray.ray.direction.set(0,0,-1).transformDirection(rod.matrixWorld)
        const tab=ray.intersectObject(camera.release,true)[0]
        if(!tab||tab.distance>.04)throw Error('Plunger missed tab at '+[focus,mix,tab?.distance])
      }
      camera.release.position.y=0
      gear.sync({cable:false,extension})
      if(union.visible)throw Error('Cable ferrule did not retract')
    }
  }
  // Continuous loading into the formed channel, followed by clamping
  // and PC-plug travel. Query real triangle pairs in the shoe coordinate
  // frame even when their world-space bounds overlap.
  const shoe=body.getObjectByName('28 · Cold shoe')
  const foot=body.getObjectByName('Shoe lock')
  const nut=body.getObjectByName('Flash · locking nut')
  const flash=body.getObjectByName('Cold shoe flash')
  const fixed=[],slider=[]
  shoe.traverse(o=>{
    if(o.isMesh)fixed.push([o,new MeshBVH(o.geometry,{indirect:true})])
  })
  foot.traverse(o=>{if(o.isMesh)slider.push(o)})
  const transform=new T.Matrix4()
  for(const lit of [true,false]){
    let prev
    for(let i=0;i<=90;i++){
      gear.sync({flash:lit,extension:panel.position.z-parkedStandard,dt:i?.011:0})
      body.updateMatrixWorld(true)
      const now=[flash.position.z,nut.position.z,plug.position.z]
      if(prev&&now.some((v,k)=>lit?v>prev[k]+1e-7:v<prev[k]-1e-7))
        throw Error('Reversal in accessory sequence')
      if(prev&&now.filter((v,k)=>Math.abs(v-prev[k])>.005).length>1)
        throw Error('Slide, lock and plug must operate successively')
      prev=now
      for(const [a,bvh] of fixed){
        for(const b of slider){
          transform.copy(a.matrixWorld).invert().multiply(b.matrixWorld)
          if(bvh.intersectsGeometry(b.geometry,transform))throw Error('Flash collision '+[i,a.name||a.position.toArray(),b.name||b.position.toArray()])
        }
      }
    }
  }
  return samples
}
`
const {outputFiles}=await build({stdin:{contents:entry,resolveDir:import.meta.dirname},bundle:true,write:false})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'})
try{
  const page=await browser.newPage()
  await page.addScriptTag({content:outputFiles[0].text})
  console.log(await page.evaluate(()=>window.verify()),'crank seat rays passed. Scale, shafts and slide engagement passed. Both lens sockets, plugs and shutter plunger passed. 182 cold shoe poses cleared.')
}finally{await browser.close()}
