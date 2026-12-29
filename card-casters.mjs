// Depth-only batching for the studio diffusers. Use local millimetres
// so a knurl keeps its silhouette as the part turns. No changes are
// applied to the rendered, exported or pickable geometry.
import * as T from 'three'

// Reuse one scratchpad for a complete light rig. Each part retains just
// its compact local positions and its own index offset in the batch.
function workspace(){
  let bins,keys,vertices,map,triangles
  const cached=new WeakMap()
  return function shell(o){
    const g=o.geometry,p=g.attributes.position,indices=g.index?.array
    const count=indices?.length??p.count
    const live=p.usage===T.DynamicDrawUsage||g.userData.flex||g.type==='TubeGeometry'
    if(live||o.name==='Recess floor'||p.count<128||Number.isFinite(g.drawRange.count)){
      return {xyz:p.array,index:indices?Uint32Array.from(indices):Uint32Array.from({length:p.count},(_,i)=>i),live:true}
    }
    // Below the footprint of one light-space sample the profile, not
    // a sequence of separate highlights, determines the penumbra.
    const relief=g.userData.enamel||g.attributes.c3Crest||o.name==='Front crossmember'
    const spacing=relief?1.04:count>40000?.526:count>4800?.368:.218
    const previous=cached.get(g)
    if(previous?.spacing===spacing)return {xyz:previous.xyz,index:previous.index}
    const slots=2**Math.ceil(Math.log2(2*p.count)),mask=slots-1
    if(!bins||bins.length<slots){
      bins=new Int32Array(slots)
      keys=new Float64Array(slots/2)
      vertices=new Float64Array(2*slots)
      map=new Uint32Array(slots/2)
    }else bins.fill(0,0,slots)
    if(!triangles||triangles.length<count)triangles=new Uint32Array(count)
    const step=1/spacing,src=p.itemSize===3&&!p.normalized&&!p.isInterleavedBufferAttribute?p.array:null
    let groups=0,n=0
    for(let i=0;i<p.count;i++){
      const x=src?src[i*3]:p.getX(i),y=src?src[i*3+1]:p.getY(i),z=src?src[i*3+2]:p.getZ(i)
      const id=Math.round(x*step)+4096*(Math.round(y*step)+4096*Math.round(z*step))
      // Keep all three coordinates in the comparison; the slot alone
      // never decides whether two vertices belong to the same cell.
      let h=Math.imul(id,0x9e3779b1)
      let slot=(h^(h>>>16))&mask
      while(bins[slot]&&keys[bins[slot]-1]!==id)slot=(slot+1)&mask
      let k=bins[slot]-1
      if(k<0){
        k=groups++
        bins[slot]=k+1;keys[k]=id
        const j=k*4
        vertices[j]=x;vertices[j+1]=y;vertices[j+2]=z;vertices[j+3]=1
      }else{
        const j=k*4
        vertices[j]+=x;vertices[j+1]+=y;vertices[j+2]+=z;vertices[j+3]++
      }
      map[i]=k
    }
    for(let i=0;i<count;i+=3){
      const a=map[indices?indices[i]:i],b=map[indices?indices[i+1]:i+1],c=map[indices?indices[i+2]:i+2]
      if(a!==b&&a!==c&&b!==c){
        triangles[n++]=a;triangles[n++]=b;triangles[n++]=c
      }
    }
    const xyz=new Float32Array(3*groups)
    for(let i=0,j=0;i<groups*4;i+=4){
      const w=1/vertices[i+3]
      xyz[j++]=vertices[i]*w;xyz[j++]=vertices[i+1]*w;xyz[j++]=vertices[i+2]*w
    }
    const index=triangles.slice(0,n)
    cached.set(g,{spacing,xyz,index})
    return {xyz,index}
  }
}

function shown(o){
  for(let p=o;p;p=p.parent)if(!p.visible)return false
  return true
}

export function cardCasters(scene){
  const members=[],shell=workspace()
  let nv=0,nf=0
  const interior=new Set()
  for(const n of ['120 film gate and spool chambers','120 film pressure plate']){
    scene.getObjectByName(n)?.traverse(p=>{if(p.name!=='14 · Lower sill')interior.add(p)})
  }
  scene.traverse(o=>{
    if(!o.isMesh||o===scene.userData.contactShadow||o.userData.opticalGlass||!o.material.isMeshStandardMaterial)return
    if(o.material.transparent||o.material.alphaTest>0||o.material.transmission>0)return
    const {live,xyz,index}=shell(o)
    if(!index.length)return
    // Do not add world offsets to a shared local index buffer.
    members.push({o,at:nv,live,g:o.geometry,xyz,index,used:0,interior:interior.has(o),matrix:new T.Matrix4(),version:-1})
    nv+=xyz.length;nf+=index.length
  })
  const geometry=new T.BufferGeometry()
  const position=new T.BufferAttribute(new Float32Array(nv),3).setUsage(T.DynamicDrawUsage)
  const index=new T.BufferAttribute(new Uint32Array(nf),1).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position',position)
  geometry.setIndex(index)
  function update(sealed){
    let assemble=false,changed=false
    for(const part of members){
      const {o,live,g}=part
      const include=!(sealed&&part.interior)&&shown(o)
      const used=include?Math.min(part.index.length,g.drawRange.count):0
      if(used!==part.used){part.used=used;assemble=true}
      if(!used)continue
      // Flexible releases replace their tube with the same tessellation.
      const attr=(live?o.geometry:g).attributes.position
      const identity=live&&part.g!==o.geometry
      if(live&&attr.array.length!==part.xyz.length)throw Error('Caster changed topology '+o.name)
      if(!identity&&part.version===attr.version&&part.matrix.equals(o.matrixWorld))continue
      if(identity)part.g=o.geometry
      part.version=attr.version
      part.matrix.copy(o.matrixWorld)
      const m=part.matrix.elements,src=live?attr.array:part.xyz,dst=position.array
      for(let j=0,k=part.at;j<src.length;j+=3){
        const x=src[j],y=src[j+1],z=src[j+2]
        dst[k++]=m[0]*x+m[4]*y+m[8]*z+m[12]
        dst[k++]=m[1]*x+m[5]*y+m[9]*z+m[13]
        dst[k++]=m[2]*x+m[6]*y+m[10]*z+m[14]
      }
      changed=true
    }
    if(assemble){
      let at=0
      for(const {index:source,used,at:offset} of members)if(used){
        const start=offset/3,dst=index.array
        for(let i=0;i<used;i++)dst[at++]=start+source[i]
      }
      index.needsUpdate=true
      geometry.setDrawRange(0,at)
    }
    if(changed)position.needsUpdate=true
    return changed||assemble
  }
  return {geometry,update}
}
