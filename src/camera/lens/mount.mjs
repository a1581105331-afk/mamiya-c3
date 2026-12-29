import {castFace} from '../../materials/cast-surface.mjs'
import {socketDetails} from '../socket-detail.mjs'
import {castellated} from './turning.mjs'
// Front standard, removable lens panel and spring retaining catch.
// The numbers below describe this fitted model in millimetres, not factory
// tolerances. Positive Z runs from the casting towards the subject.
import * as T from 'three'
import {opticalPitch,railX} from '../dimensions.mjs'
import {seatY,seatZ,hingeX,hingeZ} from './catch.mjs'
import {millFinish} from '../../render/lighting.mjs'
import {slottedHead} from '../scale.mjs'
const pi=Math.PI,tau=2*pi,half=pi/2
// A continuous round spring. Integrate rotations of the neutral line,
// segment by segment, conserving its length. When pressing the button
// down the central bearing still rests on the lens tongue. Only the
// short limb beyond it deflects. Out of the slot the elbow can rise.
function springWire(parent,points,metal,arm){
  const wireRadius=.79, sides=18
  const path=new T.CatmullRomCurve3(points.map(x=>new T.Vector3(...x)))
  const rest=path.getPoints((points.length-1)*7)
  const line=rest.map(p=>p.clone())
  const g=new T.BufferGeometry(),n=line.length
  const round=4,edge=.132,stride=sides+1
  const hub=(n+round*2)*stride
  const pos=new T.BufferAttribute(new Float32Array((hub+2)*3),3).setUsage(T.DynamicDrawUsage)
  const norm=new T.BufferAttribute(new Float32Array(pos.array.length),3).setUsage(T.DynamicDrawUsage)
  const uv=new T.BufferAttribute(new Float32Array((hub+2)*2),2)
  const edges=[],sine=[],cosine=[]
  let length=0
  for(let j=0;j<=sides;j++){
    sine.push(Math.sin(j*tau/sides));cosine.push(Math.cos(j*tau/sides))
  }
  for(let i=0;i<n;i++){
    if(i)length+=rest[i].distanceTo(rest[i-1])
    for(let j=0;j<=sides;j++){
      const k=i*(sides+1)+j
      uv.setXY(k,length*.05,j/sides)
      if(i&&j)edges.push(k-sides-2,k-sides-1,k,k-sides-2,k,k-1)
    }
  }
  // Deburr the two cut ends. With the unit off, the flat face at the
  // bottom is visible from behind. Share the seam with the wire surface.
  for(let end=0;end<2;end++){
    let prev=end?(n-1)*stride:0
    const head=hub+end
    for(let i=0;i<round;i++){
      const off=(n+end*round+i)*stride
      for(let j=0;j<=sides;j++){
        uv.setXY(off+j,end?1:0,j/sides)
        if(!j)continue
        const a=prev+j,b=off+j
        if(end)edges.push(a-1,a,b,a-1,b,b-1)
        else edges.push(b-1,b,a,b-1,a,a-1)
      }
      prev=off
    }
    uv.setXY(head,end?1:0,.5)
    for(let j=0;j<sides;j++)edges.push(head,prev+j+1-end,prev+j+end)
  }
  g.setAttribute('position',pos);g.setAttribute('normal',norm)
  g.setAttribute('uv',uv);g.setIndex(edges)
  g.userData.flex=true
  const mesh=new T.Mesh(g,metal)
  mesh.name='Continuous lens retaining spring'
  mesh.userData.neutralLength=length+2*edge
  mesh.userData.wire={rings:n,stride,edge,hub}
  parent.add(mesh)
  const delta=new T.Vector3(),normal=new T.Vector3(),across=new T.Vector3(),axis=new T.Vector3()
  const smooth=t=>{const u=Math.max(0,Math.min(1,t));return u*u*(3-2*u)}
  let last,previous
  function bend(a,twist=0){
    if(a===last&&twist===previous)return
    last=a;previous=twist
    const span=railX-hingeX,pivot=a<0?38.5:1.85
    const slope=Math.asin(Math.sin(a)*span/(span-pivot))
    for(let i=1;i<n;i++){
      const p=rest[i-1],q=rest[i]
      if(p.y<54){line[i].copy(q);continue}
      const x=.5*(p.x+q.x)
      const angle=slope*(a<0?smooth((x-pivot)/16+.5):smooth(x/(pivot*2)))
      const f=Math.cos(angle),t=Math.sin(angle)
      delta.subVectors(q,p)
      delta.set(delta.x*f-delta.y*t,delta.x*t+delta.y*f,delta.z)
      line[i].copy(line[i-1]).add(delta)
    }
    // The neutral line of the straight shaft remains on the bearing
    // axis throughout the twist. Both curved elbows turn with it.
    const c=Math.cos(twist),s=Math.sin(twist)
    for(const p of line)if(p.y>20)p.set(p.x*c+p.z*s,p.y,p.z*c-p.x*s)
    arm.position.copy(line[n-1])
    arm.rotation.y=twist
    arm.rotation.z=slope
    normal.set(1,0,0)
    for(let i=0,k=0;i<n;i++){
      const p=line[i]
      axis.subVectors(line[Math.min(i+1,n-1)],line[Math.max(0,i-1)]).normalize()
      across.crossVectors(axis,normal).normalize()
      normal.crossVectors(across,axis).normalize()
      for(let j=0;j<=sides;j++,k++){
        delta.copy(normal).multiplyScalar(cosine[j]).addScaledVector(across,sine[j])
        norm.setXYZ(k,delta.x,delta.y,delta.z)
        pos.setXYZ(k,p.x+delta.x*wireRadius,p.y+delta.y*wireRadius,p.z+delta.z*wireRadius)
      }
    }
    for(let end=0;end<2;end++){
      const k=end?n-1:0,p=line[k]
      axis.subVectors(p,line[end?k-1:1]).normalize()
      pos.setXYZ(hub+end,p.x+axis.x*edge,p.y+axis.y*edge,p.z+axis.z*edge)
      norm.setXYZ(hub+end,axis.x,axis.y,axis.z)
      for(let i=0;i<round;i++){
        const off=(n+end*round+i)*stride
        const angle=half*(i+1)/round,c=Math.cos(angle),s=Math.sin(angle)
        const r=wireRadius+edge*(c-1),d=edge*s
        for(let j=0;j<=sides;j++){
          delta.fromBufferAttribute(norm,k*stride+j)
          pos.setXYZ(off+j,p.x+delta.x*r+axis.x*d,p.y+delta.y*r+axis.y*d,p.z+delta.z*r+axis.z*d)
          norm.setXYZ(off+j,delta.x*c+axis.x*s,delta.y*c+axis.y*s,delta.z*c+axis.z*s)
        }
      }
    }
    pos.needsUpdate=norm.needsUpdate=true
    g.computeBoundingSphere();g.computeBoundingBox()
  }
  bend(0)
  return bend
}

export function lensMount({group,shape,box,disk,ring,screw,turned,rolledPlate,ridge,mat,black,nickel,silver,satin,chrome,enamel,red,dark}){

// One removable casting. Both optical axes, the shutter, trip, contacts
// and rear cells belong to this part. The rectangular socket stays on the C3.
function unitCasting(set,mm){
  const paint=millFinish(mat(0x2b2929,.18,.386),'wrinkle')
  const raised=millFinish(mat(0x292827,.206,.379),'wrinkle')
  function contour(lip){
    const s=new T.Shape()
    const hi=lip?54.873:59.76,lo=lip?-41.86:-50.73
    const rad=lip?.245:1
    s.moveTo(-9.51+rad,hi)
    s.lineTo(9.51-rad,hi)
    s.quadraticCurveTo(9.51,hi,9.51,hi-rad)
    s.lineTo(9.51,54.4)
    s.lineTo(19.4,54.4)
    s.quadraticCurveTo(22.5,54.4,22.5,51.1)
    s.lineTo(22.5,20.1)
    s.bezierCurveTo(22.5,18.7,18.55,18.2,18.55,13.1)
    s.bezierCurveTo(18.55,9.1,22.4,8.5,22.4,5.65)
    s.lineTo(22.4,1.3)
    s.bezierCurveTo(23.6,-2.4,26.7,-6.3,26.7,-16)
    s.bezierCurveTo(26.7,-29.3,19.65,-35.17,16.68,-37.39)
    s.quadraticCurveTo(14.49,-38.86,14.49,-39.48)
    s.lineTo(14.49,lo+rad);s.quadraticCurveTo(14.49,lo,14.49-rad,lo)
    s.lineTo(-14.49+rad,lo);s.quadraticCurveTo(-14.49,lo,-14.49,lo+rad)
    s.lineTo(-14.49,-39.48);s.quadraticCurveTo(-14.49,-38.86,-16.68,-37.39)
    s.bezierCurveTo(-19.65,-35.17,-26.7,-29.3,-26.7,-16)
    s.bezierCurveTo(-26.7,-6.3,-23.6,-2.4,-22.4,1.3)
    s.lineTo(-22.4,5.65)
    s.bezierCurveTo(-22.4,6.3,-18.26,6.67,-18.26,11.55)
    s.bezierCurveTo(-18.26,18.2,-22.5,18.7,-22.5,20.1)
    s.lineTo(-22.5,51.1)
    s.quadraticCurveTo(-22.5,54.4,-19.4,54.4)
    s.lineTo(-9.51,54.4);s.lineTo(-9.51,hi-rad)
    s.quadraticCurveTo(-9.51,hi,-9.51+rad,hi)
    s.closePath()
    if(!lip)for(const i of [-1,1])s.holes.push(new T.Path().absarc(i*11.53,9,1.638,0,tau,false))
    for(const y of [opticalPitch-16,-16]){
      const bore=new T.Path()
      // Counterbore the raised layer for the shutter cage. Its footprint
      // is scaled in X/Y below, so offset and pre-compensate these holes.
      if(lip){
        const radius=y<0?24.517:13.99
        bore.absellipse(0,(y-.16)/.978,radius/.966,radius/.978,0,tau,false)
      }else bore.absarc(0,y,13.96,0,tau,false)
      s.holes.push(bore)
    }
    // The shoulder fits between the common plate and the first shutter
    // bezel. Leave room for the rolled bore and both guide bosses.
    const mesh=rolledPlate(set,lip?raised:paint,s,lip?1.071:-1.39,lip?.306:2.05,lip?.115:.29)
    const clear=(x,y)=>{
      if(!lip&&(y>54||y< -41.1))return 0
      return 2.18*(Math.hypot(x,y-(y>9?34:-16))-(y>9?18.51:22.17))
    }
    return castFace(mesh,lip?1.492:.95,lip?.166:.231,lip?'board-raised':'board',clear,lip?77:42)
  }
  contour(false).name='Common lens and shutter board'
  const relief=contour(true)
  relief.scale.set(.966,.978,1)
  relief.position.y=.16
  const recess=group(set,0,-16,0)
  turned(recess,raised,[[24.284,.952],[24.284,1.477],[24.142,1.477],[24.086,1.381],
    [24.086,1.033],[24.167,.952],[24.284,.952]]).name='Shutter cage · recessed seat'
  relief.name='Lens board · raised casting'
  // Turned-up edges on the two recessed spring seats. The lower one
  // carries two low swages that guide the bent tip, not bright rivets.
  const lipPaint=millFinish(mat(0x343333,.48,.441),'enamel')
  for(const [dir,w,y,h] of [[1,9.39,59.712,5.24],[-1,14.37,50.682,9.638]]){
    const tab=new T.Shape(),a=y*dir,r=.962,d=.284
    tab.moveTo(-w,a-dir*h)
    tab.lineTo(-w,a-dir*r);tab.quadraticCurveTo(-w,a,-w+r,a)
    tab.lineTo(w-r,a);tab.quadraticCurveTo(w,a,w,a-dir*r)
    tab.lineTo(w,a-dir*h);tab.lineTo(w-d,a-dir*h);tab.lineTo(w-d,a-dir*r)
    tab.quadraticCurveTo(w-d,a-dir*d,w-r,a-dir*d)
    tab.lineTo(-w+r,a-dir*d);tab.quadraticCurveTo(-w+d,a-dir*d,-w+d,a-dir*r)
    tab.lineTo(-w+d,a-dir*h);tab.closePath()
    rolledPlate(set,lipPaint,tab,1.053,.545,.096).name=dir>0?'Viewing · folded seat':'Taking · folded seat'
  }
  for(const i of [-1,1]){
    const boss=group(set,i*1.964,-48.178,.954)
    const rib=turned(boss,paint,[[0,0],[1.104,0],[1.014,.049],[.927,.24],
      [.79,.563],[.67,.713],[.455,.781],[.276,.802],[0,.802]])
    rib.scale.y=1.37
    rib.name='Lower slot · guide rib'
    const recess=group(set,i*11.53,9,0)
    recess.rotation.y=pi
    disk(recess,dark,0,0,.308,1.325,2.028)
    slottedHead(recess,0,0,1.333,1.183,i<0?.822:-.495,{T,group,shape,disk,dark,mat:()=>satin,pi})
    recess.name='Lens board · recessed rear screw'
  }
  for(const y of [opticalPitch-16,-16]){
      const rear=group(set,0,y,0)
      rear.name=y===34?'Rear viewing cell':'Rear taking cell'
      rear.rotation.y=pi
      // LE22 puts two circular spanners behind the board. Each has to
      // pass the fixed bore, including while the camera is on its back.
      const taking=y<0,metal=millFinish(mat(taking?0x8b8984:0x3a3939,.82,taking?.29:.35),'turned')
      const paint=millFinish(mat(0x242424,.38,.361),'enamel')
      turned(rear,paint,[[13.57,.93],[13.57,1.692],[18.68,1.692],[18.92,1.78],
        [19.02,1.966],[19.02,2.54],[18.98,2.603],[18.84,2.67],[16.59,2.67],
        [16.59,2.62],[14.09,2.62],[13.38,2.44],[13.38,.93],[13.57,.93]]).name='Rear cell mounting ring'
      // The spanner engages two real gaps in a raised castellated rim.
      turned(rear,paint,[[18.63,2.69],[18.85,2.69],[18.85,3.111],[15.976,3.111],[15.976,2.68],[18.63,2.69]])
      const dark80=mm===80&&taking
      const outer=[[18.73,3.12],[18.84,3.12],[18.84,4.01],[18.79,4.107],
        [18.708,4.171],[16.62,4.171],[16.56,4.075],[16.56,3.12]]
      if(dark80)turned(rear,paint,[...outer,outer[0]]).name='Rear · outer collar'
      else castellated(rear,outer,taking?-.55:.384,.075,paint,'Rear · slotted collar')
      if(taking){
        // IMG_4502 and 4503 show the inner locking ring of the black
        // Sekor. The chrome 105 retains its wider slotted shoulder.
        const land=millFinish(mat(0x494442,.842,.285),'turned')
        const body=[[13.28,2.68],[15.95,2.68],[15.95,4.15],[16.33,4.24],
          [16.49,4.43],[16.49,5.12],[16.23,5.44],[15.76,5.58],[15.72,5.88]]
        if(dark80){
          body.push([15.72,8.616],[15.671,8.704],[14.612,8.704],[14.612,9.244],
           [14.573,9.31],[14.481,9.42],[14.468,9.535],[14.371,9.639],
           [14.252,9.678],[14.201,9.666],[14.174,9.588],[14.094,9.588],
           [14.061,9.683],[13.998,9.731],[13.946,9.75],[13.694,9.76],
           [13.536,9.707],[13.489,9.598],[13.403,9.61],[13.342,9.72],[13.29,9.76])
          castellated(rear,[[14.647,8.715],[15.681,8.715],[15.704,8.76],
            [15.681,9.027],[15.608,9.176],[15.477,9.263],[15.416,9.277],
            [15.253,9.279],[14.906,9.279],[14.791,9.264],[14.699,9.182],
            [14.647,9.09]],.397,.081,land,'Rear · black retaining ring')
        }else body.push([15.72,8.6],[15.64,8.96],[15.43,9.23],[14.91,9.34],[14.82,8.95],
          [14.74,9.38],[14.43,9.76])
        body.push([dark80?12.918:12.87,9.76],[dark80?12.934:12.849,dark80?9.641:9.585],
          [dark80?12.946:12.849,dark80?9.607:7.18],[13.056,dark80?9.559:7.152],
          [13.28,dark80?9.559:7.152],[13.28,2.68])
        turned(rear,dark80?millFinish(mat(0x3a3736,.731,.317),'turned'):metal,body).name='Taking · rear barrel'
        if(!dark80){
          ring(rear,enamel,0,0,9.02,14.87,.111)
          ring(rear,nickel,0,0,9.74,13.34,.125)
        }
        continue
      }
      turned(rear,paint,[[13.24,2.68],[15.95,2.68],[15.95,4.13],[16.36,4.22],[16.4,4.38],
        [16.4,9.9],[16.14,10.14],[15.55,10.14],[15.55,10.25],[12.38,10.25],
        [12.38,10.23],[13.24,10.178],[13.24,2.68]]).name='Viewing · rear barrel'
      ring(rear,black,0,0,10.123,15.98,.167)
      ring(rear,nickel,0,0,10.21,12.73,.128)
    }
}
// The fixed camera face is recessed around both rear cells.
function lensSocket(upper){
  const japanned=millFinish(mat(0x2b2826,.156,.401),'wrinkle')
  const s=new T.Shape()
  s.moveTo(-33.93,-44.28);s.lineTo(-33.93,58.2)
  s.quadraticCurveTo(-33.93,60.1,-29.5,60.1);s.lineTo(29.5,60.1)
  s.quadraticCurveTo(32,60.1,32,58.2)
  s.lineTo(26.85,58.2);s.lineTo(26.85,48.4);s.lineTo(31.52,48.4)
  s.lineTo(31.52,29.4);s.lineTo(33.93,29.4);s.lineTo(33.93,-44.28)
  s.closePath()
  const faceMetal=millFinish(mat(0x353537,.53,.34),'turned')
  for(const y of [opticalPitch-16,-16]){
    const hole=new T.Path()
    hole.absarc(0,y,20.08,0,tau,false);s.holes.push(hole)
    const collar=group(upper,0,y,0)
    collar.name=y>0?'Viewing aperture and locating seats':'Taking aperture and locating seats'
    const land=new T.Shape()
    land.absarc(0,0,24.87,0,tau,false)
    land.holes.push(new T.Path().absarc(0,0,19.335,0,tau,false))
    // Three pads register each aperture. Two shallow pin holes in each
    // head, as on the bare C3. Front contact plane is at Z = -1.24.
    for(const a of (y>0?[-1.08,1.08,0]:[-1.09,1.09,pi])){
      const x=Math.sin(a)*22.1,v=Math.cos(a)*22.1
      const pad=group(collar,x,v,0)
      const tone=y<0||a===0?satin:faceMetal
      const recess=new T.Path().absarc(x,v,2.625,0,tau,false)
      land.holes.push(recess)
      disk(pad,black,0,0,-1.779,2.44,.448,2.49)
      const seat=new T.Shape().absarc(0,0,2.317,0,tau,false)
      for(const side of [-1,1])seat.holes.push(new T.Path().absarc(1.53*side,0,.354,0,tau,false))
      rolledPlate(pad,tone,seat,-1.486,.181,.065).name='Lens register · two-pin pad'
      pad.rotation.z=a*.429+.21
      if(y<0&&Math.abs(a)<2){
        // The two bright fasteners above the taking cell in 4502 / 4503
        // stay with the socket. Their axes follow the front registers.
        s.holes.push(new T.Path().absarc(x,y+v,1.396,0,tau,false))
        const seatBack=group(collar,x,v,-8.16)
        seatBack.rotation.y=pi
        seatBack.name='Taking register · rear fastener'
        turned(seatBack,faceMetal,[[0,-6.122],[1.017,-6.122],[1.041,-5.995],
          [1.042,-.156],[1.116,-.075],[1.244,-.016],[1.309,.066],
          [1.318,.137],[1.275,.198],[1.212,.242],[.88,.271],[0,.271]])
        slottedHead(seatBack,0,0,.279,.929,a*.77-.74,{T,group,shape,disk,dark,mat:()=>satin,pi})
      }
    }
    // Let the outer contour go round the interrupted holes. All three
    // pads seat in a common shoulder independent of the removable plate.
    rolledPlate(collar,faceMetal,land,-1.952,.381,.047).name='Lens register · annular seat'
    const turns=[[19.253,-1.596],[19.182,-1.642],[19.165,-1.754]]
    for(let j=0;j<5;j++)turns.push([19.165,-1.83-1.24*j],[19.55,-2.25-1.24*j],[19.165,-2.98-1.24*j])
    turns.push([19.165,-8.05],[19.67,-8.05],[19.75,-7.84],[19.75,-2.052],[19.253,-2.037],[19.253,-1.596])
    turned(collar,black,turns).name='Socket · turned light labyrinth'
  }
  socketDetails(upper,s,japanned,{group,box,rolledPlate,turned,shape,mat,enamel})
  // The pivot turns inside two split bearings. The cap and the foot
  // are both relieved, leaving a real channel down the entire axis.
  for(const [y,h] of [[-39.08,8.43],[51.24,8.67]]){
    const axis=hingeX,mid=hingeZ,r=.978,left=-35.42,right=-27.142
    for(const cap of [false,true]){
      const side=cap?1:-1
      const s=new T.Shape()
      const z=mid+side*.157,t=Math.asin(.157/r),x=r*Math.cos(t)
      s.moveTo(left,z);s.lineTo(axis-x,z)
      s.absarc(axis,mid,r,pi-side*t,cap?t:tau-t,cap)
      s.lineTo(right,z)
      const edge=cap?5.671:y>0?-1.89:.513
      s.lineTo(right,edge-side*.312)
      s.quadraticCurveTo(right,edge,right-.248,edge)
      s.lineTo(left+.274,edge);s.quadraticCurveTo(left,edge,left,edge-side*.382)
      s.closePath()
      const bearing=rolledPlate(upper,cap?satin:black,s,0,h-.20,.10)
      bearing.rotation.x=half;bearing.position.y=y+(h-.20)/2
      bearing.name=cap?'Catch saddle · bearing cap':'Catch saddle · foot'
    }
    for(let j of [-1,1])screw(upper,-29.92,y+j*(h/2-1.88),5.866,1.337)
  }
  const pivot=group(upper,hingeX,0,hingeZ,'catch')
  pivot.name='24 · Lens-shutter assembly catch'
  const arm=group(pivot)
  const exitY=seatY-9
  // The short limb folds back onto the lower tongue at the centreline.
  // The longer retaining arm has two shoulders and the jog into the slot.
  // X/Z below are absolute in the panel. The free end of the lower
  // limb folds back, normal to the plate, as visible in C3-9-MN.
  const path=[
    [0,-48.46,1.554],[0,-48.46,4.24],[-.12,-48.467,5.73],
    [-.62,-48.472,6.64],[-1.62,-48.48,6.89],[-3,-48.48,6.89],
    [-17,-48.51,6.91],[-25.91,-48.52,6.91],[-27.22,-48.1,6.73],
    [-28.17,-46.67,6.42],[-29.31,-46.29,5.55],[-31.84,-46.26,3.47],
    [-32.82,-45.81,3.15],[hingeX,-44.45,hingeZ],[hingeX,-42,hingeZ],
    [hingeX,-38,hingeZ],[hingeX,-12,hingeZ],[hingeX,27,hingeZ],[hingeX,51.4,hingeZ],
    [hingeX,56.35,hingeZ],[-32.84,57.84,hingeZ],[-31.45,58.51,hingeZ],
    [-28.91,58.63,hingeZ],[-17.36,58.77,3.04],[-12.71,58.68,3.01],
    [-6.83,57.17,2.951],[-3.61,57.59,2.819],[0,57.82,2.201],
    [3.44,57.58,2.819],[6.83,57.12,2.991],[12.77,58.61,3.07],
    [18.52,58.76,2.93],[23.57,58.72,2.57],[25.65,58.15,1.86],
    [28.78,56.44,-1.72],[30.31,exitY,seatZ],[33.01,exitY,seatZ],
    [railX+.61,exitY,seatZ]
  ]
  const bend=springWire(pivot,path.map(([x,y,z])=>[x-hingeX,y,z-hingeZ]),chrome,arm)
  const end=group(arm,1.66,0,0)
  end.name='Knurled catch head'
  end.rotation.y=half
  disk(end,chrome,0,0,1.038,.905,5.634).name='Catch · shoulder shank'
  const cap=group(end)
  cap.name='24 · Knurled head shell'
  disk(cap,nickel,0,0,3.55,2.39,.71,1.79)
  ridge(cap,silver,0,0,5.99,3.31,4.48,30,.25)
  disk(cap,silver,0,0,8.38,2.39,.46,3.13)
  ring(cap,chrome,0,0,8.57,1.91,.22)
  disk(cap,nickel,0,0,8.63,1.52,.17)
  disk(cap,silver,0,0,8.75,1.31,.18,1.5)
  return {pivot,bend}
}
return {unitCasting,lensSocket}
}
