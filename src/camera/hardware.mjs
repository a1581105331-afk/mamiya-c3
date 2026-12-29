// Small controls cut from metal. The pattern is on the moving part, so
// neither the teeth nor their shadows stay fixed while the control turns.
import * as T from 'three'
import {millFinish} from '../render/lighting.mjs'
const pi=Math.PI,tau=pi*2
const polar=(r,a,z)=>[r*Math.cos(a),r*Math.sin(a),z]
function finish(data){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(data,3))
 g.computeVertexNormals()
 return g
}
// IMG_4486: crossed cuts across the band, no straight ribs. The pyramids
// are truncated by the cylindrical crest, and stop at the two rolled lips.
export function spoolKnurl(){
 const data=[],n=51,rows=8,dz=.561,da=tau/n
 const ring=(i,j,r)=>polar(r,(i+(j%2)*.5)*da,(j-rows/2)*dz)
 const quad=(a,b,c,d)=>{data.push(...a,...b,...c,...a,...c,...d)}
 for(let i=0;i<n;i++){
   for(let j=1;j<rows;j++) {
     const k=j%2,angle=(i+k*.5)*da,z=(j-rows/2)*dz
     const corners=[ring(i,j-1,9.61),ring(i+k,j,9.61),ring(i,j+1,9.61),ring(i+k-1,j,9.61)]
     const cap=[polar(9.92,angle,z-.093),polar(9.92,angle+.091*da,z),
       polar(9.92,angle,z+.093),polar(9.92,angle-.091*da,z)]
     for(let a=0;a<4;a++)quad(corners[a],corners[(a+1)%4],cap[(a+1)%4],cap[a])
     quad(...cap)
   }
   for(const d of [-1,1]){
     const j=d>0?rows:0
     const a=ring(i,j,9.61),b=ring(i+1,j,9.61),c=ring(i,j-d,9.61)
     const v=polar(9.81,(i+.5)*da,(j-rows/2)*dz)
     if(d<0)data.push(...a,...v,...c,...v,...b,...c)
     else data.push(...c,...v,...a,...c,...b,...v)
   }
 }
 return finish(data)
}
export function fitSpoolGrip(stud,knurl,tools){
 const {shape,disk,mat,ring,silver}=tools
 disk(stud,silver,0,0,5.7,9.607,5.16,9.58,102)
 shape(stud,knurl,millFinish(mat(0xcac7c1,.89,.264),'chrome'),0,0,5.71).name='Cross-knurled spool collar'
 for(const z of [3.326,8.101])ring(stud,silver,0,0,z,9.55,.25)
}
export function modeKnob(mode,tools){
 const {shape,disk,mat,ring,silver,nickel}=tools
 const data=[],nu=20
 disk(mode,nickel,0,0,1.45,4.58,.985,4.42)
 ring(mode,silver,0,0,1.911,4.474,.124)
 const profile=[[4.568,1.897,0],[4.558,2.073,.26],[4.392,2.136,.55],
   [2.65,2.515,.53],[2.524,2.614,.322],[2.45,2.6,0]]
 const lane=[0,.66,1,1,.6,0]
 for(let i=0;i<nu;i++){
   const pt=(j,k)=>{
     const [r,z,d]=profile[j]
     return polar(r,tau*(i+[0,.245,.39,.63,.784,1][k])/nu,z+d*lane[k])
   }
   for(let j=1;j<profile.length;j++)for(let k=0;k<5;k++){
     const a=pt(j-1,k),b=pt(j-1,k+1),c=pt(j,k+1),d=pt(j,k)
     data.push(...a,...b,...c,...a,...c,...d)
   }
 }
 shape(mode,finish(data),silver).name='Film mode · radial fluting'
 disk(mode,nickel,0,0,2.39,2.565,1.11,2.65)
 disk(mode,millFinish(mat(0xbfbcb5,.83,.321),'turned'),0,0,3.003,2.34,.174,2.432)
 disk(mode,nickel,-2.513,-2.513,2.57,.621,.78,.733)
 disk(mode,mat(0xb9250f,.11,.264),-2.513,-2.513,2.943,.498,.106)
}
// Oblong return on a stamped plate and a smaller guide in the floor of
// the recess, instead of intersecting rectangular and cylindrical caps.
export function safetySlider(side,tools){
 const {shape,group,disk,ring,mat,rolledPlate,silver,chrome,nickel}=tools
 const support=group(side,-1.723,44,3.04)
 const stadium=(s,r,run=3.92)=>{
   s.moveTo(run,-r);s.absarc(run,0,r,-pi/2,pi/2)
   s.lineTo(-run,r);s.absarc(-run,0,r,pi/2,pi*1.5);s.closePath()
   return s
 }
 const wall=stadium(new T.Shape(),5.45)
 wall.holes.push(stadium(new T.Path(),4.391))
 rolledPlate(support,silver,wall,.29,1.308,.318).name='Interlock · rolled recess'
 const channel=stadium(new T.Shape(),4.668)
 channel.holes.push(stadium(new T.Path(),2.369,3.57))
 rolledPlate(support,millFinish(mat(0xb6b3b0,.69,.369),'cast'),channel,.098,.783,.104)
 const track=stadium(new T.Shape(),2.53,3.613)
 track.holes.push(stadium(new T.Path(),1.158,3.445))
 rolledPlate(support,nickel,track,.057,.354,.089)
 const slider=group(side,1.65,44,0,'safety')
 slider.name='23 · Catch lock'
 disk(slider,nickel,0,0,3.83,.955,1.554)
 const section=[[0,4.162],[3.71,4.162],[3.98,4.388],[4.01,4.764],[3.82,4.95],
  [3.36,5.017],[3.12,5.45],[3.1,6.58],[2.96,6.765],[2.68,6.84],[2.54,6.88],[2.36,6.829],[2.245,6.11],[0,6.11]]
 const plunger=new T.LatheGeometry(section.map(p=>new T.Vector2(...p)),96).rotateX(pi/2)
 shape(slider,plunger,silver)
 ring(slider,chrome,0,0,6.779,2.835,.15)
 disk(slider,nickel,0,0,6.56,2.235,.69)
 disk(slider,millFinish(mat(0xc9c6bd,.88,.298),'turned'),0,0,7.015,1.785,.239,2.075)
 return slider
}

// The lugs are formed from a single pierced sheet. The part rolls over the
// upper seam of the side casting, then flattens out into the webbing slot.
export function strapLug(side,sign,{group,shape,mat}){
 const plate=new T.Shape(),slot=new T.Path()
 plate.moveTo(-8.14,-3.95)
 plate.lineTo(8.14,-3.95)
 plate.lineTo(8.14,5.99)
 plate.bezierCurveTo(8.14,8.27,7.09,9.07,5.07,9.07)
 plate.lineTo(-5.07,9.07)
 plate.bezierCurveTo(-7.09,9.07,-8.14,8.27,-8.14,5.99)
 plate.closePath()
 slot.absarc(4.92,5.92,1.677,-pi/2,pi/2)
 slot.absarc(-4.92,5.92,1.677,pi/2,pi*1.5)
 slot.closePath()
 plate.holes.push(slot)
 const ear=group(side,-sign*14.36,66.41,0)
 ear.name='29 · Strap lug'
 const g=new T.ExtrudeGeometry(plate,{depth:1.06,bevelThickness:.204,bevelSize:.186,
    bevelSegments:4,curveSegments:22})
 // Across X, out along Y and down along Z. Add the dip between the shoe
 // shoulder and the bolster, including vertices in the top and bottom
 // faces. Splitting the section first keeps the hole completely through.
 const p=g.attributes.position,n=g.attributes.normal
 const positions=[],normals=[]
 function clip(poly,line,sign){
   const out=[]
   let a=poly.at(-1)
   for(const b of poly){
     const u=sign*(a[1]-line),v=sign*(b[1]-line)
     if((u<0)!==(v<0))out.push(a.map((q,k)=>q+(b[k]-q)*u/(u-v)))
     if(v>=0)out.push(b)
     a=b
   }
   return out
 }
 const dip=y=>.54*(.5-.5*Math.cos(pi*Math.max(0,Math.min(1,(y+1.95)/4.2))))
 function triangle(poly){
   for(let j=2;j<poly.length;j++)for(const k of [0,j-1,j]){
     const [x,y,z,a,b,c]=poly[k]
     const slope=(dip(y+.002)-dip(y-.002))/.004,l=1/Math.hypot(a,b-slope*c,c)
     positions.push(x,.566-z-dip(y),y)
     normals.push(a*l,-c*l,(b-slope*c)*l)
   }
 }
 for(let j=0;j<p.count;j+=3){
   let poly=[j,j+1,j+2].map(k=>[p.getX(k),p.getY(k),p.getZ(k),n.getX(k),n.getY(k),n.getZ(k)])
   for(let y=-1.95;y<2.3;y+=.42){
     if(poly.every(v=>v[1]>=y))continue
     if(poly.every(v=>v[1]<=y))break
     triangle(clip(poly,y,-1))
     poly=clip(poly,y,1)
   }
   triangle(poly)
 }
 const solid=new T.BufferGeometry()
 solid.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 solid.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
 const lug=shape(ear,solid,millFinish(mat(0xd8d5d0,.89,.268),'cast'))
 lug.name='Strap · slotted return'
}

// IMG_4485 shows the open U section head-on. Both folded lips belong
// to one length of nickel-plated sheet. Dimensions are display estimates.
export const railFace=7.817,shoeY=38.37,shoeFront=25.17
export function coldShoe(side,{group,shape,mat,rolledPlate,chrome,nickel,screw}){
 const shoe=group(side,-shoeFront,shoeY,0,'toggleFlash')
 shoe.name='28 · Cold shoe'
 const s=new T.Shape()
 s.moveTo(-6.994,7.732)
 s.lineTo(-9.844,7.732)
 s.absarc(-9.844,6.642,1.09,pi/2,pi)
 s.lineTo(-10.934,4.285)
 s.absarc(-9.844,4.285,1.09,pi,pi*1.5)
 s.lineTo(9.844,3.195)
 s.absarc(9.844,4.285,1.09,-pi/2,0)
 s.lineTo(10.934,6.642)
 s.absarc(9.844,6.642,1.09,0,pi/2)
 s.lineTo(6.994,7.732)
 s.lineTo(6.994,7.043)
 s.absarc(9.844,6.642,.401,pi/2,0,true)
 s.lineTo(10.245,4.285)
 s.absarc(9.844,4.285,.401,0,-pi/2,true)
 s.lineTo(-9.844,3.884)
 s.absarc(-9.844,4.285,.401,pi*1.5,pi,true)
 s.lineTo(-10.245,6.642)
 s.absarc(-9.844,6.642,.401,pi,pi/2,true)
 s.lineTo(-6.994,7.043)
 s.closePath()
 const g=new T.ExtrudeGeometry(s,{depth:19.54,bevelThickness:.103,bevelSize:.085,bevelSegments:3,curveSegments:11})
 // Side-local X points to the camera back. The entry is at negative X.
 g.applyMatrix4(new T.Matrix4().set(0,0,1,0, 1,0,0,0, 0,1,0,0, 0,0,0,1))
 shape(shoe,g,millFinish(mat(0xd3d0ca,.9,.27),'grain'),-9.77,0,0).name='Shoe · formed channel'
 const bottom=new T.Shape()
 bottom.moveTo(-9.34,-9.32)
 bottom.lineTo(9.43,-9.32);bottom.lineTo(9.43,9.32);bottom.lineTo(-9.34,9.32)
 bottom.closePath()
 bottom.holes.push(new T.Path().absarc(7,0,1.715,0,tau,true))
 rolledPlate(shoe,millFinish(mat(0xbab6b0,.74,.389),'cast'),bottom,4.023,.126,.056).name='Shoe · seat'
 // The screw is just behind the end of the inserted slide. A small lip
 // around its counterbore leaves the screwdriver slot accessible.
 screw(shoe,7,0,3.983,1.48,chrome)
 return shoe
}
