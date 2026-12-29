// The winding handle must fit the real recess at both ends of focus.
// Sweep both joints against the meshes, independently of the motion curves.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'

const source=`
import * as T from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {buildModel,windTime} from '../../src/camera/model.mjs'
import {CameraC3} from '../../src/camera/mechanics.mjs'
window.check=dense=>{
 const state=new CameraC3(),model=buildModel(document.createElement('canvas'))
 const {body,handle}=model,find=n=>body.getObjectByName(n)
 const fork=find('Folding crank arm'),plate=find('Tapered cranked lever')
 const assembly=handle.parent,well=find('Crank roller recess'),cup=find('Recess floor')
 const grip=find('Folding crank roller'),roll=find('Crank · free roller')
 const m=new T.Matrix4()
 let pairs=0,solids=0,swing=0,orbit=0,axial=0,closest=3
 const box=new T.Box3()
 function parts(root,...skip){
   const out=[]
   function collect(o){
     if(skip.includes(o))return
     if(o.isMesh){
       const g=o.geometry
       if(!g.boundingBox)g.computeBoundingBox()
       out.push({o,g,b:new T.Box3()})
     }
     for(const k of o.children)collect(k)
   }
   collect(root);return out
 }
 function refresh(...groups){
   for(const group of groups)for(const {o,g,b} of group)b.copy(g.boundingBox).applyMatrix4(o.matrixWorld)
 }
 function closed({o,g}){
   if(o.name==='Crank hub hide')return
   const p=g.attributes.position,ix=g.index?.array,vertices=new Map(),ids=[],edges=new Set()
   for(let i=0;i<p.count;i++){
     const tag=[p.getX(i),p.getY(i),p.getZ(i)].map(q=>Math.round(q*1e5)).join('/')
     if(!vertices.has(tag))vertices.set(tag,vertices.size)
     ids.push(vertices.get(tag))
   }
   const N=vertices.size,length=ix?.length??p.count
   for(let j=0;j<length;j+=3){
     for(let k=0;k<3;k++){
       const a=j+k,b=j+(k+1)%3
       const t=ids[ix?ix[a]:a],u=ids[ix?ix[b]:b]
       const key=t*N+u
       if(t===u||edges.has(key))throw Error(o.name+' · collapsed or inverted face')
       edges.add(key)
     }
   }
   for(const k of edges)if(!edges.has(k%N*N+Math.floor(k/N)))throw Error(o.name+' · open boundary')
   const chi=N-edges.size/2+length/3
   if(o===plate&&chi!==-4||o===roll&&chi!==0)throw Error(o.name+' · missing bore')
   solids++
 }
 const outer=parts(assembly,handle),pivot=parts(handle,fork),moving=parts(fork)
 const roller=parts(roll),fixed=parts(fork,roll),seat=parts(well)
 const side=parts(find('Crank casting'),assembly,well)
 const rails=parts(find('Slotted crank-side slide')),rear=parts(find('C3 rear casting'))
 const tree=g=>g.boundsTree??(g.boundsTree=new MeshBVH(g,{indirect:true}))
 function check(A,B,step,clear=false){
   for(const a of A)for(const b of B){
     const distance=clear&&a.o.parent===grip&&b.o===cup
     if(!(distance?box.copy(a.b).expandByScalar(closest):a.b).intersectsBox(b.b))continue
     pairs++
     m.copy(a.o.matrixWorld).invert().multiply(b.o.matrixWorld)
     tree(b.g)
     const t=tree(a.g)
     if(t.intersectsGeometry(b.g,m))throw Error(step+' '+a.o.name+' vs '+(b.o.name||b.o.parent.name))
     if(distance){
       const r=t.closestPointToGeometry(b.g,m,{},null,0,closest)
       if(r)closest=Math.min(closest,r.distance)
     }
   }
 }
 model.update(state,performance.now()+1e4,9)
 body.updateMatrixWorld(true)
 const start=handle.rotation.z,rate=dense?4:1
 for(const list of [moving,seat,pivot,outer]){
   refresh(list)
   for(const [i,p] of list.entries()){
     closed(p)
     check([p],list.slice(i+1),'static')
   }
 }
 for(const focus of [0,.5,1]){
   state.focus=focus
   model.update(state,performance.now()+1e4,4)
   body.updateMatrixWorld(true)
   refresh(pivot,outer,side,seat,rails,rear)
   check(seat,side.concat(rails,rear),'seat')
   check(outer,side.concat(rails),'foot')
   if(focus===.5)continue
   for(let i=0;i<=180*rate;i++){
     fork.rotation.x=-Math.PI*i/(180*rate)
     fork.updateMatrixWorld(true);refresh(moving)
     check(moving,seat,'lip '+i,true)
     check(moving,side.concat(pivot,outer,rails),'swing '+i)
     swing++
   }
   for(let i=0;i<360*rate;i++){
     handle.rotation.z=start-2*Math.PI*i/(360*rate)
     roll.rotation.z=handle.rotation.z-start
     handle.updateMatrixWorld(true);refresh(moving,pivot)
     check(moving.concat(pivot),side.concat(outer,seat,rails),'orbit '+i)
     orbit++
   }
   handle.rotation.z=start;roll.rotation.z=0
 }
 for(let i=0;i<46*rate;i++){
   roll.rotation.z=2*Math.PI*i/(46*rate)
   roll.updateMatrixWorld(true);refresh(roller,fixed)
   check(roller,fixed,'journal '+i)
   axial++
 }
 if(!(closest>.017&&closest<.9))throw Error('Grip socket separation '+closest)
 // Follow the operational sequence as well. With the handle extended a
 // free-running roller keeps a constant orientation in the hand.
 const normal=new T.Vector3(),previous=new T.Vector3()
 let last=null,held=0
 for(let step=1;step<=4;step++){
   if(!state.act('advance').ok)throw Error('Cannot cycle crank at '+step)
   model.react('advance',state)
   const startTime=performance.now()
   for(let j=0;j<=28;j++){
     model.update(state,startTime+windTime(state)*j/28,.036)
     body.updateMatrixWorld(true)
     if(step===2||step===3){
       normal.setFromMatrixColumn(roll.matrixWorld,0).normalize()
       if(last&&normal.distanceTo(previous)>.00001)throw Error('Grip rigidly follows the arm')
       previous.copy(normal);last=true;held++
     }
   }
 }
 if(Math.abs(fork.rotation.x)>.001||Math.abs(handle.rotation.z-start)>.001||state.frame!==1||state.cocked)
   throw Error('The body crank must return to the same seat without cocking the lens')
 return {solids,swing,orbit,axial,pairs,held,nearestSocketMm:closest}
}
`
const {outputFiles}=await build({stdin:{contents:source,resolveDir:import.meta.dirname},bundle:true,write:false})
const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'})
try{
 const page=await b.newPage()
 await page.addScriptTag({content:outputFiles[0].text})
 console.log(await page.evaluate(d=>window.check(d),!!process.env.C3_DENSE))
}finally{await b.close()}
