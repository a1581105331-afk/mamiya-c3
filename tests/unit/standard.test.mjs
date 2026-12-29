// Solid and motion checks for the fixed end of the lens standard.
// Dimensions and error bounds apply only to the reconstruction.
import assert from 'node:assert/strict'
import * as T from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {bellowsMesh,foldSection,pleats,foldedSpan,flank,thickness} from '../../src/camera/bellows.mjs'
import {socketScrew} from '../../src/camera/socket-detail.mjs'
import {maxDraw} from '../../src/camera/dimensions.mjs'

import {closed} from '../../src/camera/standard-geometry.mjs'

for(const length of [1.558,5.9]){
  const screw=socketScrew(length)
  closed(screw,2)
  const bvh=new MeshBVH(screw,{indirect:true})
  const hit=(x,y)=>bvh.raycastFirst(new T.Ray(new T.Vector3(x,y,1),new T.Vector3(0,0,-1)))
  for(const x of [-1.46,-1.345,-.82,0,.82,1.345,1.46]){
    assert.ok(Math.abs(hit(x,.032).point.z+.368)<1e-5)
    if(Math.abs(x)<1.31)for(const y of [-.382,.31])assert.ok(Math.abs(hit(x,y).point.z)<1e-6)
  }
}


const {geometry:g,extend}=bellowsMesh()
const ix=g.index.array
let clipped=0,largest=0,minStep=1
for(let j=0;j<=600;j++){
  const draw=j/10
  let previous=-1,lastLength=-1
  const {pitch,radius,angle,straight}=foldSection(draw,(k,z,v,angle,s)=>{
    assert.ok(z>previous&&s>lastLength)
    previous=z;lastLength=s
  })
  assert.ok(Math.abs(previous-(foldedSpan+draw))<1e-5)
  assert.ok(Math.abs(lastLength-flank*2*pleats)<1e-5)
  const predicted=straight*Math.cos(angle)+2*radius*Math.sin(angle)
  largest=Math.max(largest,Math.abs(pitch-predicted))
  minStep=Math.min(minStep,pitch-thickness)
}
assert.ok(largest<1e-6&&minStep>.06)
const cases=process.env.C3_DENSE?[0,.001,.01,.1,.25,.5,1,2,3,5,8,12,20,26,33,40,50,55,59,60]:[0,.33,5,33,maxDraw[80]]
for(const draw of cases){
  extend(draw)
  if(draw===0||draw===maxDraw[80])closed(g,0)
  const bound=g.boundingBox
  assert.ok(Math.abs(bound.max.z-draw-foldedSpan)<.00001&&Math.abs(bound.min.z)<.00001)
  const bvh=new MeshBVH(g,{indirect:true,maxLeafTris:6})
  // Test non-neighbours as actual 3D triangles, including both sides of
  // the fabric and each seam. Skip pairs connected by a shared vertex.
  let intersection=[]
  const aa=new T.Box3(),bb=aa.clone()
  bvh.bvhcast(bvh,new T.Matrix4(),{intersectsTriangles:(a,b,x,y)=>{
    if(y<=x||!aa.setFromPoints([a.a,a.b,a.c]).intersectsBox(bb.setFromPoints([b.a,b.b,b.c])))return false
    const u=bvh.resolveTriangleIndex(x)*3,v=bvh.resolveTriangleIndex(y)*3
    for(let i=u;i<u+3;i++)for(let j=v;j<v+3;j++)if(ix[i]===ix[j])return false
    clipped++
    if(!a.intersectsTriangle(b))return false
    intersection=[draw,u,v,ix[u],ix[v],a.a,b.a]
    return true
  }})
  assert.equal(intersection.length,0,JSON.stringify(intersection))
}
console.log('Front standard · watertight slotted fasteners, folded and extended shells, 601 sections,',
  cases.length,'travel positions,',clipped,'non-adjacent triangles, peak pitch error',largest)

