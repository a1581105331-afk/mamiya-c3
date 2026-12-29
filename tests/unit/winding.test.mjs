import assert from 'node:assert/strict'
import * as T from 'three'
import {feed,roll,spool,full,resting,rollRadius,paperFeed,edgeWidth,aligned,threadPosition} from '../../src/camera/transport/stock.mjs'
import {makeWinding,freezeWinding} from '../../src/camera/transport/winding.mjs'
import {ribbonStock} from '../../src/camera/transport/paper.mjs'

const fixture=new T.Group(),v=new T.Vector3()
const {ribbon,bend}=ribbonStock(fixture,'120 test',97,0xe2ded4,null,0x282424,roll.paper)
const supply=makeWinding(fixture,true,'Supply',feed.lower,feed.axle)
const takeup=makeWinding(fixture,false,'Take-up',feed.upper,feed.axle)
const close=(a,b,t=.00001)=>assert.ok(Math.abs(a-b)<t,a+' vs '+b)
function run(mesh,s,bottom,p){
 const rim=mesh.geometry
 close(mesh.rotation.x,-(bottom?p.lowerAngle:p.upperAngle))
 if(!mesh.visible){
   close(s,bottom?roll.total:0)
   return
 }
 const indices=rim.index,limit=rim.drawRange.count
 assert.ok(limit>=48&&limit<=indices.count)
 // Last active ring comes up seamlessly against the free strip, both
 // on the paper edge and at the inner corner of the chamfer.
 const edge=limit/48*12
 const q=p.point({},s)
 v.fromBufferAttribute(rim.attributes.position,edge).applyMatrix4(mesh.matrixWorld)
 close(v.x,edgeWidth(s)-.009)
 close(v.y,q.y)
 close(v.z,q.z)
 // Grain belongs to the stock. Its developed coordinates have to meet
 // at the moving cut, no matter how far around the spool the point lies.
 close(rim.attributes.uv.getY(edge),s,.00008)
 close(rim.attributes.uv.getX(edge),v.x)
 const flat=ribbon.geometry.attributes
 let found=false
 for(let i=0;i<flat.position.count;i++){
   if(flat.uv.getX(i)<0||Math.abs(flat.uv.getY(i)-s)>.00008)continue
   const a=new T.Vector3().fromBufferAttribute(flat.position,i)
   if(Math.hypot(a.y-v.y,a.z-v.z)<.001){
     close(flat.uv.getX(i)-.009,rim.attributes.uv.getX(edge))
     close(flat.uv.getY(i),rim.attributes.uv.getY(edge))
     found=true;break
   }
 }
 assert.ok(found,'Leader discontinuity at '+s)
 const active=bottom?roll.attach+roll.lightSensitive>s:roll.attach<s
 assert.equal(mesh.children[0].visible,active)
 const joint=bottom?roll.attach+11>s:roll.attach-9<s
 assert.equal(mesh.children[1].visible,joint)
}
let count=0
// Sweep in both directions as well as jumping from negative to leader.
for(const G of [full,resting,aligned,full,threadPosition,...Array.from({length:732},(_,i)=>resting+(full-resting)*i/731)]){
 const p=paperFeed(G)
 takeup.cut(p);supply.cut(p)
 bend(p.first,p.last,0,0,0,feed.axle,(row,s)=>{p.point(row,s);row.h=edgeWidth(s)})
 fixture.updateMatrixWorld(true)
 run(supply.root,p.last,true,p)
 run(takeup.root,p.first,false,p)
 count++
}
for(const G of [resting,aligned,612,1057,full]){
 const p=paperFeed(G)
 takeup.cut(p);supply.cut(p)
 const copy=fixture.clone()
 copy.traverseVisible(o=>{
   if(!o.isMesh||o.name==='120 test')return
   const n=o.geometry.drawRange.count
   freezeWinding(o)
   const {position,normal,uv}=o.geometry.attributes
   assert.equal(position.count,uv.count)
   assert.ok(o.geometry.index.count===n&&position.count===normal.count)
   for(let i=0;i<position.count;i++){
     v.fromBufferAttribute(position,i)
     assert.ok(Math.abs(v.x)<spool.inside)
     assert.ok(Math.hypot(v.y,v.z)<rollRadius+.07)
     close(v.fromBufferAttribute(normal,i).length(),1)
   }
 })
}
console.log('Wound 120 stock passed. '+count+' seams and 5 trimmed exports, including the splice and both leaders.')
