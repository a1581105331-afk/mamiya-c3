import * as T from 'three'
import {peel} from './hide-relief.mjs'
import {borderSheet} from './engraving.mjs'

// The exposed bed has a very different finish from the stamped side panels.
// Sub-mm irregular wrinkle ridges replace the top face of the casting. Cut
// the original screw bores out of the same body, including the bevels.
function random(x,y){
 let h=Math.imul(7391+x,1580030173)^Math.imul(31337+y,1298074577)
 h=Math.imul(h^(h>>>16),1377651839)
 return ((h^(h>>>14))>>>0)/4294967296
}
function ridge(x,y){
 const i=Math.floor(x),j=Math.floor(y)
 let nearest=20,next=20,tone=0
 for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
   const u=a+.09+.82*random(a,b)-x,v=b+.09+.82*random(b+37,a)-y
   const q=u*u+v*v
   if(q<nearest){next=nearest;nearest=q;tone=random(b,a+991)}
   else if(q<next)next=q
 }
 const gap=Math.sqrt(next)-Math.sqrt(nearest)
 return (.58+.42*tone)/(1+gap*gap*38)+.09*tone
}
const fade=d=>Math.max(0,Math.min(1,d*3.31))
const panels=[[-340,340,69,211],[-340,-220,46,69],[-200,200,46,69],[220,340,46,69]]
function cell(i,j){
 const x=i*.1,y=j*.1,seed=random(i,j)-.5
 const d=Math.min(34-Math.abs(x),y-4.6,21.1-y,
   Math.max(y-6.9,Math.abs(Math.abs(x)-21)-1))
 const gain=fade(d)
 const X=x+gain*seed*.044,Y=y+gain*(random(j,i)-.5)*.047
 const u=X+.068*Math.sin(2.81*Y+.73*X)+.034*Math.cos(11*Y-2*X)
 const v=Y+.071*Math.sin(3.97*X+2*Y)+.031*Math.sin(7.5*X-9*Y)
 const a=ridge(u*.944,v*1.358),b=ridge(v*2.329,u*2.215)
 const w=a*.79+b*.34+seed*.074
 return [X,Y,gain*(.039*w-.036),.349+gain*(.517*w-.124+seed*.063)]
}
const travelling=new WeakMap()
export const workingEnamel=g=>travelling.get(g)
export function crinkle(shell,face){
 const {remain,loops}=peel(shell,face)
 const patches=panels.map(([a,b,c,d])=>[[a,c],[b,c],[b,d],[a,d]].map(([x,y])=>[x*.1,y*.1]))
 const edge=borderSheet(loops,patches)
 const positions=[],colors=[],indices=[]
 // These panels share their station grid, including both cut-out rims.
 const map=new Int32Array(681*166).fill(-1)
 function vertex(x,y,z,tone){
   positions.push(x,y,z)
   colors.push(tone,tone*.968,tone*.917)
   return positions.length/3-1
 }
 const original=shell.attributes
 for(const i of remain)indices.push(vertex(original.position.getX(i),original.position.getY(i),original.position.getZ(i),.34))
 const count=positions.length/3
 for(let k=0;k<edge.p.length;k+=3)vertex(edge.p[k],edge.p[k+1],face,.349)
 for(const i of edge.t)indices.push(i+count)
 function get(i,j){
   const key=(i+340)+(j-46)*681
   if(map[key]<0){
     const [x,y,d,t]=cell(i,j)
     map[key]=vertex(x,y,face+d,t)
   }
   return map[key]
 }
 const staticIndex=indices.length
 for(const [a,b,c,d] of panels)for(let j=c;j<d;j++)for(let i=a;i<b;i++){
   const l=get(i,j),r=get(i+1,j),p=get(i+1,j+1),q=get(i,j+1)
   if(random(i+j,j)<.5)indices.push(l,r,p,l,p,q)
   else indices.push(l,r,q,q,r,p)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('color',new T.BufferAttribute(new Uint8Array(colors.map(x=>Math.round(x*255))),3,true))
 g.setIndex(indices)
 g.computeVertexNormals()
 const n=g.attributes.normal
 for(let k=0;k<remain.length;k++){
   const i=remain[k],v=original.normal
   n.setXYZ(k,v.getX(i),v.getY(i),v.getZ(i))
 }
 // Let the same ridges span larger triangles only when they project
 // below one pixel. Keep the cut-outs, bevels and screw seats verbatim.
 const fast=new T.BufferGeometry(),tri=indices.slice(0,staticIndex)
 for(const [a,b,c,d] of panels)for(let j=c;j<d;j+=3)for(let i=a;i<b;i+=4){
   const end=Math.min(d,j+3)
   const l=get(i,j),r=get(i+4,j),p=get(i+4,end),q=get(i,end)
   tri.push(l,r,p,l,p,q)
 }
 for(const key of Object.keys(g.attributes))fast.setAttribute(key,g.attributes[key])
 fast.setIndex(tri)
 travelling.set(g,fast)
 return g
}

// Interlocking short ribs in the harder black finish of the lens
// standard. Sink the troughs into the casting; never lift a register.
export function paintHeight(x,y){
 const u=x+.113*Math.sin(3.87*y+1.29*x)+.044*Math.cos(6.2*y-2.7*x)
 const v=y+.121*Math.sin(3.11*x+2.197*y)+.029*Math.sin(7.2*x-4.8*y)
 const a=ridge(.748*u+.26*v,1.06*v-.25*u)
 const b=ridge(1.69*v-.85*u,1.483*u+.77*v)
 const c=ridge(.37*x,.494*y)
 const wave=.58*a+.324*b+.119*c
 return Math.min(0,.071*wave-.058)
}
