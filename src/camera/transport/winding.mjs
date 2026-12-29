// The hidden portion of a 120 roll, in spool coordinates. Each turn of the
// backing, film and splicing tape is cut to length at its instantaneous join
// with the free lap. The turn itself is rigid, so only one cross-section
// ever needs updating per moving boundary. No concentric disc or edge map.
import * as T from 'three'
import {coilPoint,edgeWidth,roll,feed} from './stock.mjs'
import {millFinish} from '../../render/lighting.mjs'

const {attach,total,filmWidth,paper,film,paster,lightSensitive}=roll
const colours=[0xe2ded4,0x282424,0xbcb3a6,0x54483d,0x302521,0x85745c].map(c=>new T.Color(c))
const section={
  // Across the paper, around the two lightly eased edges and back.
  paper:[[1,0,0,1,0],[-1,0,0,1,0],[-1,0,-.56,.828,2],[-1,-.008,-1,.05,2],
    [-1,-paper+.009,-1,-.1,2],[-1,-paper,-.6,-.8,1],[-1,-paper,0,-1,1],[1,-paper,0,-1,1],
    [1,-paper,.6,-.8,1],[1,-paper+.009,1,-.1,2],[1,-.008,1,.05,2],[1,0,.56,.828,2]],
  film:rectangle(-paper,-paper-film,3,4,3),
  tape:rectangle(-paper,-paper-paster,5,5,5)
}
function rectangle(a,b,c,d,e){
 return [[1,a,0,1,c],[-1,a,0,1,c],[-1,a,-1,0,e],[-1,b,-1,0,e],
   [-1,b,0,-1,d],[1,b,0,-1,d],[1,b,1,0,e],[1,a,1,0,e]]
}
function strip(kind,bottom,start,stop,material){
 const stock=kind==='paper',tape=kind==='tape',profile=section[kind]
 const grid=stock?[0,feed.tip,11,21,total-6.75,total]:tape?[start,attach-.67,attach-.12,stop]:[start,stop]
 const marks=[grid[0]]
 for(let j=1;j<grid.length;j++){
   const a=grid[j-1],b=grid[j],n=Math.ceil((b-a)/.431)
   for(let k=1;k<=n;k++)marks.push(a+(b-a)*k/n)
 }
 if(bottom)marks.reverse()
 const stride=profile.length,count=marks.length*stride
 const position=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
 const normal=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
 const uv=new T.BufferAttribute(new Float32Array(count*2),2).setUsage(T.DynamicDrawUsage)
 const color=new T.BufferAttribute(new Float32Array(count*3),3)
 const index=new (count>65535?Uint32Array:Uint16Array)((marks.length-1)*(stock?48:24))
 let offset=0
 function span(row,s){
   const {y,z,ny,nz}=coilPoint(s,bottom)
   const half=stock?edgeWidth(s):tape?59.59/2:filmWidth/2
   const dip=tape?film*Math.max(0,Math.min(1,(s-attach+.67)/.55)):0
   for(let j=0;j<stride;j++){
     const [side,depth,nx,radial]=profile[j],v=row*stride+j
     const edge=stock&&(depth===0||depth===-paper)?.009:0
     uv.setXY(v,side*(half-edge),s)
     position.setXYZ(v,side*(half-edge),y+ny*(depth-dip),z+nz*(depth-dip))
     const inv=1/Math.hypot(nx,radial)
     normal.setXYZ(v,nx*inv,ny*radial*inv,nz*radial*inv)
   }
 }
 for(let i=0;i<marks.length;i++){
   span(i,marks[i])
   for(let j=0;j<stride;j++){
     const c=colours[profile[j][4]]
     const a=i*stride+j,b=i*stride+(j+1)%stride
     color.setXYZ(a,c.r,c.g,c.b)
     if(i===marks.length-1||stock&&[1,5,7,11].includes(j)||!stock&&j%2)continue
     const l=bottom?b:a,r=bottom?a:b
     index.set([l,r,l+stride,r,r+stride,l+stride],offset)
     offset+=6
   }
 }
 if(offset!==index.length)throw Error('Winding contour')
 const g=new T.BufferGeometry()
 g.setIndex(new T.BufferAttribute(index,1))
 g.setAttribute('position',position)
 g.setAttribute('normal',normal)
 g.setAttribute('color',color)
 g.setAttribute('uv',uv)
 g.userData.woundStock=true
 g.computeBoundingSphere()
 const mesh=new T.Mesh(g,material)
 const step=index.length/(marks.length-1)
 let previous=-1
 function cut(at,override=mesh){
   if(bottom?at>=stop:at<=start){override.visible=false;return}
   override.visible=true
   const s=Math.min(stop,Math.max(start,at))
   let lo=1,hi=marks.length-1
   while(lo<hi){
     const m=(lo+hi)>>1
     if(bottom?marks[m]>s:marks[m]<s)lo=m+1;else hi=m
   }
   if(previous>=0&&previous!==lo)span(previous,marks[previous])
   span(lo,s)
   position.needsUpdate=normal.needsUpdate=uv.needsUpdate=true
   g.setDrawRange(0,lo*step)
   previous=lo
 }
 mesh.visible=false
 return {mesh,cut}
}

export function makeWinding(parent,bottom,name,y,z){
 const matte=(roughness,kind='paper')=>millFinish(new T.MeshStandardMaterial({vertexColors:true,roughness,metalness:0}),kind)
 const backing=strip('paper',bottom,0,total,matte(.691))
 const emulsion=strip('film',bottom,attach,attach+lightSensitive,matte(.456,'emulsion'))
 const tape=strip('tape',bottom,attach-9,attach+11,matte(.561))
 const root=backing.mesh
 root.name=name
 emulsion.mesh.name=name+' · wound negative'
 tape.mesh.name=name+' · wound splice'
 root.add(emulsion.mesh,tape.mesh)
 root.position.set(0,y,z)
 parent.add(root)
 function cut(path,roll=root){
   const bound=bottom?path.last:path.first
   roll.rotation.x=-(bottom?path.lowerAngle:path.upperAngle)
   backing.cut(bound,roll)
   emulsion.cut(bound,roll.children[0])
   tape.cut(bound,roll.children[1])
 }
 return {root,cut}
}

// A GLB is a still pose. Write only the lengths of the strips on each spool.
export function freezeWinding(mesh){
 const g=mesh.geometry
 if(!g.userData.woundStock)return
 const ids=g.index.array.slice(0,g.drawRange.count)
 let count=0
 for(const index of ids)count=Math.max(count,index+1)
 const solid=new T.BufferGeometry()
 for(const [key,a] of Object.entries(g.attributes)){
   solid.setAttribute(key,new T.BufferAttribute(a.array.slice(0,count*a.itemSize),a.itemSize))
 }
 solid.setIndex(new T.BufferAttribute(ids,1))
 mesh.geometry=solid
}
