// Geometry for machined dials and the ink that sits inside their cuts.
// No raster, alpha test, font file or camera-facing plane is involved.
import * as T from 'three'
import Clipper from 'clipper-lib'
import {unit,pt} from './dies.mjs'
export {Dies} from './dies.mjs'

const {ctUnion,ctDifference,ctIntersection}=Clipper.ClipType
const {ptSubject,ptClip}=Clipper.PolyType,nonzero=Clipper.PolyFillType.pftNonZero
const {Clipper:C}=Clipper
function boolean(subject,clip=[],mode=ctUnion,tree=false){
 const co=new C(), out=tree?new Clipper.PolyTree():[]
 co.AddPaths(subject,ptSubject,true)
 if(clip.length)co.AddPaths(clip,ptClip,true)
 co.Execute(mode,out,nonzero,nonzero)
 return out
}
function contours(s,steps=16){
 const {shape,holes}=s.extractPoints(steps)
 return [shape,...holes].map((vertices,j)=>{
   const p=vertices.map(v=>pt(v.x,v.y))
   if(C.Orientation(p)!==(j===0))p.reverse()
   return p
 })
}
const vector=({X,Y})=>new T.Vector2(X/unit,Y/unit)
function fill(target,tree,z,flip=false){
 function draw(node){
   if(!node.IsHole()){
     const outer=node.Contour().map(vector)
     const holes=node.Childs().map(c=>c.Contour().map(vector))
     const tris=T.ShapeUtils.triangulateShape(outer,holes)
     const base=target.p.length/3
     for(const loop of [outer,...holes])for(const v of loop)target.vertex(v.x,v.y,z,0,0,flip?-1:1)
     for(const [a,b,c] of tris)target.t.push(base+a,base+(flip?c:b),base+(flip?b:c))
   }
   for(const child of node.Childs())draw(child)
 }
 for(const child of tree.Childs())draw(child)
}
// Indexed surfaces with split normals at real machining edges.
class Surface{
 constructor(){this.p=[];this.n=[];this.t=[]}
 vertex(x,y,z,nx,ny,nz){
   this.p.push(x,y,z)
   this.n.push(nx,ny,nz)
 }
 // A counter-clockwise outside boundary points away from the solid. Reverse
 // it for the walls of a pocket. Inner islands are handled by their winding.
 walls(paths,low,high,inset=false){
   for(const path of paths){
     let a=path.at(-1)
     for(const b of path){
       const dx=b.X-a.X,dy=b.Y-a.Y,len=Math.hypot(dx,dy)
       if(len<.1){a=b;continue}
       const k=this.p.length/3
       const nx=(inset?-dy:dy)/len,ny=(inset?dx:-dx)/len
       for(const p of inset?[b,a]:[a,b]){
         this.vertex(p.X/unit,p.Y/unit,low,nx,ny,0)
         this.vertex(p.X/unit,p.Y/unit,high,nx,ny,0)
       }
       this.t.push(k,k+2,k+3,k,k+3,k+1)
       a=b
     }
   }
 }
 geometry(){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
   g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3))
   g.setIndex(this.t)
   return g
 }
 // Subdivide triangles along the axis of curvature, not merely the glyph
 // outline. This also keeps broad counters from cutting across the drum.
 sliced(step,origin=0){
   const geo=new Surface()
   const point=k=>[...this.p.slice(k*3,k*3+3),...this.n.slice(k*3,k*3+3)]
   const bin=x=>Math.floor((x-origin)/step+1e-7)
   const keep=(poly,at,sign)=>{
     const pts=[]
     let a=poly.at(-1)
     for(const b of poly){
       if((a[0]-at)*(b[0]-at)<-1e-13){
         const v=(at-a[0])/(b[0]-a[0])
         pts.push(a.map((c,i)=>c+(b[i]-c)*v))
       }
       if((b[0]-at)*sign>=-1e-8)pts.push(b)
       a=b
     }
     return pts
   }
   const cache=new Map()
   const index=v=>{
     const key=v.map(a=>Math.round(a*1e6)).join('/')
     if(cache.has(key))return cache.get(key)
     const i=geo.p.length/3
     geo.vertex(...v)
     cache.set(key,i)
     return i
   }
   for(let j=0;j<this.t.length;j+=3){
     const tri=[point(this.t[j]),point(this.t[j+1]),point(this.t[j+2])]
     const xs=tri.map(v=>v[0])
     const start=bin(Math.min(...xs)),end=bin(Math.max(...xs)-1e-8)
     for(let b=start;b<=Math.max(start,end);b++){
       let p=tri
       if(b>start)p=keep(p,origin+b*step,1)
       if(b<end)p=keep(p,origin+(b+1)*step,-1)
       const ids=p.map(index)
       for(let i=2;i<ids.length;i++){
         const a=ids[0],m=ids[i-1],c=ids[i]
         if(a!==m&&a!==c&&m!==c)geo.t.push(a,m,c)
       }
     }
   }
   return geo
 }
 // A front-reading camera shutter has two concentric tapered lands.
 // Warp every face, including the floor, uncut metal between figures
 // and vertical flanks of the inscriptions, into the same cone.
 cone(radius,beta,segments){
   const sheet=this.sliced(Math.PI*2*radius/segments)
   const {p,n}=sheet,slope=Math.sin(beta),scale=Math.cos(beta)
   for(let k=0;k<p.length;k+=3){
     const a=p[k]/radius,s=Math.sin(a),c=Math.cos(a)
     const y=p[k+1],z=p[k+2],r=radius+scale*y-slope*z
     p[k]=r*s;p[k+1]=r*c;p[k+2]=slope*y+scale*z
     const [t,u,v]=[n[k],n[k+1],n[k+2]]
     const nr=scale*u-slope*v
     n[k]=t*c+nr*s;n[k+1]=-t*s+nr*c;n[k+2]=slope*u+scale*v
   }
   return sheet.geometry()
 }
 cylindrical(radius,segments){
   const sheet=this.sliced(Math.PI*2*radius/segments)
   const {p,n}=sheet
   for(let k=0;k<p.length;k+=3){
     const a=p[k]/radius,r=radius+p[k+2]
     const sn=Math.sin(a),cs=Math.cos(a)
     const [u,v,w]=[n[k],n[k+1],n[k+2]]
     p[k+2]=-p[k+1];p[k]=r*sn;p[k+1]=r*cs
     n[k]=u*cs+w*sn;n[k+1]=-u*sn+w*cs;n[k+2]=-v
   }
   return sheet.geometry()
 }
}
const colors=new Map()
function paint(color){
 if(color?.isMaterial)return color
 if(!colors.has(color))colors.set(color,new T.MeshStandardMaterial({color,metalness:.085,roughness:.416}))
 return colors.get(color)
}
function mount(parent,g,m,z,name){
 const part=new T.Mesh(g,m)
 part.name=name
 part.position.z=z
 parent.add(part)
 return part
}
const plane=s=>s.geometry()
function layer(parent,paths,color,base,top,name,project){
 if(!paths.length)return
 const surface=new Surface(), tree=boolean(paths,[],ctUnion,true)
 fill(surface,tree,top)
 surface.walls(paths,base,top)
 fill(surface,tree,base,true)
 const g=project(surface)
 if(g.index.count===0)return
 return mount(parent,g,paint(color),0,name)
}
// Raised pad printing. The 0.02–0.04 mm film follows the substrate and has
// its own thickness, silhouettes and material on all sides.
export function printRelief(parent,die,z,name,thickness=.028,project=plane){
 const pieces=[]
 for(const [color,paths] of die.inks){
   const piece=layer(parent,boolean(paths),color,z-.003,z+thickness,name,project)
   if(piece)pieces.push(piece)
 }
 return pieces
}
export function curveRelief(parent,die,r,z,name,thickness=.027,segments=216){
 const pieces=printRelief(parent,die,0,name,thickness,s=>s.cylindrical(r,segments))
 for(const piece of pieces)piece.position.z=z
 return pieces
}
// Open the top of the blank. Preserve the original bevel, bottom cap and
// holes, so the adjoining screw heads and plate edges retain their datums.
function blank(parent,profile,material,z,depth,bevel,steps,name){
 const base=new T.ExtrudeGeometry(profile,{depth,bevelEnabled:!!bevel,bevelSegments:3,bevelSize:bevel,
   bevelThickness:bevel,curveSegments:steps})
 const h=depth+bevel,a=base.attributes.position,ix=[]
 for(let i=0;i<a.count;i+=3)if([0,1,2].some(n=>a.getZ(i+n)<h-1e-5))ix.push(i,i+1,i+2)
 base.setIndex(ix)
 return mount(parent,base,material,z-h,name)
}
// Cut one recess per outline all the way to the floor. Enamel occupies the
// lower part of each pocket, leaving the upper edges visible from the side.
function cut(parent,stock,material,die,z,name,depth,recess,project=plane,division=0){
 const pocket=new Surface(),paths=[]
 const inks=[]
 for(const [color,original] of die.inks){
   // Crossing scale curves share the same level. The first colour owns
   // the crossing so that two pigments never occupy the same triangle.
   let inside=boolean(original,stock,ctIntersection)
   if(paths.length)inside=boolean(inside,paths,ctDifference)
   if(!inside.length)continue
   inks.push([color,inside])
   paths.push(...inside)
 }
 const openings=boolean(paths)
 if(division){
   const cutouts=stock.slice(1)
   pocket.walls(cutouts,-.201,0)
   // Parallel slabs bound the length of triangles in the unwrapped drum.
   const left=stock[0][0].X/unit,right=stock[0][1].X/unit,ny=stock[0][2].Y/unit
   for(let i=0;i<division;i++){
     const a=left+(right-left)*i/division,b=left+(right-left)*(i+1)/division
     const rect=[pt(a,-ny),pt(b,-ny),pt(b,ny),pt(a,ny)]
     const section=openings.concat(cutouts).filter(loop=>loop.some(v=>v.X>=rect[0].X)&&loop.some(v=>v.X<=rect[1].X))
     fill(pocket,boolean([rect],section,ctDifference,true),0)
   }
 }else fill(pocket,boolean(stock,openings,ctDifference,true),0)
 pocket.walls(openings,-depth,0,true)
 fill(pocket,boolean(openings,[],ctUnion,true),-depth)
 const metal=mount(parent,project(pocket),material,z,name+' · recesses')
 for(const [color,polys] of inks){
   const piece=layer(parent,polys,color,-depth+.0008,-recess,name+' · enamel',project)
   if(piece)piece.position.z=z
 }
 return metal
}
export function engravePlate(parent,profile,material,die,z,d,b,name,{depth=.079,recess=.026,steps=20}={}){
 const base=blank(parent,profile,material,z,d,b,steps,name)
 cut(parent,contours(profile,steps),material,die,z,name,depth,recess)
 return base
}
// No end caps across the optical path. Complete the rest of the annulus
// with a turned section in the lens builder.
export function engraveRing(parent,material,die,outer,inner,z,name,depth=.089,recess=.024){
 const boundary=(r,s)=>Array.from({length:160},(_,i)=>pt(Math.sin(i*Math.PI/80)*r,-s*Math.cos(i*Math.PI/80)*r))
 return cut(parent,[outer.map(v=>pt(...v)),boundary(inner,-1)],material,die,z,name,depth,recess)
}
export function engraveCone(parent,material,die,land,name,depth=.077,recess=.023){
 const {r,z,beta,width}=land,half=Math.PI*r,y=width/2
 const stock=[[pt(-half,-y),pt(half,-y),pt(half,y),pt(-half,y)]]
 return cut(parent,stock,material,die,z,name,depth,recess,s=>s.cone(r,beta,240),24)
}
export function engraveDrum(parent,material,die,r,z,h,name,segments=240,slot=null){
 const m=Math.PI*r,v=h/2
 const stock=[[pt(-m,-v),pt(m,-v),pt(m,v),pt(-m,v)]]
 if(slot){
   const a=-slot.b*r,b=-slot.a*r,top=z-slot.z0,bottom=z-slot.z1
   stock.push([pt(a,bottom),pt(a,top),pt(b,top),pt(b,bottom)])
 }
 return cut(parent,stock,material,die,z,name,.083,.021,s=>s.cylindrical(r,segments),24)
}

// Cap the border around an array of adjoining relief patches. Merge the
// occupied rectangles before triangulating so the leather has no hidden
// sheet running through the raised work.
export function borderSheet(rings,patches,inside=false){
 const rim=new Surface()
 const paths=loops=>loops.map(p=>p.map(([x,y])=>pt(x,y)))
 fill(rim,boolean(paths(rings),paths(patches),inside?ctIntersection:ctDifference,true),0)
 return rim
}
