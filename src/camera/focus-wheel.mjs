import * as T from 'three'
import {millFinish} from '../render/lighting.mjs'
import {socketScrew} from './socket-detail.mjs'

// IMG_4475, 4484–86, 4500–01 and the axial views in the capture.
// Mill a set of parallel, round-bottomed channels through a turned blank.
// The narrow remaining lands are cylindrical. Both pass through the end
// chamfers, so a scallop is visible even straight on. Dimensions in mm.
export const grip={count:24,radius:16.15,tool:1.569,depth:1.264,edge:.088}
function perimeter(){
  const {count,radius:R,tool:r,depth,edge:e}=grip
  const d=R-depth+r,a=R-e,b=r+e
  const phi=Math.acos((d*d+a*a-b*b)/(2*d*a))
  const cx=a*Math.cos(phi),cy=a*Math.sin(phi)
  const arc=Math.atan2(cy,d-cx)
  const half=[]
  for(let k=0;k<10;k++){
    const t=arc*k/10
    half.push([d-r*Math.cos(t),r*Math.sin(t),-t])
  }
  for(let k=0;k<4;k++){
    const t=-arc+(arc+phi)*k/4
    half.push([cx+e*Math.cos(t),cy+e*Math.sin(t),t])
  }
  for(let k=0;k<=2;k++){
    const t=phi+(Math.PI/count-phi)*k/2
    half.push([R*Math.cos(t),R*Math.sin(t),t])
  }
  const path=[]
  for(let i=0;i<count;i++)for(let k=1-half.length;k<half.length-1;k++){
    const [x,y,n]=half[Math.abs(k)]
    const s=k<0?-1:1
    const phase=(2*i+1)*Math.PI/count
    const t=phase+s*Math.atan2(y,x),u=phase+s*n
    path.push({r:Math.hypot(x,y),cx:Math.cos(t),cy:Math.sin(t),nx:Math.cos(u),ny:Math.sin(u)})
  }
  return path
}

// Sew the blank from the blind end of the shaft bore, across the rear
// shoulder, up the flutes and back to the floor of the leather recess.
// Separate normal seams at turned steps retain the same welded positions.
function shell(path,inner,outer,section){
  const count=path.length,xyz=[],normals=[],ids=[]
  let first=-1
  function put(x,y,z,nx,ny,nz){
    const w=1/Math.hypot(nx,ny,nz)
    normals.push(nx*w,ny*w,nz*w)
    xyz.push(x,y,z)
  }
  function row(sample){
    const offset=xyz.length/3
    for(const v of path)sample(v,put)
    if(first>=0)for(let i=0;i<count;i++){
      const j=(i+1)%count
      ids.push(first+i,first+j,offset+j,first+i,offset+j,offset+i)
    }
    first=offset
  }
  function ring(r,z,nr,nz){
    row(({cx,cy},put)=>put(r*cx,r*cy,z,nr*cx,nr*cy,nz))
  }
  function centre(z,sign){
    const c=xyz.length/3,k=sign<0?c+1:first
    put(0,0,z,0,0,sign)
    for(let i=0;i<count;i++)ids.push(c,k+(i+(sign<0?1:0))%count,k+(i+(sign>0?1:0))%count)
  }
  centre(inner,-1)
  section(ring,row,()=>{first=-1})
  centre(outer,1)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  g.setIndex(ids)
  return g
}

export function crown(){
  return shell(perimeter(),3.752,14.748,(ring,row,split)=>{
    ring(3.352,3.752,0,-1)
    ring(3.414,3.692,-1,-.2)
    ring(3.414,.503,-1,0)
    ring(3.55,.35,-.5,-.866)
    ring(4.882,.35,0,-1)
    ring(4.967,.283,-.7,-.7)
    ring(4.982,.207,-.6,-.8)
    ring(5.074,.174,0,-1)
    ring(8.108,.174,0,-1)
    ring(8.28,.23,.58,-.82)
    ring(8.431,.412,.958,-.28)
    ring(8.44,.51,1,0)
    ring(8.44,3.996,1,0)
    ring(8.508,4.154,.707,-.707)
    ring(8.66,4.218,.083,-.997)
    ring(13.945,4.218,.017,-1)
    ring(14.31,4.275,.3,-.954)
    ring(14.633,4.443,.58,-.816)
    function bevel(sign){
      const slope=sign<0?.481:-.638
      const rise=sign<0?4.443:15.661
      function station(progress){
        row(({r,cx,cy,nx,ny},put)=>{
          const f=progress*Math.PI*.5,c=Math.cos(f),s=Math.sin(f)
          const radius=r-.091*(1-s)
          const z=rise+(radius-14.633)*slope-sign*.069*(1-c)
          const radial=-sign*slope*c
          put(cx*radius,cy*radius,z,cx*radial+nx*s,cy*radial+ny*s,sign*c)
        })
      }
      for(let i=0;i<=3;i++)station(sign<0?i/3:1-i/3)
    }
    bevel(-1)
    bevel(1)
    ring(14.633,15.661,.535,.845)
    ring(14.536,15.70,.32,.948)
    ring(14.484,15.689,-.414,.91)
    ring(14.413,15.609,-.964,.265)
    ring(14.41,14.799,-1,0)
    ring(14.366,14.748,-.44,.89)
    split()
    ring(14.366,14.748,0,1)
  })
}

export function spindle(){
  const stations=Array.from({length:96},(_,i)=>{
    const t=2*Math.PI*i/96
    return {cx:Math.cos(t),cy:Math.sin(t)}
  })
  return shell(stations,-4.57,3.71,ring=>{
    ring(3.15,-4.57,0,-1)
    ring(3.31,-4.41,1,0)
    ring(3.31,-1.507,1,0)
    ring(3.424,-1.436,.43,-.904)
    ring(4.515,-1.436,0,-1)
    ring(4.661,-1.35,.84,-.54)
    ring(4.703,-1.261,1,0)
    ring(4.703,.171,1,0)
    ring(4.554,.292,.35,.94)
    ring(3.418,.292,0,1)
    ring(3.333,.384,1,0)
    ring(3.333,3.607,1,0)
    ring(3.225,3.71,0,1)
  })
}

export function handwheel(knob,skin,hide,shape,mat){
  const shaft=millFinish(mat(0xbab6b3,.964,.218),'turned')
  const japan=millFinish(mat(0x201c1b,.317,.17),'polishedEnamel')
  shape(knob,spindle(),shaft).name='Focus · shouldered shaft'
  shape(knob,crown(),japan).name='Fluted focus grip'
  shape(knob,hide,skin,0,0,14.97).name='Focusing wheel leather'
}

// The bracket stays put when the knob is pulled away for inspection.
export function bearing(side){
  const sign=-1
  const plate=new T.Shape()
  plate.moveTo(-sign*20.52,8.63)
  for(const [x,y] of [[5.9,8.63],[7.869,6.5],[7.871,-7.76],[6.74,-7.76],[6.15,-8.64]])
    plate.lineTo(sign*x,y)
  for(let i=1;i<=28;i++){
    const t=i*Math.PI/28
    plate.lineTo(sign*6.15*Math.cos(t),-8.64-4.65*Math.sin(t))
  }
  plate.lineTo(-sign*6.74,-7.76)
  plate.lineTo(-sign*16.28,-7.76)
  plate.lineTo(-sign*20.52,-1.48)
  plate.closePath()
  const hole=new T.Path()
  // Keep the ring's seam away from a cut through the shoulder vertices.
  const start=Math.PI/80
  hole.absarc(0,-6.96,3.758,start,start+2*Math.PI,true)
  plate.holes.push(hole)
  const bore=new T.Path()
  bore.absarc(-sign*14.85,5.54,1.418,start,start+2*Math.PI,true)
  plate.holes.push(bore)
  const g=new T.ExtrudeGeometry(plate,{depth:1.585,bevelThickness:.2,
    bevelSize:.2,bevelSegments:3,curveSegments:20,steps:1})
  // Use the same triangulated blank for both hands. Flip winding together
  // with the die so the fillet triangles stay outside on both sides.
  const indices=[]
  for(let i=0;i<g.attributes.position.count;i+=3)indices.push(i,i+(side===sign?1:2),i+(side===sign?2:1))
  if(side!==sign)g.scale(-1,1,1)
  g.setIndex(indices)
  return g
}

// Rolled strip over the bearing flange, with the fixing seen in 4500/01.
// The conical seat sits in the drilled strip and the shank continues into
// the smaller hole in the flange. Internal dimensions are fit estimates.
export function clampBar(foot,s,stock,{shape,mat,group}){
  const axis=group(foot,-s*14.85,5.54,4.835)
  const bar=new T.Shape(),r=.305,w=11.037,h=2.067
  const x=14.85-6.04
  bar.moveTo(x-w+r,-h)
  bar.lineTo(x+w-r,-h);bar.quadraticCurveTo(x+w,-h,x+w,-h+r)
  bar.lineTo(x+w,h-r);bar.quadraticCurveTo(x+w,h,x+w-r,h)
  bar.lineTo(x-w+r,h);bar.quadraticCurveTo(x-w,h,x-w,h-r)
  bar.lineTo(x-w,-h+r);bar.quadraticCurveTo(x-w,-h,x-w+r,-h)
  bar.closePath()
  const hole=new T.Path(),a=.026
  hole.absarc(0,0,1.982,a,a+2*Math.PI,true)
  bar.holes.push(hole)
  const strap=new T.ExtrudeGeometry(bar,{depth:1.826,bevelSize:.102,bevelThickness:.102,
    curveSegments:16,bevelSegments:3,steps:1})
  const bracket=shape(axis,strap,stock,0,0,-1.928)
  bracket.rotation.z=s<0?Math.PI:0
  bracket.name='Focus · clamping bar'
  const steel=millFinish(mat(0xcdc9bf,.91,.25),'turned')
  const seat=millFinish(mat(0x5f5f5a,.741,.319),'turned')
  const blank=socketScrew(3.216).clone().scale(1.198,1.198,1.198)
  const screw=shape(axis,blank,steel,0,0,.362)
  screw.rotation.z=s*1.05
  screw.name='Focus · milled fastening'
  const section=[[1.825,-.054],[1.808,-.196],[1.105,-.91],[1.105,-2.011],
    [1.845,-2.011],[1.845,-.054],[1.825,-.054]]
  const sleeve=new T.LatheGeometry(section.map(([r,z])=>new T.Vector2(r,z)),96)
  shape(axis,sleeve.rotateX(Math.PI/2),seat).name='Focus · screw seat'
}
