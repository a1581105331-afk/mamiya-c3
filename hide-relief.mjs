import * as T from 'three'
import {borderSheet} from './engraving.mjs'

// Viewed square-on (IMG_4500, IMG_4501), the stamp has two bowed legs
// and a shallow saddle across the top. Dimensions are in millimetres.
const pitchX=2.41,pitchY=2.18,count=12
const stamps=[]
let seed=4019
const rand=()=>((seed=seed*16807%2147483647)/2147483647-.5)
for(let j=0;j<count;j++)for(let i=0;i<count;i++){
  const u=2*Math.PI*i/count,v=2*Math.PI*j/count
  const a=.105*rand()+.021*Math.sin(2*u+v)
  stamps.push({
    x:.052*rand()+.041*Math.sin(u+2*v),y:.058*rand()+.023*Math.sin(2*u-v),
    w:1+.106*rand(),h:1+.081*rand(),gain:.945+.251*rand(),wear:rand(),bias:rand(),cos:Math.cos(a),sin:Math.sin(a)
  })
}
function stamp(i,j){
  return stamps[(i%count+count)%count+count*((j%count+count)%count)]
}

// A single contoured die. Each station describes the edge, the high
// point and the inner edge. The bottom end rolls into the sheet, the two
// shoulders meet across the saddle. Coordinates follow the owner's leather.
const left=[
  [[-.798,-.684],[-.515,-.943],[-.267,-.65]],
  [[-.946,-.389],[-.564,-.693],[-.263,-.484]],
  [[-1.023,.051],[-.628,-.059],[-.292,.009]],
  [[-.941,.587],[-.612,.392],[-.308,.236]],
  [[-.543,.936],[-.541,.662],[-.25,.307]]
]
const mirror=([x,y])=>[-x,y]
const control=[...left,[[0,.765],[0,.461],[0,.203]],...left.slice().reverse().map(row=>row.map(mirror))]
const bands=[]
for(let i=0;i<control.length;i++){
  bands.push(control[i])
  if(![2,3,4,5,6,7].includes(i))continue
  bands.push(control[i].map((v,k)=>v.map((_,c)=>
    (9*(control[i][k][c]+control[i+1][k][c])-control[i-1][k][c]-control[i+2][k][c])/16)))
}
// Keep the original rear surface and bevels; extract the actual outlines
// of the displaced cap, including the cylinder edge and all punched holes.
export function peel(shell,z){
  const p=shell.attributes.position,n=shell.attributes.normal
  const boundary=new Map(),remain=[]
  const pt=i=>[p.getX(i),p.getY(i)]
  const key=i=>pt(i).map(v=>Math.round(v*1e5)).join('/')
  for(let i=0;i<p.count;i+=3){
    if([i,i+1,i+2].every(j=>Math.abs(p.getZ(j)-z)<.0001&&n.getZ(j)>.999)){
      for(let j=0;j<3;j++){
        const a=i+j,b=i+(j+1)%3,x=key(a),y=key(b)
        if(x===y)continue
        if(!boundary.delete(y+'>'+x))boundary.set(x+'>'+y,[x,y,pt(a)])
      }
    }else remain.push(i,i+1,i+2)
  }
  const next=new Map(),loops=[]
  for(const [a,b,p] of boundary.values())next.set(a,{b,p})
  while(next.size){
    let k=next.keys().next().value
    const loop=[]
    while(next.has(k)){
      const {b,p}=next.get(k)
      loop.push(p);next.delete(k);k=b
    }
    if(loop.length>=3)loops.push(loop)
  }
  return {loops,remain}
}
// The floor and crown form one continuous surface. The rectangular cell
// boundary lies in the plane of the hide and is shared with its neighbours.
const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>[x*pitchX/2,y*pitchY/2])
const stations=[]
for(let j=0;j<bands.length;j++){
  const [o,c,i]=bands[j]
  const end=j===0||j===bands.length-1,half=(bands.length-1)/2
  const crest=[0,.157,.196,.204,.206,.203,.171,.134,.098][Math.min(j,2*half-j)]
  const blend=(p,q,t)=>p.map((x,k)=>x+(q[k]-x)*t)
  const row=[o,blend(o,c,.332),c,blend(c,i,.652),i]
  for(let k=0;k<row.length;k++){
    if(end&&(k===1||k===3))row[k][1]-=.046
    stations.push({xy:row[k],z:crest*[0,.667,1,.653,0][k],j,k,
      rim:end||k===0||k===4,centre:k===2})
  }
}
// Clip only perimeter cells. This keeps a continuous pattern right up to a
// punched hole or a chrome rim, with the cut edge pressed back to bed level.
function edgePatch(cell,indices,points){
  const {cut,segments}=cell
  const verts=[],faces=[],used=new Map()
  function add(p){
    // In millimetres this is an exact integer pair for every C3 panel.
    const id=Math.round(p[0]*10000)*4194304+Math.round(p[1]*10000)
    if(used.has(id))return used.get(id)
    const i=verts.length
    used.set(id,i)
    let distance=1
    for(let k=0;k<segments.length;k++){
      const e=segments[k],x=e[0],y=e[1],dx=e[2],dy=e[3],len=e[4]
      const u=Math.min(1,Math.max(0,((p[0]-x)*dx+(p[1]-y)*dy)/len))
      distance=Math.min(distance,(p[0]-x-u*dx)**2+(p[1]-y-u*dy)**2)
    }
    const taper=Math.min(1,Math.sqrt(distance)/.196)
    const v=p.slice()
    v[2]*=taper;v[3]*=taper;v[4]*=taper
    v[5]=Math.sqrt(Math.max(.0001,1-v[3]*v[3]-v[4]*v[4]))
    verts.push(v)
    return i
  }
  // Clip all nine attributes with the same weights. The buffers hold
  // references until an actual crossing; most triangles need no allocation.
  const a=[],b=[],ids=[]
  function side(input,n,A,B,out){
    if(!n)return 0
    const u=B[0]-A[0],v=B[1]-A[1]
    let last=input[n-1],d=(last[1]-A[1])*u-(last[0]-A[0])*v,len=0
    for(let j=0;j<n;j++){
      const p=input[j],e=(p[1]-A[1])*u-(p[0]-A[0])*v
      if((e<0)!==(d<0)){
        const t=d/(d-e),q=new Array(9)
        for(let k=0;k<9;k++)q[k]=last[k]+(p[k]-last[k])*t
        out[len++]=q
      }
      if(e>=0)out[len++]=p
      last=p;d=e
    }
    return len
  }
  for(let i=0;i<cut.t.length;i+=3){
    const [A,B,C]=cut.t.slice(i,i+3).map(k=>[cut.p[3*k],cut.p[3*k+1]])
    const x0=Math.min(A[0],B[0],C[0]),x1=Math.max(A[0],B[0],C[0])
    const y0=Math.min(A[1],B[1],C[1]),y1=Math.max(A[1],B[1],C[1])
    for(let j=0;j<indices.length;j+=3){
      const l=a[0]=points[indices[j]],m=a[1]=points[indices[j+1]],r=a[2]=points[indices[j+2]]
      if(Math.max(l[0],m[0],r[0])<x0||Math.min(l[0],m[0],r[0])>x1||
         Math.max(l[1],m[1],r[1])<y0||Math.min(l[1],m[1],r[1])>y1)continue
      let n=side(a,3,A,B,b)
      n=side(b,n,B,C,a)
      n=side(a,n,C,A,b)
      if(n<3)continue
      for(let k=0;k<n;k++)ids[k]=add(b[k])
      for(let k=2;k<n;k++){
        const l=ids[0],m=ids[k-1],r=ids[k]
        if(l!==m&&m!==r&&l!==r)faces.push(l,m,r)
      }
    }
  }
  return {points:verts,indices:faces}
}
function locate(loops,x,y){
  let inside=false
  const segments=[]
  for(const loop of loops){
    let [ax,ay]=loop.at(-1)
    for(const [bx,by] of loop){
      const dx=bx-ax,dy=by-ay
      if((ay>y)!==(by>y)&&x<(y-ay)*dx/dy+ax)inside=!inside
      if(Math.min(ax,bx)<x+1.65&&Math.max(ax,bx)>x-1.65&&Math.min(ay,by)<y+1.65&&Math.max(ay,by)>y-1.65){
        const len=dx*dx+dy*dy
        if(len>.0000001){
          const u=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/len))
          if((ax+dx*u-x)**2+(ay+dy*u-y)**2<1.66**2)segments.push([ax,ay,dx,dy,len])
        }
      }
      ax=bx;ay=by
    }
  }
  if(!segments.length)return inside?{}:null
  const cut=borderSheet(loops,[corners.map(([a,b])=>[x+a,y+b])],true)
  return cut.t.length?{cut,segments}:null
}
const bedTint=new T.Color(0x221f1d),stemTint=new T.Color(0x23211e)
function dieSurface(p,sx){
  const data=[]
  const add=(a,b,z,tint,tone)=>data.push([a,b,z,0,0,1,tint.r*tone,tint.g*tone,tint.b*tone])
  for(const {xy:[a,b],z,j,rim,centre} of stations){
    const squeeze=1+(j-8)*p.bias*.009
    const twist=.06*Math.sin(j*.825+p.w*31)*p.wear
    const dx=p.x+a*p.w*squeeze*p.cos-b*p.h*p.sin+twist
    const dy=p.y+b*p.h*p.cos+a*p.w*p.sin
    const worn=1+p.bias*b*.087+p.wear*a*.08
    const height=z*p.gain*(j===5||j===11?1:worn)
    add(dx,dy,height,rim?bedTint:stemTint,rim?1:(centre?1.19:1)+.41*p.wear)
  }
  for(const [a,b] of corners)add(a,b,0,bedTint,1)
  // Estimate both tangents on the rolled section itself. Area-weighted face
  // normals would let the large flat triangles pull down the side lights.
  for(let i=0;i<stations.length;i++){
    const {k,j}=stations[i],v=data[i]
    const a=data[k===0?i:i-1],b=data[k===4?i:i+1]
    const c=data[j===0?i:i-5],d=data[j===bands.length-1?i:i+5]
    const ax=(b[0]-a[0])*sx,ay=b[1]-a[1],az=b[2]-a[2]
    const bx=(d[0]-c[0])*sx,by=d[1]-c[1],bz=d[2]-c[2]
    const u=ay*bz-az*by,t=az*bx-ax*bz,n=Math.max(.003,ax*by-ay*bx)
    const fade=stations[i].rim?.052:1
    const inv=1/Math.hypot(u*fade,t*fade,n)
    v[3]=u*fade*inv;v[4]=t*fade*inv;v[5]=n*inv
  }
  return data
}
// A top cover uses a narrower pitch than the sides. Work in die space
// before contracting the finished sheet across the crown.
export function embossHide(shell,outline,face,w,h,lockFace=false,originY=h/2,sx=1){
  const {loops,remain}=peel(shell,face)
  if(!loops.length)throw Error('No leather face at '+face)
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity
  for(const loop of loops)for(const pt of loop){
    pt[0]/=sx
    minX=Math.min(minX,pt[0]);maxX=Math.max(maxX,pt[0])
    minY=Math.min(minY,pt[1]);maxY=Math.max(maxY,pt[1])
  }
  const cells=[],parts=[]
  const dies=patternsFor(sx)
  let count=remain.length,size=remain.length,peak=0
  for(let j=Math.floor((minY+originY)/pitchY);j<(maxY+originY)/pitchY;j++){
    for(let i=Math.floor((minX+w/(2*sx))/pitchX);i<(maxX+w/(2*sx))/pitchX;i++){
      const p=stamp(i,j),x=(i+.5)*pitchX-w/(2*sx),y=(j+.5)*pitchY-originY
      const hit=locate(loops,x,y)
      if(!hit)continue
      const cell={x,y,die:dies.get(p),...hit}
      if(hit.cut){
        const {points,pattern}=cell.die
        const part=edgePatch(cell,pattern,points.map(p=>{const q=p.slice();q[0]+=x;q[1]+=y;return q}))
        parts.push(part)
        count+=part.points.length;size+=part.indices.length
        for(const pt of part.points)peak=Math.max(peak,pt[2])
      }else{
        count+=cell.die.points.length;size+=cell.die.pattern.length
        cells.push(cell)
        peak=Math.max(peak,cell.die.peak)
      }
    }
  }
  const pos=new Float32Array(count*3),norm=new Float32Array(count*3),uv=new Float32Array(count*2),rgb=new Uint16Array(count*3)
  const idx=count>65535?new Uint32Array(size):new Uint16Array(size)
  const bed=face-(lockFace?peak:.134)
  const polish=new Uint8ClampedArray(count)
  const src=shell.attributes.position,n=shell.attributes.normal
  let vertex=0,tri=0
  function put(x,y,z,nx,ny,nz,r,g,b){
    const k=3*vertex
    pos[k]=x;pos[k+1]=y;pos[k+2]=z
    norm[k]=nx;norm[k+1]=ny;norm[k+2]=nz
    rgb[k]=Math.round(65535*r);rgb[k+1]=Math.round(65535*g);rgb[k+2]=Math.round(65535*b)
    polish[vertex]=Math.round((z-bed)*1224)
    uv[vertex*2]=x/w+.5;uv[vertex*2+1]=(y+originY)/h
    vertex++
  }
  for(const i of remain){
    idx[tri++]=vertex
    const z=src.getZ(i)
    put(src.getX(i),src.getY(i),z>0?z*bed/face:z,n.getX(i),n.getY(i),n.getZ(i),bedTint.r,bedTint.g,bedTint.b)
  }
  function append(faces,points,dx=0,dy=0){
    for(const i of faces)idx[tri++]=vertex+i
    for(let i=0;i<points.length;i++){
      const p=points[i]
      put((p[0]+dx)*sx,p[1]+dy,bed+p[2],p[3],p[4],p[5],p[6],p[7],p[8])
    }
  }
  const diesUsed=[]
  for(const {x,y,die} of cells){
    append(die.pattern,die.points,x,y)
    diesUsed.push(die)
  }
  const firstBoundary=tri
  for(const {points,indices} of parts)append(indices,points)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(pos,3))
  geo.setAttribute('color',new T.BufferAttribute(rgb,3,true))
  geo.setAttribute('c3Crest',new T.BufferAttribute(new Uint8Array(polish.buffer),1,true))
  geo.setAttribute('uv',new T.BufferAttribute(uv,2))
  geo.setAttribute('normal',new T.BufferAttribute(norm,3))
  geo.setIndex(new T.BufferAttribute(idx,1))
  workingMeshes.set(geo,{start:remain.length,firstBoundary,diesUsed})
  return geo
}


// Continuous cover around a rolled edge. The die coordinates are
// transverse distance and arc length; the section is in local Y/Z.
export function rolledHide(profile,width,sx,lift){
  const length=profile.getLength(),strip=new T.Shape(),w=width/2
  strip.moveTo(-w,0);strip.lineTo(w,0);strip.lineTo(w,length);strip.lineTo(-w,length)
  strip.closePath()
  const stock=new T.ExtrudeGeometry(strip,{depth:.33,bevelSize:.05,bevelThickness:.05,bevelSegments:2})
  const cover=embossHide(stock,strip,.38,width,length,true,0,sx)
  const {position:p,normal:n}=cover.attributes
  for(let i=0;i<p.count;i++){
    const t=Math.max(0,Math.min(1,p.getY(i)/length))
    const v=profile.getPointAt(t),s=profile.getTangentAt(t)
    const depth=p.getZ(i)-.38+lift,ny=n.getY(i),nz=n.getZ(i)
    p.setXYZ(i,p.getX(i),v.y-depth*s.z,v.z+depth*s.y)
    n.setXYZ(i,n.getX(i),ny*s.y-nz*s.z,ny*s.z+nz*s.y)
  }
  return cover
}

// Both left/right wheel pairs can share their respective indexed mesh.
export function wheelHide(radius,thickness,span,segments){
  const disc=new T.CylinderGeometry(radius,radius,thickness,segments).rotateX(Math.PI/2)
  const edge=new T.Shape()
  edge.absarc(0,0,radius-.23,0,2*Math.PI)
  return embossHide(disc.toNonIndexed(),edge,thickness/2,span,span,true)
}

// At less than a pixel of screen space between successive tool stations,
// use a sparser set of cross sections of the SAME pressed mesh. No plane
// or normal-map substitute. The rim, clipped stamps and every pore remain.
const workingMeshes=new WeakMap()
// Triangulate the gutter after warping each die. Connecting every stamp
// to the same corners can fold narrow triangles over a neighbouring leg.
function join(points,rows,columns){
  const id=(x,y)=>rows[y]*5+columns[x]
  const width=columns.length,height=rows.length
  const border=[]
  for(let i=0;i<width;i++)border.push(id(i,0))
  for(let j=1;j<height;j++)border.push(id(width-1,j))
  for(let i=width-2;i>=0;i--)border.push(id(i,height-1))
  for(let j=height-2;j>0;j--)border.push(id(0,j))
  const v2=([x,y])=>new T.Vector2(x,y)
  const joining=T.ShapeUtils.triangulateShape(corners.map(v2),[border.map(i=>v2(points[i]))])
  const table=[...corners.map((_,i)=>stations.length+i),...border]
  const order=joining.flatMap(face=>face.map(i=>table[i]))
  for(let j=1;j<height;j++)for(let i=1;i<width;i++){
    const a=id(i-1,j-1),b=id(i,j-1),c=id(i-1,j),d=id(i,j)
    order.push(a,b,c,b,d,c)
  }
  return order
}
// The two end fillets remain in even the coarsest profile. Dropping
// them flattens the ends and costs more highlight energy than dropping
// four sections along the long shoulders.
export function hideLevel(pxPerMm){
  return pxPerMm<4.68?'distant':pxPerMm<6.8?'working':'full'
}
const variants=new Map()
function patternsFor(sx){
  if(variants.has(sx))return variants.get(sx)
  const cells=new Map()
  for(const p of stamps){
    const points=dieSurface(p,sx)
    const pattern=join(points,bands.map((_,i)=>i),[0,1,2,3,4])
    const abbreviated=join(points,[0,1,2,4,6,7,8,9,10,12,14,15,16],[0,1,2,3,4])
    const distant=join(points,[0,1,2,4,6,8,10,12,14,15,16],[0,1,2,3,4])
    const peak=Math.max(...points.map(q=>q[2]))
    cells.set(p,{points,pattern,abbreviated,distant,peak})
  }
  variants.set(sx,cells)
  return cells
}
export function workingHide(full,distant=false){
  const settings=workingMeshes.get(full)
  if(!settings)return
  const level=distant?'distant':'abbreviated'
  if(settings[level])return settings[level]
  const {start,firstBoundary,diesUsed}=settings
  const g=new T.BufferGeometry(),indices=full.index.array
  for(const key of Object.keys(full.attributes))g.setAttribute(key,full.attributes[key])
  const length=diesUsed.reduce((n,die)=>n+die[level].length,start+indices.length-firstBoundary)
  const preview=new indices.constructor(length)
  preview.set(indices.subarray(0,start))
  let dst=start
  for(let j=0;j<diesUsed.length;j++){
    const i=start+j*(stations.length+4)
    for(const k of diesUsed[j][level])preview[dst++]=i+k
  }
  preview.set(indices.subarray(firstBoundary),dst)
  g.setIndex(new T.BufferAttribute(preview,1))
  return settings[level]=g
}
