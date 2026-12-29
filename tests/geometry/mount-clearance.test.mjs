// Sweep the production assemblies, including the curved spring after
// deformation. Triangle tests cover surfaces that never appear in a
// straight-on product view. Numerical thresholds apply to the model only.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
const entry=`
import * as T from 'three'
import {CameraC3} from '../../src/camera/mechanics.mjs'
import {buildModel} from '../../src/camera/model.mjs'
import {MeshBVH} from 'three-mesh-bvh'
import {closed} from '../../src/camera/standard-geometry.mjs'
import {tripAngle,releaseStroke} from '../../src/camera/trip.mjs'
import {catchTiming} from '../../src/camera/lens/catch.mjs'
import {visibleSurfaces} from '../../src/ui/visibility.mjs'
window.verify=dense=>{
 const model=buildModel(document.createElement('canvas')),state=new CameraC3()
 const {body,panel,pair,release}=model,find=name=>body.getObjectByName(name)
 const retaining=find('24 · Lens-shutter assembly catch'),spring=find('Continuous lens retaining spring')
 const shield=find('Film shield during lens change')
 const stage=new T.Scene(),camera=new T.PerspectiveCamera(16,1,1,2100)
 stage.add(body)
 camera.position.z=660;camera.updateMatrixWorld()
 const visibility=visibleSurfaces(stage)
 const rel=new T.Matrix4(),pos=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),last=new T.Vector3()
 const tree=g=>g.boundsTree??(g.boundsTree=new MeshBVH(g,{indirect:true}))
 const visible=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true}
 const label=o=>o.name||o.parent.name+' '+o.parent.children.indexOf(o)
 const parts=(root,...skip)=>{
   const out=[]
   function visit(o){
     if(skip.includes(o))return
     if(o.isMesh){
       const g=o.geometry
       if(!g.boundingBox)g.computeBoundingBox()
       out.push({o,g,box:new T.Box3()})
     }
     for(const p of o.children)visit(p)
   }
   visit(root)
   return out
 }
 const stop=parts(retaining),unit=parts(pair),fixed=parts(panel,retaining,pair,release),button=parts(release)
 const other=button.concat(fixed)
 const roller=find('Body release · roller')
 let pairs=0,flexed=-1,springs=0,lifts=0,presses=0
 let test=''
 function update(){
   body.updateMatrixWorld(true)
   const g=spring.geometry
   if(flexed!==g.attributes.position.version){
     // A static acceleration tree must never be reused on a moving wire.
     g.boundsTree?.refit()
     flexed=g.attributes.position.version
     const p=g.attributes.position,{rings,stride:step,edge,hub}=spring.userData.wire
     let length=2*edge
     for(let i=0;i<rings*step;i+=step){
       a.fromBufferAttribute(p,i)
       b.fromBufferAttribute(p,i+9)
       if(Math.abs(a.distanceTo(b)-1.58)>.00003)throw Error('Wire diameter '+test)
       a.add(b).multiplyScalar(.5)
       if(i===0||i===(rings-1)*step){
         const d=a.distanceTo(b.fromBufferAttribute(p,hub+(i?1:0)))
         if(Math.abs(d-edge)>.00002)throw Error('Wire end '+test)
       }
       if(i)length+=a.distanceTo(last)
       last.copy(a)
     }
     if(Math.abs(length-spring.userData.neutralLength)>.0004)throw Error('Wire stretched '+test)
   }
   for(const group of [stop,unit,other])for(const v of group){
     v.shown=visible(v.o)
     if(v.shown)v.box.copy(v.g.boundingBox).applyMatrix4(v.o.matrixWorld)
   }
 }
 function separate(A,B){
   for(const u of A)if(u.shown)for(const v of B){
     if(!v.shown||!u.box.intersectsBox(v.box))continue
     pairs++
     rel.copy(u.o.matrixWorld).invert().multiply(v.o.matrixWorld)
     tree(v.g)
     if(tree(u.g).intersectsGeometry(v.g,rel))throw Error(test+' · '+label(u.o)+' intersects '+label(v.o))
   }
 }
 function springTest(){
   update()
   separate(stop,other)
   separate(stop,unit)
   springs++
 }
 function seated(){
   const plate=unit.find(el=>el.shown&&el.o.name==='Common lens and shutter board')
   if(!plate)throw Error('Missing lens board '+test)
   const g=spring.geometry,p=g.attributes.position,{rings,stride,hub}=spring.userData.wire
   rel.copy(plate.o.matrixWorld).invert().multiply(spring.matrixWorld)
   const casting=tree(plate.g)
   const gap=i=>casting.closestPointToPoint(pos.fromBufferAttribute(p,i).applyMatrix4(rel)).distance
   const lower=gap(hub)
   let upper=Infinity
   for(let k=0;k<rings*stride;k+=stride){
     pos.fromBufferAttribute(p,k).applyMatrix4(rel)
     if(Math.abs(pos.x)>3||pos.y<56)continue
     for(let j=k;j<k+stride;j++)upper=Math.min(upper,gap(j))
   }
   if(!(upper>0&&upper<.038&&lower>0&&lower<.038))
     throw Error('Spring not resting on both tongues '+test+' '+upper+' '+lower)
   // Follow the actual head over the terminal face of the wire.
   const shank=find('Catch · shoulder shank')
   shank.worldToLocal(pos.fromBufferAttribute(p,hub+1).applyMatrix4(spring.matrixWorld))
   if(Math.abs(pos.z)>=shank.geometry.parameters.height/2||Math.hypot(pos.x,pos.y)>.058)
     throw Error('Knurled head separated '+test)
 }
 function liftTest(){
   update()
   separate(unit,other)
   separate(unit,stop)
   lifts++
 }
 function checkShield(raised){
   visibility.trim(camera,880,false)
   try{
     if(raised&&!shield.children[0].layers.isEnabled(0))throw Error('A closed back hid the raised shield')
     if(raised&&shield.rotation.x!==0)throw Error('Shield did not seat')
     if(!raised&&shield.rotation.x!==Math.PI/2)throw Error('Shield did not retract')
   }finally{visibility.restore()}
 }
 const castings=new Set()
 const expected={'wing-1':2,wing1:2,'foot-1':0,foot1:0,socket:-22,sill:2,board:-6,'board-raised':-2}
 for(const {g} of fixed.concat(unit)){
   const key=g.userData.enamel
   if(!key||castings.has(key))continue
   try{closed(g,expected[key])}catch(e){throw Error(key+' · '+e.message)}
   castings.add(key)
 }
 if(castings.size!==Object.keys(expected).length)throw Error('Missing cast surface')
 let now=5000
 const advance=dt=>model.update(state,now+=dt*1000,dt)
 for(const [lens,cap] of [[80,false],[80,true],[105,false]]){
   Object.assign(state,{lens,cap,focus:0,unlocked:false,safety:false,catchOpen:false,detached:false})
   advance(4)
   const title=lens+' mm'+(cap?' with cap':'')
   test=title+' seated'
   springTest();liftTest();checkShield(false);seated()
   const start=pair.matrixWorld.clone(),wire=spring.geometry.attributes.position.array.slice()
   if(!cap){
     const casting=unit.filter(v=>v.shown&&v.g.userData.enamel)
     if(casting.length!==2)throw Error('Missing shoulder')
     separate(casting,unit.filter(v=>!casting.includes(v)))
     separate([casting[0]],[casting[1]])
     const lever=unit.find(v=>v.shown&&v.o.name==='Lens trip · ground contact face')
     if(!lever)throw Error('Missing lens release')
     const trip=lever.o.parent.parent
     const rest=unit.filter(v=>v!==lever)
     for(const held of [false,true])for(let i=0;i<=120;i++){
       const push=releaseStroke*i/120
       release.position.y=held?-push:0
       trip.rotation.z=tripAngle(push)
       test=title+(held?' body release ':' direct trip ')+i
       update()
       separate(button,unit);separate(button,fixed);separate(button,stop)
       separate([lever],rest)
       if(held&&push>.33){
         pos.set(0,0,.73).applyMatrix4(roller.matrixWorld)
         lever.o.worldToLocal(pos)
         const gap=pos.y-lever.g.boundingBox.max.y-1.79
         if(gap<.003||gap>.006||pos.x< -29.65||pos.x> -19.64||pos.z<0||pos.z>.742)
           throw Error('Lost roller contact '+test+' '+gap+' '+pos.toArray())
       }
       presses++
     }
     release.position.y=trip.rotation.z=0
   }
   state.unlocked=true;advance(4)
   state.safety=true
   for(let i=0;i<36;i++){
     test=title+' interlock '+i
     advance(catchTiming.safety/36000);springTest()
   }
   advance(4)
   state.catchOpen=true
   for(let i=0;i<=220;i++){
     test=title+' open catch '+i
     advance(catchTiming.catch/220000);springTest()
   }
   const knob=find('Knurled catch head')
   const orientation=new T.Quaternion()
   knob.getWorldQuaternion(orientation)
   const axis=new T.Vector3(0,0,1).applyQuaternion(orientation)
   if(retaining.rotation.y> -1.12||retaining.rotation.y< -1.22||axis.x>-.4||axis.z<.87)
     throw Error('The free arms did not reach their different stops')
   for(const detach of [true,false]){
     state.detached=detach
     for(let i=0;i<=100;i++){
       test=title+(detach?' out ':' in ')+i
       advance(.76/100);liftTest()
       if(detach&&i===100)checkShield(true)
     }
   }
   if(pair.matrixWorld.elements.some((v,i)=>Math.abs(start.elements[i]-v)>.00001))
     throw Error('Lens board did not return')
   state.catchOpen=false
   for(let i=0;i<=100;i++){
     test=title+' close catch '+i
     advance(catchTiming.catch/100000);springTest()
   }
   seated()
   if(spring.geometry.attributes.position.array.some((v,i)=>Math.abs(v-wire[i])>.00001))
     throw Error('Spring did not return')
   state.safety=state.unlocked=false
   advance(4);checkShield(false)
 }
 // Check the entire compressed section, not just the visible pleat tips.
 // Include the light trap, the plunger and the back of the fixed socket.
 const bellows=find('Bellows'),fabric=parts(bellows),assembly=parts(body,bellows)
 const plate=assembly.filter(({o})=>/^(Fixed lens socket|Socket · |Catch saddle ·)/.test(o.name)&&!o.name.includes('labyrinth'))
 const around=assembly.filter(o=>!plate.includes(o))
 const lock=assembly.filter(({o})=>{for(let v=o;v;v=v.parent)if(v.name==='23 · Inside of slotted standard')return true;return false})
 if(plate.filter(({o})=>o.name==='Socket · slotted screw').length!==10)throw Error('Socket fasteners')
 const refit=()=>{
   update()
   for(const q of [fabric,assembly])for(const v of q){
     v.shown=visible(v.o)
     if(v.shown)v.box.copy(v.g.boundingBox).applyMatrix4(v.o.matrixWorld)
   }
   bellows.geometry.boundsTree?.refit()
 }
 let draws=0
 for(const lens of [80,105]){
   const n=dense?180:32
   for(let i=0;i<=n;i++){
     Object.assign(state,{lens,focus:(i/n)**2})
     test=lens+' focus '+state.focus
     advance(4);refit()
     separate(fabric,assembly)
     if(i===0||i===n){
       separate(plate,around)
       for(let j=0;j<plate.length;j++)separate([plate[j]],plate.slice(j+1))
     }
     draws++
   }
 }
 Object.assign(state,{lens:80,focus:0,unlocked:true})
 advance(4)
 state.safety=true
 for(let j=0;j<48;j++){
   test='Interlock against shoulders '+j
   advance(catchTiming.safety/47000);refit()
   separate(plate,lock)
   separate(fabric,assembly)
 }
 return {springs,lifts,presses,pairs,draws,plate:plate.length,castings:castings.size}
}
`
const {outputFiles}=await build({stdin:{contents:entry,resolveDir:import.meta.dirname},bundle:true,write:false})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'})
try{
 const page=await browser.newPage()
 await page.addScriptTag({content:outputFiles[0].text})
 console.log('Spring, lens board, interlock, shield and shutter release passed',await page.evaluate(d=>window.verify(d),!!process.env.C3_DENSE))
}finally{await browser.close()}
