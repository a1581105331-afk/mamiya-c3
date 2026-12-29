// Independent geometry check for both objectives. Every stop is a mesh.
// The index transitions and normals come from the optical solids, never
// the rendering tables or the analytic equations of the shader.
import * as T from 'three'
import {MeshBVH} from 'three-mesh-bvh'
const tree=g=>g.boundsTree??(g.boundsTree=new MeshBVH(g,{indirect:true}))
const vec=(...args)=>new T.Vector3(...args)

export function meshPath(root,pivot,cells,target,mirror=null){
  const inverse=pivot.clone().invert()
  const volume=new T.Box3(vec(-33,-33,-155),vec(33,41,45)),block=[]
  const receiver=new T.Matrix4().copy(target.matrixWorld).invert().multiply(pivot)
  const fold=mirror&&new T.Matrix4().copy(mirror.matrixWorld).invert().multiply(pivot)
  const align=fold?.clone().invert()
  const normal=align&&new T.Matrix3().getNormalMatrix(align)
  target.geometry.boundsTree?.refit()
  root.traverseVisible(o=>{
    if(mirror&&o.name==='Frosted screen substrate')return
    if(!o.isMesh||o===target||o===mirror||o.userData.opticalGlass||o.material.transparent)return
    const g=o.geometry
    if(!g.boundingBox||g.attributes.position.usage===T.DynamicDrawUsage)g.computeBoundingBox()
    if(g.attributes.position.usage===T.DynamicDrawUsage)g.boundsTree?.refit()
    const local=new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld)
    const extent=g.boundingBox.clone().applyMatrix4(local)
    if(volume.intersectsBox(extent))block.push({g,extent,toLocal:local.invert(),name:o.name||o.parent.name})
  })
  const box=new T.Box3(),ref=vec(),surface=vec(),local=vec(),weights=vec(),n=vec()
  const triangle=new T.Triangle(),tmp=new T.Ray()
  const a=vec(),b=vec(),c=vec(),ray=new T.Ray()
  let ior=1,bond=false
  function stop(t){
    ref.copy(ray.origin);ray.at(t,surface)
    box.min.copy(ref).min(surface);box.max.copy(ref).max(surface)
    for(const obj of block){
      if(!box.intersectsBox(obj.extent)||!ray.intersectsBox(obj.extent))continue
      tmp.copy(ray).applyMatrix4(obj.toLocal)
      const span=local.copy(surface).applyMatrix4(obj.toLocal).distanceTo(tmp.origin)
      if(tree(obj.g).raycastFirst(tmp,T.DoubleSide,1e-4,span-1.e-4))return true
    }
    return false
  }
  function bounce(part,next){
    const hit=tree(part.geometry).raycastFirst(ray,T.DoubleSide,bond?.019:.0001)
    if(!hit||stop(hit.distance))return false
    const {position,normal}=part.geometry.attributes,f=hit.face
    triangle.set(a.fromBufferAttribute(position,f.a),b.fromBufferAttribute(position,f.b),c.fromBufferAttribute(position,f.c))
    triangle.getBarycoord(hit.point,weights)
    n.copy(a.fromBufferAttribute(normal,f.a)).multiplyScalar(weights.x)
      .addScaledVector(b.fromBufferAttribute(normal,f.b),weights.y)
      .addScaledVector(c.fromBufferAttribute(normal,f.c),weights.z).normalize()
    const d=ray.direction
    if(n.dot(d)>0)n.negate()
    const r=ior/next,u=-n.dot(d),q=1-r*r*(1-u*u)
    if(q<0||Math.abs(n.z)<.8)return false
    d.multiplyScalar(r).addScaledVector(n,r*u-Math.sqrt(q)).normalize()
    ray.origin.copy(hit.point)
    ior=next
    return true
  }
  return (source,hitPoint)=>{
    ray.copy(source).applyMatrix4(inverse)
    ior=1;bond=false
    for(const [k,cell] of cells.entries()){
      const next=cells[k+1]
      if(!bond&&!bounce(cell,cell.material.ior))return false
      // Skip the microscopic interface at a cement joint.
      const join=next&&Math.abs(cell.userData.surfaces[1][0]-next.userData.surfaces[0][0])<.01
      if(!bounce(cell,join?next.material.ior:1))return false
      bond=join
    }
    if(mirror){
      const hit=tree(mirror.geometry).raycastFirst(tmp.copy(ray).applyMatrix4(fold),T.DoubleSide,1.e-4)
      if(!hit||stop(hit.distance))return false
      ray.origin.copy(hit.point).applyMatrix4(align)
      ray.direction.reflect(n.copy(hit.face.normal).applyMatrix3(normal).normalize())
    }
    const hit=tree(target.geometry).raycastFirst(tmp.copy(ray).applyMatrix4(receiver),T.DoubleSide,1.e-4)
    if(!hit||stop(hit.distance))return false
    if(hitPoint)hitPoint.copy(hit.point)
    return true
  }
}
