// Resolve hits on the actual embossed surfaces, including die-cut openings.
// The indirect index leaves render order, exported indices and UVs intact.
// Build only on first use, once per static geometry. Moving cables, bellows
// and backing paper deliberately keep Three's ordinary triangle query.
import {Sphere,Vector3,StaticDrawUsage} from 'three'
import {MeshBVH,acceleratedRaycast} from 'three-mesh-bvh'

function pickPanel(ray,hits){
  const g=this.geometry
  if(!g.boundsTree)g.boundsTree=new MeshBVH(g,{indirect:true,maxLeafTris:12})
  acceleratedRaycast.call(this,ray,hits)
}
export function indexPanels(root){
  root.traverse(o=>{
    if(!o.isMesh)return
    const g=o.geometry
    if(g.index?.count>=18000&&g.attributes.color?.normalized&&g.attributes.color.itemSize===3)
      o.raycast=pickPanel
  })
}

// The camera contains several million triangles. Occluded control surfaces
// must not be clickable. Order visible meshes by their first possible hit,
// then stop once a nearer triangle rules out all remaining candidates.
// Re-read world transforms on every pick, including mid-stroke and with
// the shutter/lens board removed. No enlarged hit boxes over the controls.
export function firstSurface(){
 const sphere=new Sphere(),d=new Vector3()
 const pool=[],pending=[],hits=[],indexed=new WeakMap()
 let input
 function consider(o){
   if(!o.isMesh||!o.layers.test(input.layers)||o.material.transparent&&!o.userData.action)return
   const g=o.geometry
   if(g.boundingSphere===null)g.computeBoundingSphere()
   sphere.copy(g.boundingSphere).applyMatrix4(o.matrixWorld)
   const {origin,direction}=input.ray
   d.subVectors(sphere.center,origin)
   const along=d.dot(direction),r=sphere.radius
   if(along+r<input.near)return
   const chord=r*r-d.lengthSq()+along*along
   if(chord<0)return
   const i=pending.length
   const node=pool[i]??(pool[i]={})
   node.o=o;node.min=along-Math.sqrt(chord);node.i=i
   pending.push(node)
 }
 function byDepth(a,b){return a.min-b.min||a.i-b.i}
 return (caster,root)=>{
   input=caster
   pending.length=0
   root.traverseVisible(consider)
   pending.sort(byDepth)
   let best,order
   for(const item of pending){
     if(best&&item.min>best.distance+.00001)break
     hits.length=0
     const mesh=item.o,g=mesh.geometry,pos=g.attributes.position
     if(pos.usage===StaticDrawUsage&&(g.index?.count??pos.count)>7200){
       // Static parts can share an index across multiple meshes. Refit if
       // a procedurally bent wire updates a position buffer between clicks.
       if(g.boundsTree&&indexed.has(g)&&indexed.get(g)!==pos.version)g.boundsTree.refit()
       pickPanel.call(mesh,caster,hits)
       indexed.set(g,pos.version)
     }else mesh.raycast(caster,hits)
     for(const hit of hits){
       if(!best||hit.distance<best.distance||hit.distance===best.distance&&item.i<order){
         best=hit;order=item.i
       }
     }
   }
   return best
 }
}
