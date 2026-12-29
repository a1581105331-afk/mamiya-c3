import * as T from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import assert from 'node:assert/strict'
import {buildOptics} from '../../src/optics/optics.mjs'
import {movingPupils,samples} from '../../src/optics/pupil.mjs'

// Query the triangle solids from in front of the opening. This path does
// not use the analytic projection that supplies reflected rays in WebGL.
let count=0,worst=0
for(const mm of [80,105]){
 const root=new T.Group(),train=buildOptics(root,mm)
 const masks=movingPupils(train.shutter,train.iris)
 for(const [bankId,bank] of [train.shutter,train.iris].entries()){
   const pieces=[]
   bank.ring.traverse(o=>{
     if(!o.userData.gauge)return
     const g=o.geometry
     g.boundsTree??=new MeshBVH(g,{indirect:true})
     pieces.push({o,tree:g.boundsTree,inv:new T.Matrix4()})
   })
   const ray=new T.Ray(),local=new T.Ray()
   ray.direction.set(0,0,-1)
   function blocked(angle,r){
     ray.origin.set(r*Math.cos(angle),r*Math.sin(angle)-16,37)
     return pieces.some(p=>p.tree.raycastFirst(local.copy(ray).applyMatrix4(p.inv),T.DoubleSide))
   }
   let previous=-Infinity
   for(let step=0;step<=1000;step++){
     const f=step/1000
     bank.drive(f)
     const angle=bank.pivots[0].rotation.z
     if(step){
       const travel=angle-previous
       assert.ok(travel>=-1e-6&&travel<.002,'Irregular blade travel at '+step+' '+travel)
       worst=Math.max(worst,travel)
     }
     previous=angle
     if(step%25&&!(step>54&&step<73))continue
     masks.update()
     root.updateMatrixWorld(true)
     for(const p of pieces)p.inv.copy(p.o.matrixWorld).invert()
     for(let i=0;i<samples;i++){
       const k=(i+1)%samples
       const a=masks.table[2*i+bankId],b=masks.table[2*k+bankId]
       const j=(i*3+step)%5
       for(const fraction of [0,.5]){
         const dir=Math.PI*.4*(j+(i+fraction)/samples)
         const radius=a+(b-a)*fraction
         const delta=.013+fraction*.059
         const low=radius-delta,high=radius+delta
         const label=mm+' '+bank.ring.name+' stroke '+step+' sample '+i+' radius '+radius
         if(low>0&&low<12.136){
           assert.ok(!blocked(dir,low),'Lost transmitted ray '+label)
           count++
         }
         if(high<12.136){
           assert.ok(blocked(dir,high),'False transmitted ray '+label)
           count++
         }
       }
     }
   }
 }
}
console.log('Blade openings ·',count,'ray checks against leaf meshes. Largest 1/1000 stroke',worst.toFixed(5),'rad')
