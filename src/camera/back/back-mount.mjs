// C3, Fig.10. The slotted middle knuckle is part of the chassis. Both
// outboard eyes belong to the removable lid. Dimensions fitted from the
// bottom and open views (4475, 4502, 4503), in mm. The internal spring,
// detent travel and radii are inferred working clearances.
import * as T from 'three'
import {millFinish} from '../../render/lighting.mjs'
import {embossHide} from '../../materials/hide-relief.mjs'

const pi=Math.PI,half=pi/2,tau=pi*2
export const backAxis=Object.freeze({y:-69.638,z:-32.47,max:178*pi/180,release:72*pi/180})
export const socketZ=20.78
const centre=20.754,eyeStart=20.866,eyeEnd=35.18
const bore=1.326,outer=1.812,pin=12.19,stroke=3.308,rest=-1.489,park=.046
const clamp=n=>Math.min(1,Math.max(0,n))
function ease(v){const t=clamp(v);return t*t*(3-2*t)}

// Start with both dog-leg apertures through a flat piece of stock. Subdivide
// each face at the same angular stations before rolling it about X. Simply
// bending an extruded polygon would draw chords through the bore, notably
// across the radiused inside corner of each of the two slots.
function sliced(blank,lo,hi,bands,emit,keep=false){
 const pitch=(hi-lo)/bands
 const {position:p,normal:n}=blank.attributes
 function clip(poly,y,above){
   const out=[]
   for(let i=0;i<poly.length;i++){
     const a=poly[i],b=poly[(i+1)%poly.length]
     if(above?a[1]>=y:a[1]<=y)out.push(a)
     if((a[1]<y&&b[1]>y)||(a[1]>y&&b[1]<y)){
       const t=(y-a[1])/(b[1]-a[1])
       out.push(a.map((v,j)=>j===1?y:v+(b[j]-v)*t))
     }
   }
   return out
 }
 for(let i=0;i<p.count;i+=3){
   const tri=[i,i+1,i+2].map(j=>[p.getX(j),p.getY(j),p.getZ(j),n.getX(j),n.getY(j),n.getZ(j)])
   const a=Math.min(...tri.map(q=>q[1])),b=Math.max(...tri.map(q=>q[1]))
   if(b<lo&&keep)emit(tri)
   else if(a>hi&&keep)emit(tri)
   else{
     if(keep&&a<lo)emit(clip(tri,lo,false))
     if(keep&&b>hi)emit(clip(tri,hi,true))
     const low=Math.max(0,Math.floor((a-lo)/pitch))
     const high=Math.min(bands-1,Math.floor((b-lo)/pitch))
     for(let j=low;j<=high;j++)emit(clip(clip(tri,lo+j*pitch,true),lo+(j+1)*pitch,false))
   }
 }
}

function sleeve(){
 const r=1.29,edge=.043,lo=-pi*r,hi=pi*r
 const wrap=new T.Shape()
 wrap.moveTo(-centre+edge,lo-.2);wrap.lineTo(centre-edge,lo-.2)
 wrap.lineTo(centre-edge,hi+.2);wrap.lineTo(-centre+edge,hi+.2);wrap.closePath()
 for(const s of [-1,1]){
   const a=pin-stroke,b=pin,y=rest*r,z=park*r,h=.774,k=.749
   const p=new T.Path()
   p.moveTo(s*(a-k),y)
   p.bezierCurveTo(s*(a-k),y-h*.55,s*(a-k*.55),y-h,s*a,y-h)
   p.lineTo(s*b,y-h)
   p.bezierCurveTo(s*(b+k*.56),y-h,s*(b+k),y-h*.56,s*(b+k),y)
   p.bezierCurveTo(s*(b+k),y+h*.56,s*(b+k*.56),y+h,s*b,y+h)
   p.lineTo(s*(a+k+.121),y+h)
   p.quadraticCurveTo(s*(a+k),y+h,s*(a+k),y+h+.121)
   p.lineTo(s*(a+k),z)
   p.bezierCurveTo(s*(a+k),z+h*.55,s*(a+k*.55),z+h,s*a,z+h)
   p.bezierCurveTo(s*(a-k*.55),z+h,s*(a-k),z+h*.55,s*(a-k),z)
   p.closePath()
   wrap.holes.push(p)
 }
 const blank=new T.ExtrudeGeometry(wrap,{depth:outer-bore-2*edge,curveSegments:6,
   bevelThickness:edge,bevelSize:edge,bevelSegments:2})
 const P=[],N=[],idx=[],uv=[]
 function emit(poly){
   if(poly.length<3)return
   const first=P.length/3
   for(const [x,y,h,u,v,w] of poly){
     const a=y/r,c=Math.cos(a),s=Math.sin(a),R=bore+edge+h
     P.push(x,-c*R,s*R)
     N.push(u,s*v-c*w,c*v+s*w)
     uv.push(x/(2*centre)+.5,(y-lo)/(hi-lo))
   }
   for(let i=1;i+1<poly.length;i++)idx.push(first,first+i,first+i+1)
 }
 sliced(blank,lo,hi,80,emit)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(P,3))
 g.setAttribute('normal',new T.Float32BufferAttribute(N,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(idx)
 blank.dispose()
 return g
}

// A common spring has a fixed wire diameter as its pitch changes.
// Both end coils close up against the shoulders of the sliding pins.
function wire(parent,shape,finish){
 const loops=16,steps=loops*14,around=8,wire=.137,r=1.018
 const index=[],P=new Float32Array((steps+1)*around*3),N=new Float32Array(P.length)
 const g=new T.BufferGeometry(),p=new T.BufferAttribute(P,3),n=new T.BufferAttribute(N,3)
 for(let i=0;i<steps;i++)for(let j=0;j<around;j++){
   const a=i*around+j,b=i*around+(j+1)%around
   index.push(a,b,a+around,b,b+around,a+around)
 }
 g.setAttribute('position',p);g.setAttribute('normal',n);g.setIndex(index)
 const spring=shape(parent,g,finish)
 spring.name='31 · Return spring'
 g.userData.flex=true
 let last
 return reach=>{
   if(last===reach)return
   last=reach
   const h=reach-wire-.006,close=wire*2.025,d=(2*h-2*close)/(loops-2)
   for(let i=0;i<=steps;i++){
     const q=i/steps*loops,t=tau*q,c=Math.cos(t),s=Math.sin(t)
     const outer=q<=1||q>=loops-1,pitch=(outer?close:d)/tau
     const x=q<=1?close*q-h:q>=loops-1?h-(loops-q)*close:close-h+(q-1)*d
     const len=Math.hypot(pitch,r)
     for(let j=0;j<around;j++){
       const a=tau*j/around,u=Math.cos(a),v=Math.sin(a)
       const X=-r*v/len,Y=c*u-s*pitch*v/len,Z=s*u+c*pitch*v/len
       const id=i*around+j
       p.setXYZ(id,x+wire*X,r*c+wire*Y,r*s+wire*Z)
       n.setXYZ(id,X,Y,Z)
     }
   }
   p.needsUpdate=n.needsUpdate=true
   g.computeBoundingBox();g.computeBoundingSphere()
 }
}

// Independent of frame counter, film transport and door catch. A study
// poses the same removable lid, then restores the shooting state.
export function buildBackMount(back,tools,reach){
 const {shape,group,mat,box,black,nickel}=tools
 const fixed=group(back,0,backAxis.y,-reach,'hinge')
 fixed.name='31 · Fixed hinge'
 const hinge=group(back,0,backAxis.y,-reach,'door')
 hinge.name='31 · Removable back and outer eyes'
 const door=group(hinge,0,-backAxis.y,8+reach)
 door.name='Hinged 120 back'
 const alloy=millFinish(mat(0xd7d4cd,.828,.337),'frost')
 const pivot=millFinish(mat(0xaaa498,.862,.296),'turned')
 const handle=millFinish(mat(0xd1cfca,.839,.249),'turned')
 const shell=shape(fixed,sleeve(),alloy)
 shell.name='31 · Slotted centre sleeve'
 // A socket bearing is a through tube, including the chamfer in its mouth.
 function turn(parent,material,profile,sign,name){
   const pts=profile.map(([x,r])=>new T.Vector2(r,x))
   const g=new T.LatheGeometry(pts,56).rotateZ(-sign*half)
   const obj=shape(parent,g,material)
   obj.name='31 · '+name
   return obj
 }
 const rods=[],tail=7.272
 for(const sign of [-1,1]){
   const a=eyeStart,b=eyeEnd
   turn(hinge,alloy,[[a,1.37],[a,1.73],[a+.02,1.767],[a+.083,1.79],[b-.12,1.79],[b-.05,1.769],
     [b,1.711],[b,1.383],[b-.166,1.243],[a+.155,1.243],[a,1.37]],sign,'Outer eye')
   // Solid roots folded up below the leather on either wing.
   box(hinge,alloy,sign*27.8,1.548,1.362,13.215,.477,2.092,.162).name='31 · Rolled hinge leaf'
   const rod=group(fixed)
   rod.name='31 · '+(sign===1?'Right':'Left')+' sliding pin'
   turn(rod,pivot,[[tail,0],[tail,1.156],[tail+.09,1.236],[centre-.72,1.236],[centre-.56,1.124],
     [23.22,1.124],[23.36,1.09],[23.504,.962],[23.521,.893],[23.521,0]],sign,'Sliding journal')
   const lever=turn(rod,handle,[[.976,0],[.976,.632],[1.791,.632],[1.897,.656],[2.05,.71],
     [4.326,.71],[4.42,.69],[4.581,.584],[4.689,.424],[4.755,.194],[4.772,0]],1,'Release lever')
   lever.position.x=sign*pin
   lever.rotation.z=-half
   rods.push({sign,rod})
 }
 const compress=wire(fixed,shape,nickel)
 const saddle=box(fixed,black,0,2.229,.024,40.768,1.38,1.554,.243)
 saddle.name='31 · Fixed hinge web'
 const phase=(t)=>[ease(t/.252),ease((t-.252)/.26),ease((t-.512)/.488)]
 function pins(push=0,twist=0){
   const shift=stroke*push
   for(const {rod,sign} of rods){
     rod.position.x=-sign*shift
     rod.rotation.x=-(rest+(park-rest)*twist)
   }
   compress(tail-shift)
 }
 function seat(open=0,slide=0){
   hinge.rotation.x=open
   hinge.position.set(0,backAxis.y-14.44*slide,-reach+22.19*slide)
 }
 function pose(t=0){
   const [push,twist,slide]=phase(t)
   pins(push,twist)
   seat(backAxis.release,slide)
 }
 function reset(open=0){
   pins()
   seat(open)
 }
 reset()
 return {hinge,door,fixed,pose,pins,reset}
}

// One sheet of embossed material from the latch to the underside. Distance
// down the cover follows the outside arc, including the microrelief. The
// interior face and side bevels are divided before bending as well.
export function backReturn({hinge,door},lacquer,tools){
 const {shape,leather}=tools
 const origin=door.position.z
 const start=7.65,seam=start+backAxis.y
 const shell=new T.Shape()
 shell.moveTo(-2.052,1.761)
 shell.lineTo(-9.85,1.761)
 shell.bezierCurveTo(-16.61,1.761,-origin-.56,3.164,-origin-.56,start+.137)
 shell.lineTo(-origin+2.68,start+.137)
 shell.bezierCurveTo(-origin+2.68,3.736,-14.351,2.404,-9.85,2.404)
 shell.lineTo(-2.052,2.404)
 shell.closePath()
 const bent=new T.ExtrudeGeometry(shell,{depth:68.61,steps:1,bevelThickness:.075,bevelSize:.075,bevelSegments:2,curveSegments:36})
 shape(hinge,bent.rotateY(half),lacquer,-34.305).name='31 · Curved door return'
 const path=new T.CurvePath(),pt=(y,z)=>new T.Vector3(0,y,z)
 path.add(new T.LineCurve3(pt(1.381,2.105),pt(1.381,9.851)))
 path.add(new T.CubicBezierCurve3(pt(1.381,9.851),pt(1.381,17.34),pt(2.556,origin+1.81),pt(start,origin+1.81)))
 const length=path.getLength(),end=seam-length
 function panel(cut){
   const raw=new T.ExtrudeGeometry(cut,{depth:.96,bevelSize:.24,bevelThickness:.24,bevelSegments:3,curveSegments:16})
   const P=[],N=[]
   function add([x,y,z,nx,ny,nz]){P.push(x,y,z);N.push(nx,ny,nz)}
   sliced(raw,end-.266,seam+.008,43,poly=>{
     for(let j=1;j<poly.length-1;j++){add(poly[0]);add(poly[j]);add(poly[j+1])}
   },true)
   const stock=new T.BufferGeometry()
   stock.setAttribute('position',new T.Float32BufferAttribute(P,3))
   stock.setAttribute('normal',new T.Float32BufferAttribute(N,3))
   const cover=embossHide(stock,cut,1.2,65,139,true,65)
   const {position:p,normal:n}=cover.attributes
   const map=new Map()
   for(let i=0;i<p.count;i++){
     const y=p.getY(i)
     if(y>=seam)continue
     let row=map.get(y)
     if(!row){
       const u=clamp((y-end)/length)
       const v=path.getPointAt(u),t=path.getTangentAt(u)
       const scale=.426+.574*ease((u-.475)/.525)
       row={v,t,scale}
       map.set(y,row)
     }
     const {v,t,scale}=row
     const dep=(p.getZ(i)-1.2)*scale,ny=n.getY(i),nz=n.getZ(i)
     p.setXYZ(i,p.getX(i),v.y-dep*t.z+backAxis.y,v.z+dep*t.y-origin-.61)
     n.setXYZ(i,n.getX(i),ny*t.y-nz*t.z,ny*t.z+nz*t.y)
   }
   raw.dispose();stock.dispose()
   shape(door,cover,leather(65,139),0,0,.61).name='Back leather panel'
 }
 return {panel,end}
}
