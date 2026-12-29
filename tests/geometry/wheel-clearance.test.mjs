// Both knobs turn with the rack, but slide straight out of the fixed
// bearing for display. Check the rotating and sliding parts against the
// assembled camera, including the bottom of both leather insets.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
const src=`
import * as T from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {buildModel} from '../../src/camera/model.mjs'
import {closed} from '../../src/camera/standard-geometry.mjs'
import {CameraC3} from '../../src/camera/mechanics.mjs'
import {assemblyView} from '../../src/study/inspection.mjs'
import {wheelY,wheelZ,wheelOuter,drawMM} from '../../src/camera/dimensions.mjs'

window.test=dense=>{
 const m=buildModel(document.createElement('canvas')),state=new CameraC3(),body=m.body
 const inspection=assemblyView(m)
 const update=()=>{m.update(state,performance.now()+20000,4);body.updateMatrixWorld(true)}
 update()
 const wheels=['left','right'].map(n=>body.getObjectByName('Focus wheel '+n))
 const relative=new T.Matrix4(),p=new T.Vector3(),q=p.clone()
 const tree=g=>g.boundsTree??(g.boundsTree=new MeshBVH(g,{indirect:true}))
 const shapes=new Map()
 function bounds(o){
   const g=o.geometry
   if(!g.boundingBox)g.computeBoundingBox()
   const b=shapes.get(o)||new T.Box3()
   shapes.set(o,b)
   return b.copy(g.boundingBox).applyMatrix4(o.matrixWorld)
 }
 let hits=0,travel=0,pull=0
 function check(a,b){
   if(!bounds(a).intersectsBox(bounds(b)))return
   const g=a.geometry,h=b.geometry
   relative.copy(a.matrixWorld).invert().multiply(b.matrixWorld)
   tree(h)
   hits++
   if(tree(g).intersectsGeometry(h,relative))throw Error([a.name,b.name||b.parent.name,state.focus,inspection.amount])
 }
 for(const wheel of wheels){
   const shell=wheel.getObjectByName('Fluted focus grip')
   const shaft=wheel.getObjectByName('Focus · shouldered shaft')
   const facing=wheel.getObjectByName('Focusing wheel leather')
   const backing=wheel.parent.getObjectByName('Focus · bored flange')
   const shape=backing.geometry
   closed(shape,-2);closed(shell.geometry,2);closed(shaft.geometry,2)
   const fittings=[]
   backing.parent.traverse(o=>{
     if(!o.isMesh)return
     fittings.push(o)
     const g=o.geometry
     const indexed=g.index?g:g.clone().setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
     try{closed(indexed,o===backing?-2:o.name==='Focus · milled fastening'?2:0)}
     catch(e){throw Error(o.name+' '+e.message)}
   })
   for(let i=0;i<fittings.length;i++)for(const other of fittings.slice(i+1))check(fittings[i],other)
   check(shell,shaft);check(shell,facing)
   const pad=facing.geometry.attributes.position
   for(let i=0;i<pad.count;i++){
     p.fromBufferAttribute(pad,i).add(facing.position)
     if(Math.hypot(p.x,p.y)>14.322||p.z<14.751||p.z>15.69)throw Error('Leather fit')
   }
   // Slice the real triangles, without relying on the flute count reported
   // by the generator or on the surface normals of the finished material.
   const cast=tree(shell.geometry),ray=new T.Ray()
   let last=true,runs=0,minimum=100,maximum=0
   for(let i=0;i<3600;i++){
     const a=Math.PI*i/1800
     ray.direction.set(-Math.cos(a),-Math.sin(a),0)
     ray.origin.copy(ray.direction).multiplyScalar(-21).setZ(10)
     const pick=cast.raycastFirst(ray,T.DoubleSide)
     if(!pick)throw Error('Open grip')
     const radius=21-pick.distance
     if(radius>15.75&&!last)runs++
     last=radius>15.75
     minimum=Math.min(minimum,radius)
     maximum=Math.max(maximum,radius)
   }
   if(runs!==24||Math.abs(maximum-16.15)>.005||Math.abs(minimum-14.886)>.01)throw Error([runs,minimum,maximum])
 }
 const parts=[],supports=[]
 body.traverseVisible(o=>{if(o.isMesh&&!wheels.includes(o.parent))parts.push(o)})
 for(const wheel of wheels)wheel.parent.getObjectByName('Focus shaft bracket').traverse(o=>{if(o.isMesh)supports.push(o)})
 const rails=parts.filter(o=>!supports.includes(o))
 function pose(){
   body.updateMatrixWorld(true)
   for(const o of rails)for(const part of supports)check(part,o)
   for(const wheel of wheels){
     const side=wheel===wheels[0]?1:-1
     p.setFromMatrixPosition(wheel.matrixWorld)
     if(Math.abs(p.y-wheelY)>.0001||Math.abs(p.z-wheelZ)>.0001)throw Error('Wandering axle')
     q.set(0,0,15.7).applyMatrix4(wheel.matrixWorld)
     if(!inspection.amount&&Math.abs(q.x-side*wheelOuter)>.0001)throw Error('Changed width')
     if(Math.abs(wheel.rotation.z-side*.108*drawMM(state.focus,state.lens))>.00001)throw Error('Knobs turn independently')
     for(const o of parts)for(const part of wheel.children)check(part,o)
   }
 }
 for(const lens of [80,105]){
   state.lens=lens
   const n=dense?360:36
   for(let i=0;i<=n;i++){
     state.focus=i/n;update();pose();travel++
   }
   for(const focus of [0,.5,1]){
     state.focus=focus;update()
     for(const d of [1,0])do{
       inspection.pose(d,dense?.014:.081)
       pose();inspection.reset();pull++
     }while(Math.abs(inspection.amount-d)>.000001)
   }
 }
 return {radialSamples:7200,travel,pull,hits}
}
`
const {outputFiles}=await build({stdin:{contents:src,resolveDir:import.meta.dirname},bundle:true,write:false})
const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'})
try{
 const pg=await b.newPage()
 await pg.addScriptTag({content:outputFiles[0].text})
 console.log('Twin focus wheels',await pg.evaluate(d=>window.test(d),!!process.env.C3_DENSE))
}finally{await b.close()}
