// Mechanical regression on the same continuous film path used by the viewer.
// CHROME_PATH may point to a Chromium executable outside a standard Mac install.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
const source=`
import * as T from 'three'
import {CameraC3} from '../../src/camera/mechanics.mjs'
import {buildModel,windTime} from '../../src/camera/model.mjs'
import {filmTimes} from '../../src/camera/transport/film.mjs'
import {feed,roll,rollRadius,spool,slotAngle,full,aligned,gateForFrame,paperFeed} from '../../src/camera/transport/stock.mjs'
import {MeshBVH} from 'three-mesh-bvh'
window.verify=()=>{
 const state=new CameraC3(),model=buildModel(document.createElement('canvas')),body=model.body
 const find=name=>body.getObjectByName(name)
 const hub=find('120 · Empty spool'),supply=find('120 supply roll'),paper=find('120 backing paper')
 const bay=find('120 film gate and spool chambers'),door=find('Hinged 120 back'),pressure=find('120 film pressure plate')
 const port=find('13 · Sliding ruby window'),slide=find('Ruby sliding shutter')
 const layers=find('Wound leader'),tail=find('120 exposed backing and gummed seal')
 const fork=find('120 · driving fork and yellow index')
 const relative=new T.Matrix4()
 let now=4000,rays=0,spoolPoses=0,webPoses=0
 Object.defineProperty(performance,'now',{value:()=>now})
 function parts(root,...ignore){
   const out=[]
   function visit(o){
     if(ignore.includes(o))return
     if(o.isMesh&&!o.geometry.userData.woundStock){
       if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
       out.push({o,g:o.geometry,box:new T.Box3()})
     }
     for(const c of o.children)visit(c)
   }
   visit(root)
   return out
 }
 function visible(o){for(let q=o;q;q=q.parent)if(!q.visible)return false;return true}
 const tree=g=>g.boundsTree??(g.boundsTree=new MeshBVH(g,{indirect:true}))
 function update(...groups){
   body.updateMatrixWorld(true)
   for(const group of groups)for(const p of group){
     p.active=visible(p.o)
     if(!p.active)continue
     if(p.g.attributes.position.usage===T.DynamicDrawUsage||['Lower spring','Polished spring tongue'].includes(p.o.name)){
       p.g.computeBoundingBox()
       p.g.boundsTree?.refit()
     }
     p.box.copy(p.g.boundingBox).applyMatrix4(p.o.matrixWorld)
   }
 }
 function test(a,b,id){
   for(const x of a)if(x.active)for(const y of b){
     if(!y.active||!x.box.intersectsBox(y.box)||x.o===y.o)continue
     relative.copy(x.o.matrixWorld).invert().multiply(y.o.matrixWorld)
     rays++
     tree(y.g)
     if(tree(x.g).intersectsGeometry(y.g,relative))
       throw Error(id+' '+(x.o.name||x.o.parent.name)+' intersects '+(y.o.name||y.o.parent.name))
   }
 }
 function close(x,y,msg,t=.00001){if(!(Math.abs(x-y)<t))throw Error(msg+' '+x+' vs '+y)}
 function act(action){
   const result=state.act(action)
   if(!result.ok)throw Error(action+' '+result.message)
   model.react(action,state,true)
   delete state.crankDrag
 }
 function pose(t=0){model.update(state,now+t,t?1/60:4)}
 const moving=parts(slide),housing=parts(door,slide),glass=parts(find('Film check · solid ruby glass'))
 const carrier=parts(port,slide),surround=parts(door,port)
 pose()
 for(let k=0;k<=80;k++){
   slide.position.y=-7.36*k/80
   update(moving,housing)
   test(moving,housing,'Red window '+k)
 }
 update(glass,carrier,surround)
 test(glass,carrier,'Bore')
 test(carrier,surround,'Bezel')
 slide.position.y=0
 // A solid shell encloses every hidden turn. Their individual edges and
 // changing draw ranges are measured independently by winding.test.mjs.
 const outer=rollRadius+.075,inner=spool.core+.01,w=roll.paperWidth/2
 const profile=[[inner,-w],[outer,-w],[outer,w],[inner,w],[inner,-w]]
 const shell=new T.Mesh(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),144))
 shell.rotation.z=Math.PI/2;shell.name='Full stock envelope'
 supply.add(shell)
 const upper=parts(hub),lower=parts(supply,tail),wall=parts(body,hub,supply,paper,layers,find('Sliding standard'))
 const strip=parts(paper),idlers=parts(bay,paper,layers,tail,shell)
 const plate=parts(pressure)
 const supports=parts(door,pressure)
 // Check the travel of the meter and both pressure tongues against
 // the actual casting. Checking spools alone misses the stationary seats.
 const meter=find('120 · measuring shaft')
 const track=parts(meter),springs=parts(find('Lower spring')).concat(parts(find('Polished spring tongue')))
 const checks=track.concat(springs),movingParts=new Set(checks.map(p=>p.o))
 const pockets=wall.filter(p=>!movingParts.has(p.o))
 const spindles=[find('120 · lower roller'),find('120 · upper roller')].map(o=>o.getObjectByName('Guide · barrel and journals'))
 let positions=0
 function seats(id){
   update(checks,pockets)
   test(checks,pockets,id);test(track,springs,id)
   if(meter.position.y<19.25||meter.position.y>30.61)throw Error(id+' outside meter guides')
   positions++
 }
 const seals=parts(tail)
 function path(id,ink=true){
   const web=ink?strip:strip.filter(p=>p.o===paper||p.o.name.startsWith('120 · '))
   update(web,idlers,plate)
   test(web,idlers,id);test(web,plate,id)
   if(pressure.position.z<-.001){
     update(supports);test(plate,supports,id)
   }
   webPoses++
 }
 function move(action,actor,steps=${process.env.C3_DENSE?777:161}){
   act(action)
   const duration=filmTimes[action]
   for(let i=0;i<=steps;i++){
     pose(duration*i/steps||.0001)
     const id=action+' '+i
     if(i%3===0||i===steps)seats(id)
     if(actor){
       update(actor,wall)
       test(actor,wall,id)
       if(action==='unload'){update(seals);test(seals,wall,id)}
       spoolPoses++
     }
     if(action==='thread'||action==='align'||action==='insertRoll'&&i%Math.max(3,Math.ceil(steps/54))===0)path(id)
   }
   now+=duration+2000
 }
 const reading=()=>paper.visible?paper.userData.atGate:full
 const checkFork=(G,k)=>{
   const angle=paperFeed(G).upperAngle
   close(Math.sin(fork.rotation.x+angle),0,'driver '+k)
   close(Math.cos(fork.rotation.x+angle),1,'driver '+k)
 }
 function wind(drive,detail){
   const old=reading(),before=state.frame
   const partial=drive&&before===5
   if(partial){
     state.crankDrag=.412
     pose()
     if(reading()<=old||reading()>=gateForFrame(before+1))throw Error('Drag did not engage')
   }
   let prev=reading()
   const motion=()=>[meter.children[0].rotation.z,...spindles.map(o=>o.rotation.z)]
   let turns=motion()
   act('advance')
   const duration=windTime(state)*(partial?.588:1)
   const count=drive?(detail||9):6
   for(let i=0;i<=count;i++){
     pose(duration*i/count||.00001)
     const G=reading()
     if(!drive)close(G,old,'Return or fold drove the film')
     else if(G<prev-.00001)throw Error('Ratchet slipped '+before)
     const next=motion()
     for(const [j,v] of next.entries()){
       if(!drive)close(v,turns[j],'Return rotated a feed roller')
       else if((v-turns[j])*(j?-1:1)<-.00001)throw Error('Roller reversed '+before+' '+j)
     }
     turns=next
     checkFork(G,before)
     if(drive&&i%2===0)seats('Drive '+before+' '+i)
     if(drive&&paper.visible)path('Wind '+before+' at '+i,false)
     prev=G
   }
   now+=duration+500
   pose()
   close(reading(),gateForFrame(state.frame),'Stop '+state.frame)
 }
 state.loaded=false;state.filmStep=0;state.latchUnlocked=state.doorOpen=true
 pose()
 move('transfer',upper)
 move('insertRoll',lower)
 move('thread',null,60)
 move('align',null,72)
 close(reading(),aligned,'START')
 act('door');pose()
 act('latch');pose()
 for(let i=0;i<=12;i++){
   if(i){
     act('cock');act('fire')
     now+=1000;pose()
     wind(false)
   }
   wind(true,i===0?88:i===12?113:9)
   wind(false);wind(false)
 }
 close(fork.rotation.x,-slotAngle,'Yellow index at finish')
 act('latch');act('latch');pose()
 move('unload',lower)
 if(state.backAction!=='transfer'||!hub.visible||tail.visible)throw Error('Finish state')
 return spoolPoses+' spool poses, '+positions+' meter and spring positions, '+webPoses+' feed samples, 81 slide positions, '+rays+' narrow-phase pairs. Full travel and return passed.'
}
`
const {outputFiles}=await build({stdin:{contents:source,resolveDir:import.meta.dirname},bundle:true,write:false})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'})
try{
 const page=await browser.newPage()
 await page.addScriptTag({content:outputFiles[0].text})
 console.log(await page.evaluate(()=>window.verify()))
}finally{await browser.close()}
