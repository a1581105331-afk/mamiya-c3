// Refine only the cap of a stamped or cast part. Start with the actual
// extrusion triangles. Boundary edges stay constrained, including every
// bevel, through bore and interrupted rim. The insertion pass walks the
// mesh from the previous point; local Delaunay flips remove long slivers.
import * as T from 'three'
import {peel} from './hide-relief.mjs'
import {paintHeight} from './crinkle.mjs'

const next=i=>i%3===2?i-2:i+1,prev=i=>i%3===0?i+2:i-1
const noise=(i,j)=>{
  let h=Math.imul(4129+i,2654435761)^Math.imul(j-1459,668265263)
  h=Math.imul(h^(h>>>13),2246822519)
  return ((h^(h>>>16))>>>0)/4294967296
}

function refine(loops,step,exposure,phase,far){
  // At most one new vertex fits in a grid cell. Allocating the working
  // half edges once avoids repeated growth and collection on WKWebView.
  // Use doubles until the final attribute write, just like ordinary arrays.
  let leftmost=Infinity,rightmost=-Infinity,bottom=Infinity,top=-Infinity,original=0
  for(const loop of loops)for(const [u,v] of loop){
    leftmost=Math.min(leftmost,u);rightmost=Math.max(rightmost,u)
    bottom=Math.min(bottom,v);top=Math.max(top,v);original++
  }
  const dy=step*Math.sqrt(.75),min=Math.floor(bottom/dy),max=Math.ceil(top/dy)
  const columns=Math.ceil(rightmost/step)-Math.floor(leftmost/step)+2
  const capacity=original+(max-min+1)*columns
  const x=new Float64Array(capacity),y=new Float64Array(capacity),height=new Float64Array(capacity)
  const boundary=[]
  let vertices=0,edges=0
  const pending=new Map(),stack=[]
  const ring=loops.map(row=>row.map(([a,b])=>{
    x[vertices]=a;y[vertices++]=b
    return new T.Vector2(a,b)
  }))
  const tris=T.ShapeUtils.triangulateShape(ring[0],ring.slice(1))
  const room=3*tris.length+6*(capacity-original)
  const face=new Int32Array(room),twin=new Int32Array(room)
  for(const t of tris){face[edges++]=t[0];face[edges++]=t[1];face[edges++]=t[2]}
  for(let i=0;i<edges;i++){
    const a=face[i],b=face[next(i)],k=b*original+a
    if(pending.has(k)){
      const j=pending.get(k)
      twin[i]=j;twin[j]=i
      pending.delete(k);stack.push(i)
    }else pending.set(a*original+b,i)
  }
  for(const e of pending.values()){
    const a=face[e],b=face[next(e)]
    const dx=x[b]-x[a],dy=y[b]-y[a]
    twin[e]=-boundary.push({e,x:x[a],y:y[a],dx,dy,inv:1/(dx*dx+dy*dy),
      low:Math.min(y[a],y[b]),high:Math.max(y[a],y[b]),
      minX:Math.min(x[a],x[b])-step*2,maxX:Math.max(x[a],x[b])+step*2})
  }
  function link(a,b){
    twin[a]=b
    if(b<0)boundary[-1-b].e=a
    else twin[b]=a
  }
  function area(a,b,u,v){
    return (x[b]-x[a])*(v-y[a])-(y[b]-y[a])*(u-x[a])
  }
  function relax(){
    while(stack.length){
      const e=stack.pop(),h=twin[e]
      if(h<0)continue
      const n=next(e),t=prev(e),s=next(h),u=prev(h)
      const A=face[e],B=face[h],C=face[t],D=face[u]
      const ax=x[A]-x[D],ay=y[A]-y[D],bx=x[B]-x[D],by=y[B]-y[D]
      const cx=x[C]-x[D],cy=y[C]-y[D]
      const determinant=(ax*ax+ay*ay)*(bx*cy-by*cx)
        +(bx*bx+by*by)*(cx*ay-cy*ax)+(cx*cx+cy*cy)*(ax*by-ay*bx)
      if(determinant<=1e-12*(1+(ax*ax+ay*ay)*(bx*bx+by*by+cx*cx+cy*cy))||area(C,D,x[B],y[B])<=1.e-9||area(D,C,x[A],y[A])<=1.e-9)continue
      const bc=twin[n],ca=twin[t],ad=twin[s],db=twin[u]
      face[e]=C;face[n]=D;face[t]=B
      face[h]=D;face[s]=C;face[u]=A
      link(n,db);link(t,bc);link(s,ca);link(u,ad)
      stack.push(n,t,s,u)
    }
  }
  relax()
  function insert(a,b,z,at){
    let i=at
    for(let j=0;j<140;j++){
      const e=i-i%3,A=face[e],B=face[e+1],C=face[e+2]
      const ab=area(A,B,a,b),bc=area(B,C,a,b),ca=area(C,A,a,b)
      if(ab<0||bc<0||ca<0){
        i=twin[e+(ab<0?0:bc<0?1:2)]
        if(i<0)break
        continue
      }
      if(Math.min(ab,bc,ca)<1e-9)break
      const t=vertices++,f=edges
      x[t]=a;y[t]=b;height[t]=z
      const back=twin[e+2]
      face[e+2]=t
      face[f]=B;face[f+1]=C;face[f+2]=t
      face[f+3]=C;face[f+4]=A;face[f+5]=t;edges+=6
      link(f,twin[e+1]);link(f+3,back)
      link(e+1,f+2);link(e+2,f+4);link(f+1,f+5)
      stack.push(e,f,f+3)
      relax()
      return e
    }
    return at
  }
  // A boundary farther than two pitches cannot change the clearance.
  const band=1/(6*step),baseX=Math.floor(leftmost*band)-1
  const bins=Array.from({length:Math.ceil(columns/6)+5},()=>[])
  for(let j=min;j<=max;j++){
    const row=j*dy,span=[]
    for(const bin of bins)bin.length=0
    for(const edge of boundary){
      if(row<edge.low-step*2||row>edge.high+step*2)continue
      const lo=Math.floor(edge.minX*band)-baseX,hi=Math.floor(edge.maxX*band)-baseX
      for(let k=lo;k<=hi;k++)bins[k].push(edge)
      if(row>=edge.low&&row<edge.high)span.push({edge,u:edge.x+(row-edge.y)*edge.dx/edge.dy})
    }
    span.sort((a,b)=>a.u-b.u)
    for(let k=1;k<span.length;k+=2){
      const left=span[k-1],right=span[k].u
      let at=left.edge.e
      for(let i=Math.floor(left.u/step);i*step<right;i++){
        const I=far?i*2+(j&1):i,J=far?j*2:j,S=far?step/2:step
        const u=S*(I+.25+.49*(J&1)+.373*(noise(I,J)-.5))
        if(u<left.u||u>=right)continue
        const v=row+S*.384*(noise(J,I+74)-.5)
        const gain=exposure(u,v)
        if(gain<=0)continue
        let gap=4*step*step
        const near=bins[Math.floor(u*band)-baseX]
        for(let k=0;k<near.length;k++){
          const e=near[k]
          const a=u-e.x,b=v-e.y,t=Math.max(0,Math.min(1,(a*e.dx+b*e.dy)*e.inv))
          const ex=a-t*e.dx,ey=b-t*e.dy
          gap=Math.min(gap,ex*ex+ey*ey)
        }
        const d=Math.sqrt(gap)/step
        if(d<.44)continue
        const weight=Math.min(1,Math.max(0,(d-.83)/1.03))*Math.min(1,gain)
        at=insert(u,v,weight*paintHeight(u+phase,v),at)
      }
    }
  }
  if(vertices>capacity||edges>room)throw Error('Invalid casting dimensions')
  return {x:x.subarray(0,vertices),y:y.subarray(0,vertices),height:height.subarray(0,vertices),face:face.subarray(0,edges)}
}

const cache=new Map(),display=new WeakMap()
export const farCasting=g=>display.get(g)
export const castSwitch=6.7

export function castFace(part,z,step,key,exposure=()=>1,phase=0){
  let full=cache.get(key)
  if(!full){
    const fine=finish(part,z,step,key,exposure,phase)
    // Below the width of one pixel retain the exact stamped perimeter
    // and the lower-frequency physical relief. The full surface stays
    // available for picking, inspection, ray tests and glTF export.
    const far=finish(part,z,step*2,key,exposure,phase,true)
    cache.set(key,fine);display.set(fine,far)
    full=fine
  }
  part.geometry=full
  return part
}
function finish(part,z,step,key,exposure,phase,far=false){
  z-=part.position.z
  const shell=part.geometry,{remain,loops}=peel(shell,z)
  if(!loops.length)throw Error('Open casting '+key)
  const area=r=>Math.abs(r.reduce((a,[x,y],i)=>{
    const b=r[(i+1)%r.length]
    return a+x*b[1]-y*b[0]
  },0))
  loops.sort((a,b)=>area(b)-area(a))
  const {x,y,height,face}=refine(loops,step,exposure,phase,far)
  const base=remain.length,n=base+x.length
  const positions=new Float32Array(n*3),src=shell.attributes
  const index=n<65535?new Uint16Array(base+face.length):new Uint32Array(base+face.length)
  for(let i=0;i<base;i++){
    const j=remain[i]
    positions[3*i]=src.position.getX(j)
    positions[3*i+1]=src.position.getY(j)
    positions[3*i+2]=src.position.getZ(j)
    index[i]=i
  }
  for(let i=0;i<x.length;i++){
    positions[(i+base)*3]=x[i]
    positions[(i+base)*3+1]=y[i]
    positions[(i+base)*3+2]=z+height[i]
  }
  for(let i=0;i<face.length;i++)index[i+base]=base+face[i]
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(positions,3))
  g.setIndex(new T.BufferAttribute(index,1))
  g.computeVertexNormals()
  const normal=g.attributes.normal
  for(let i=0;i<base;i++)normal.setXYZ(i,src.normal.getX(remain[i]),src.normal.getY(remain[i]),src.normal.getZ(remain[i]))
  g.userData.enamel=key
  return g
}

