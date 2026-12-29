import {bearing,handwheel,clampBar} from './focus-wheel.mjs'
import {swingAxis,crankSeat,crankHinge,crankHousing,crankRoller,drillStrap,continuousFork,gripSocket,lowerBoss} from './crank-hub.mjs'
import {spoolKnurl,fitSpoolGrip,modeKnob,safetySlider,strapLug,coldShoe} from './hardware.mjs'
import {screwThread,tripodThread,filterThread,cableThread,threadRadius} from './threads.mjs'
import {cutRegisterSeat,frameRegister,modeScale,filmRegister,lockKnob,turnRegister,asaAngle} from './register.mjs'
import {rearHem,bellowsMesh} from './bellows.mjs'
import {sideX,cheekZ,halfCheekDepth,railX,parkedStandard,bedOverhang,wheelZ,wheelY,wheelOuter,focusRadiansPerMM,axleZ,crankZ,drawMM,opticalPitch} from './dimensions.mjs'
import {buildScales,slottedHead} from './scale.mjs'
import {barrelShadows} from '../render/barrel-shadows.mjs'
import {buildBed} from './bed.mjs'
import {lensTrip,shutterSkirt,tripAngle,releaseStroke} from './trip.mjs'
import {bezel,castellated,filterLip,filterReed} from './lens/turning.mjs'
import {lensMount} from './lens/mount.mjs'
import {turnRetainer} from './lens/retainer.mjs'
import {blackCells,blackCellDepth} from '../optics/optical-stops.mjs'
import {buildCatchStop,catchSlot,interlockPose,catchTiming} from './lens/catch.mjs'
import {buildNameplate} from './nameplate.mjs'
import {buildLensCap} from './lens/lenscap.mjs'
import {buildHood} from './finder/hood.mjs'
import {gateForFrame,travelForFrame,gateBetween,full,aligned} from './transport/stock.mjs'
import {supply,takeup,alignTurns,driveFraction,filmTimes} from './transport/film.mjs'
import {buildRear} from './back/rear.mjs'
import {paintLeatherGrain,pressFinish} from '../materials/hide-surface.mjs'
import {embossHide,wheelHide} from '../materials/hide-relief.mjs'
import {silverSekor} from './lens/silver-sekor.mjs'
import {silverDial,irisPosition,indexAngle,speedPitch,irisPitch,speedBand,irisBand,syncAngle,syncPaddle,cockingRing,irisHandle} from './lens/barrel-controls.mjs'
import {blackNameRing,barrelOrigin,filterSize,exposureBands} from './lens/lens-engraving.mjs'
import {printRelief} from '../materials/engraving.mjs'
import {buildOptics} from '../optics/optics.mjs'
import {millFinish} from '../render/lighting.mjs'
import {socketZ} from './back/back-mount.mjs'
export {studio} from '../render/lighting.mjs'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {stops,speeds} from './mechanics.mjs'

const pi=Math.PI, tau=2*pi, half=pi/2
const mat=(color,metalness=0,roughness=.4,props={})=>new T.MeshStandardMaterial({color,metalness,roughness,...props})
function put(parent,obj,x=0,y=0,z=0,action){
  parent.add(obj); obj.position.set(x,y,z)
  if(action) obj.userData.action=action
  return obj
}
function group(parent,...args){ return put(parent,new T.Group,...args) }
function shape(parent,g,m,x,y,z,a){ return put(parent,new T.Mesh(g,m),x,y,z,a) }
function box(p,m,x,y,z,w,h,d,r=.3,a){
  return shape(p,r?new RoundedBoxGeometry(w,h,d,r>=3?4:r>=1?2:1,r):new T.BoxGeometry(w,h,d),m,x,y,z,a)
}
function disk(p,m,x,y,z,r,h,r2=r,n=(r>=12?160:64)){
  let g=new T.CylinderGeometry(r,r2,h,n)
  return shape(p,g.rotateX(half),m,x,y,z)
}
function ring(p,m,x,y,z,r,t){return shape(p,new T.TorusGeometry(r,t,12,r>11?160:84),m,x,y,z)}
function ridge(p,m,x,y,z,r,h,num,depth=.24){
  // Each cut ends in a short bevel before the flat face. Rounding the
  // crests retains a travelling glint without enlarging the control.
  const steps=4*num,positions=[],indices=[]
  const edge=Math.min(h*.18,depth*.68,.21),end=h/2
  const profile=[[-end,edge,0],[-end+edge*.26,edge*.4,.33],[-end+edge,0,1],
    [end-edge,0,1],[end-edge*.26,edge*.4,.33],[end,edge,0]]
  for(const [height,margin,tooth] of profile){
    const row=positions.length/3
    for(let i=0;i<steps;i++){
      const angle=tau*(i+[0,-.23,-.13,.13][i%4])/steps
      const cut=[1,.78,0,0][i%4]
      const rad=r-margin-depth*(1-(1-cut)*tooth)
      positions.push(rad*Math.cos(angle),rad*Math.sin(angle),height)
      if(!row)continue
      const a=row+i,b=row+(i+1)%steps
      indices.push(a-steps,b-steps,b,b,a,a-steps)
    }
  }
  const bottom=positions.length/3,top=bottom+1
  positions.push(0,0,-end,0,0,end)
  for(let i=0;i<steps;i++){
    const j=(i+1)%steps,last=bottom-steps
    indices.push(bottom,j,i,top,last+i,last+j)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return shape(p,g,m,x,y,z)
}
function ink(w,h,paint,bump=false){
  let c=document.createElement('canvas');c.width=w;c.height=h
  const ctx=c.getContext('2d');paint(ctx,w,h)
  let t=new T.CanvasTexture(c)
  if(!bump) t.colorSpace=T.SRGBColorSpace
  t.anisotropy=8
  return t
}
const black=mat(0x111217,.47,.235), rubber=mat(0x0f1013,.1,.54), enamel=mat(0x18191c,.48,.255),
chrome=mat(0xe7e7e4,.98,.165), silver=mat(0xc7c8c8,.92,.315), satin=mat(0xb8b7b4,.87,.375),
nickel=mat(0x888685,.91,.25),red=mat(0xae2e1e,.21,.4),dark=mat(0x060708,.18,.58),brass=mat(0x7f623c,.8,.32)
for(const metal of [silver,nickel,satin])millFinish(metal,'grain')
millFinish(chrome,'chrome')
for(const japan of [black,enamel])millFinish(japan,'enamel')
let pores
function leather(w,h){
  if(!pores){
    pores=ink(512,512,paintLeatherGrain,true)
    pores.wrapS=pores.wrapT=T.RepeatWrapping
  }
  const t=pores.clone()
  t.repeat.set(w/14.43,h/14.03)
  return pressFinish(mat(0xffffff,.016,.666,{vertexColors:true,bumpMap:t,bumpScale:.066,roughnessMap:t}),w,h)
}
function coveredStrip(p,x,y,z,w,h,d,r){
  const skin=new RoundedBoxGeometry(w,h,d,3,r)
  const relief=embossHide(skin,null,d/2,w,h,true)
  return shape(p,relief,leather(w,h),x,y,z)
}
function screw(p,x,y,z,r=1.5,metal=chrome){
  disk(p,metal===black?dark:nickel,x,y,z,r*1.11,.17,r*1.11,40)
  slottedHead(p,x,y,z+.066,r,x+y,{T,group,shape,disk,dark,mat:()=>metal,pi})
}
function post(p,m,from,to,r){
  const dir=new T.Vector3(...to).sub(new T.Vector3(...from))
  const center=new T.Vector3(...from).addScaledVector(dir,.5)
  const ob=shape(p,new T.CylinderGeometry(r,r,dir.length(),12),m,...center.toArray())
  ob.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize())
}
function plate(p,m,x,y,z,points,depth,bevel=.3){
  let s=new T.Shape(points.map(([a,b])=>new T.Vector2(a,b)))
  s.closePath()
  return shape(p,new T.ExtrudeGeometry(s,{depth,bevelSegments:2,bevelThickness:bevel,bevelSize:bevel,steps:1,curveSegments:40}),m,x,y,z)
}
const {unitCasting,lensSocket}=lensMount({group,shape,box,disk,ring,screw,turned,rolledPlate,ridge,mat,black,nickel,silver,satin,chrome,enamel,red,dark})

// Open-ended cut teeth, including partial grip sectors between painted scales.
function flutes(p,material,r,z,depth,count,cut,start=0,sweep=tau){
  const n=Math.max(1,Math.round(count*sweep/tau))
  const geo=new T.CylinderGeometry(r,r,depth,n*4,1,true,start,sweep).rotateX(-half)
  const pos=geo.attributes.position
  for(let i=0;i<pos.count;i++){
    const k=(i%(n*4+1))%4
    const f=k===1||k===2?1:1-cut/r
    pos.setXY(i,pos.getX(i)*f,pos.getY(i)*f)
  }
  geo.computeVertexNormals()
  return shape(p,geo,material,0,0,z)
}
// Radius/depth sections of the flared filter rim and recessed name rings.
// A continuous hollow re-entrant profile leaves a real well for each optic.
function turned(p,m,profile){
  return shape(p,new T.LatheGeometry(profile.map(v=>new T.Vector2(...v)),160).rotateX(half),m)
}
function jacket(p,m,z,r,h,bore,r2=r){
  const a=z-h/2,b=z+h/2
  return turned(p,m,[[r2,a],[r,b],[bore,b],[bore,a],[r2,a]])
}
function blackSekor(set,setting,aperture,cock){
  const lacquer=millFinish(mat(0x161619,.57,.24),'enamel')
  const barrel=millFinish(mat(0x232326,.53,.32),'enamel')
  const anodized=millFinish(mat(0x20201f,.77,.215),'turned')
  const polished=mat(0x303033,.84,.155)
  const lands=millFinish(mat(0x1e1c19,.71,.167),'groove')
  function cell(p,spec){
    const {face,rim}=spec,viewing=p===top
    const outline=bezel(p,anodized,face,viewing,rim+.49)
    blackNameRing(p,anodized,face,rim+.49,viewing,outline)
    const traps=shape(p,turnRetainer(spec,viewing),lands,0,0,0)
    traps.name=p.name.split(' ')[0]+' • concentric light traps'
  }
  const top=group(set,0,opticalPitch-16,blackCellDepth,'finder'),bottom=group(set,0,-16,blackCellDepth,'aperture')
  top.name='Viewing lens 80';bottom.name='Taking lens 80'
  // The rear flange sits against the raised casting. The cylindrical
  // inscription replaces the outside of the wall between the two lips.
  turned(top,dark,[[13.74,.116],[20.36,.116],[20.69,.202],[20.879,.326],
    [20.91,.453],[20.91,.914],[20.864,1.031],[20.677,1.103],
    [17.17,1.103],[16.961,.95],[13.74,.95],[13.74,.116]]).name='Viewing · flange'
  function wall(p,m,points,n,name){
    const part=new T.LatheGeometry(points.map(v=>new T.Vector2(...v)),n).rotateX(half)
    shape(p,part,m).name=name
  }
  wall(top,barrel,[[20.86,11.153],[20.85,11.266],[20.767,11.334],
    [20.621,11.371],[20.558,11.448],[20.558,11.742],[20.617,11.799],
    [20.829,11.868],[20.87,11.956],[20.87,15.4],[20.62,15.8],[20.62,16.1],
    [22.81,18.12],[23.097,18.457],[23.187,18.623],[23.19,22.411],
    [23.159,22.57],[23.108,22.627],[22.958,22.665],[22.948,22.83],
    [22.872,22.92],[21.54,22.92],[21.396,22.826],[21.256,22.473],
    [21.256,20.81],[17.32,18.16],[17.32,1.129],[20.637,1.129],[20.797,1.165],
    [20.86,1.237]],240,'Viewing barrel 80')
  barrelOrigin(top,barrel)
  turned(top,anodized,[[20.573,11.435],[20.635,11.449],[20.672,11.47],
    [20.672,11.695],[20.638,11.723],[20.573,11.738],[20.573,11.435]]).name='Viewing · turned groove'
  turned(top,nickel,[[22.977,22.68],[23.096,22.663],[23.143,22.705],
    [23.146,22.773],[23.096,22.818],[22.978,22.815],[22.977,22.68]]).name='Filter · bright seat'
  cell(top,blackCells.viewing)
  const filter=group(top)
  filter.name='46 mm filter and retaining ring'
  const shoulder=millFinish(mat(0x202023,.62,.361),'grain')
  wall(filter,shoulder,[[22.214,22.955],[23.11,22.955],[23.307,22.995],
    [23.412,23.121],[filterLip.outer,filterLip.back]],filterLip.segments,'Filter · lower chamfer')
  filterSize(filter,shoulder,filterLip)
  shape(filter,filterReed(filterThread),anodized).name='Filter · fine edge reeding'
  shape(filter,screwThread(filterThread),anodized).name='46 mm filter · continuous internal thread'
  wall(filter,lacquer,[[filterThread.major,filterThread.from],[22.83,26.92],[22.202,26.92],
    [22.153,26.884],[22.117,26.843],[21.364,26.843],[21.26,26.799],
    [21.26,25.15],[21.06,25.02],[21.06,24.82],[21.52,24.5],[21.52,23.13],[22.214,22.955]],
    filterThread.steps,'Filter · glass seat')
  castellated(filter,[[22.103,26.866],[22.103,27.34],[22.08,27.43],[21.97,27.48],
    [21.3,27.48],[21.16,27.43],[21.07,27.31],[21.07,26.924],[21.13,26.866]],
    .437-half,.036,polished,'Filter spanner ring','Filter · wrench relief')
  // The shutter, speed band and aperture index surround the lower optical cell.
  setting.position.y=aperture.position.y=-16
  setting.userData.action='speed';aperture.userData.action='aperture'
  // All bores stay open, including the nested, independently rotating sleeves.
  shutterSkirt(bottom,dark,true,shape,turned)
  jacket(bottom,black,7.314,25.35,9.124,24.173).name='Stationary speed sleeve'
  jacket(setting,barrel,speedBand.z,25.738,speedBand.height,25.401)
  jacket(aperture,lacquer,irisBand.z,25.737,irisBand.height,25.404)
  jacket(aperture,black,14.058,25.76,.459,25.548,25.86)
  jacket(bottom,enamel,4.12,24.14,2.05,14.42)
  turned(bottom,black,[[24.1,5.16],[24.1,9.99],[15.606,9.99],[15.606,11.914],
    [14.42,11.914],[14.42,5.16],[24.1,5.16]])
  flutes(setting,black,26.088,speedBand.z,speedBand.height-.064,185,.271,1.768,3.989).name='Shutter speeds · continuous knurl'
  ring(bottom,enamel,0,0,12.984,25.083,.293)
  turned(bottom,barrel,[[24.78,12.75],[24.976,13.44],[24.63,13.96],[24.04,14.04],[23.19,14.04],
      [22.53,14.69],[22.14,15.2],[22.14,15.54],[22.73,16.21],[22.76,20.82],
      [22.69,21.24],[22.41,21.39],[21.61,21.39],[21.27,20.94],[21.24,20.28],
      [21.12,20.14],[21.12,19.78],[16.45,19.45],[15.67,17.244],[15.67,10],[24.1,10],[24.78,12.75]])
  ring(bottom,silver,0,0,21.28,22.46,.32)
  ring(bottom,chrome,0,0,21.39,22.03,.14)
  ring(bottom,black,0,0,20.96,21.34,.17)
  cell(bottom,blackCells.taking)
  exposureBands(setting,aperture,bottom,barrel,lacquer,enamel)
  syncPaddle(bottom,enamel,{group,shape,rolledPlate,disk,dark,mat})
  jacket(bottom,enamel,7.634,25.971,.692,25.437).name='Fixed index collar'
  {
    const marker=group(bottom)
    marker.rotation.z=-indexAngle
    box(marker,red,0,26.047,7.634,.929,.117,.638,.033).name='Shared red reference'
  }
  cockingRing(cock,{rolledPlate,ridge,turned,satin,chrome,silver},80)
  irisHandle(aperture,lacquer,{group,shape,rolledPlate,disk,dark,mat})
  lensTrip(set,80,group,mat,rolledPlate)
  return {set,setting,aperture,cock}
}

function lensPair(parent,mm){
  let set=group(parent,0,0,0), setting=group(set), aperture=group(set), cock=group(set,0,-16,0,'cock')
  set.name='Mamiya-Sekor '+mm+' mm lens-shutter assembly'
  unitCasting(set,mm)
  cock.name='Cocking lever '+mm
  setting.name='Shutter speed ring '+mm
  aperture.name='Aperture ring '+mm
  if(mm===80)return blackSekor(set,setting,aperture,cock)
  return silverSekor(set,setting,aperture,cock,{group,shape,disk,rolledPlate,ridge,flutes,turned,mat,chrome,dark})
}
// The folded arm is wider at the hinge. Its side profile has two tangencies:
// it clears the hub, sweeps back toward the leather, then levels out again.
const crankRest=-.543,rollerDistance=45
const slideY=9
// Crank-side coordinates: +X towards the lenses, +Z out of the body.
const seatRadius=5.95,seatFloor=-.99,castingLimit=33.69
const pocketX=crankZ-cheekZ+Math.sin(crankRest)*rollerDistance,pocketY=3-Math.cos(crankRest)*rollerDistance
export function windTime(state){
  return state.crank===2&&(state.frame===1||state.frame===13)?2450:[335,365,750,590][state.crank]
}
function windingArm(k,side){
  const axle=group(k,0,0,swingAxis,'wind')
  const hinge=group(axle)
  hinge.name='Folding crank arm'
  const pts=[],tri=[],uv=[],around=24
  const begin=rollerDistance-4.6,finish=rollerDistance+4.6
  const samples=Array.from({length:49},(_,j)=>3.34+50.99*(1-Math.cos(pi*j/48))*.5)
    .filter(s=>s<begin-.084||s>finish+.084)
  samples.push(begin,finish);samples.sort((a,b)=>a-b)
  const steps=samples.length-1
  for(let j=0;j<=steps;j++){
    const t=j/steps,s=samples[j]
    const blend=Math.max(0,Math.min(1,(s-13.2)/23.7))
    const z=-4.03*blend*blend*(3-2*blend)
    const edge=Math.max(0,s-52.88)
    const width=7.35-.052*s-(1.45-Math.sqrt(Math.max(0,1.45**2-edge**2)))
    const halfThickness=1.735-.004*s-.33*Math.max(0,edge-1.02)**2/.43**2
    for(let c=0;c<4;c++)for(let i=0;i<6;i++){
      const a=(c+i/5)*half, bevel=.49
      const dx=(width-bevel)*(c===0||c===3?1:-1)+bevel*Math.cos(a)
      const dz=(halfThickness-bevel)*(c<2?1:-1)+bevel*Math.sin(a)
      pts.push(dx,-s,z+dz);uv.push((6*c+i)/around,t)
    }
    if(!j)continue
    for(let i=0;i<around;i++){
      if((s===finish||j===1)&&(i===5||i===17))continue
      const a=(j-1)*around+i,b=(j-1)*around+(i+1)%around
      tri.push(a,b,b+around,a,b+around,a+around)
    }
  }
  continuousFork(pts,uv,tri,around)
  for(const j of [steps]){
    const offset=pts.length/3
    for(let i=0;i<around;i++){
      const ix=(j*around+i)*3
      pts.push(pts[ix],pts[ix+1],pts[ix+2]);uv.push(pts[ix]/15+.5,pts[ix+2]/13+.5)
      if(i>=2)tri.push(offset,offset+(j?i-1:i),offset+(j?i:i-1))
    }
  }
  drillStrap(pts,uv,tri,around*samples.indexOf(begin),around*samples.indexOf(finish),rollerDistance)
  const arm=new T.BufferGeometry()
  arm.setAttribute('position',new T.Float32BufferAttribute(pts,3))
  arm.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  arm.setIndex(tri);arm.computeVertexNormals()
  shape(hinge,arm,millFinish(mat(0xcdc7be,.8,.328),'cast')).name='Tapered cranked lever'
  crankHinge(axle)
  const grip=group(hinge,0,-rollerDistance,-4.03)
  grip.name='Folding crank roller'
  crankRoller(grip)
  // The barrel swings slightly outward in radius before it clears the rim.
  // A bored liner leaves room for the entire sweep, including the end cap.
  const pocket=group(side,pocketX,pocketY,0)
  pocket.name='Crank roller recess'
  gripSocket(pocket,seatFloor)
  return axle
}
function* bodyParts(body,screen){
  const leatherSide=leather(71,132)
  const wheelSkin=leather(25,25),focusSkin=leather(30,30),rollSkin=leather(18,18)
  const focusHide=wheelHide(14.32,.37,30,160),rollHide=wheelHide(8.84,.4,18,64)
  const studs=[]
  // The rear spool lobe flows into the side casting as one continuous arc.
  function cheek(p,s,material,inset,z,depth,bevel){
    const w=halfCheekDepth-inset,r=16.25-inset
    const outline=new T.Shape()
    outline.moveTo(-s*w,66.25-inset)
    outline.lineTo(s*w,66.25-inset)
    outline.lineTo(s*w,-56)
    const end=pi-Math.asin((3-inset)/r)
    for(let i=1;i<=32;i++){
      const a=end*i/32
      outline.lineTo(s*(halfCheekDepth-16.25+r*Math.cos(a)),-56-r*Math.sin(a))
    }
    outline.lineTo(-s*w,-59+inset)
    if(s>0&&z>-1){
      // The fixed distance gauge seats in a step in the silver rim.
      // Cut the same rebate in the backing and the leather, leaving a reveal.
      const u=-halfCheekDepth+10.39+inset
      outline.lineTo(-w,-36.48-inset)
      outline.lineTo(u-1.02,-36.48-inset)
      outline.quadraticCurveTo(u,-36.48-inset,u,-35.46-inset)
      outline.lineTo(u,4.12+inset)
      outline.quadraticCurveTo(u,5.14+inset,u-1.02,5.14+inset)
      outline.lineTo(-w,5.14+inset)
    }
    outline.closePath()
    if(s<0){
      const recess=new T.Path()
      recess.absarc(pocketX,pocketY,seatRadius,0,tau,true);outline.holes.push(recess)
      crankSeat(outline,z>1)
      cutRegisterSeat(outline,z)
    }
    const geo=new T.ExtrudeGeometry(outline,{depth,bevelSegments:2,bevelThickness:bevel,bevelSize:bevel,steps:1,curveSegments:40})
    if(material===leatherSide){
      const panel=embossHide(geo,outline,depth+bevel,71,132)
      const mesh=shape(p,panel,material,0,0,z)
      mesh.name='Embossed side leather'
      return mesh
    }
    const {position,uv}=geo.attributes
    for(let i=0;i<position.count;i++)uv.setXY(i,position.getX(i)/75+.5,(position.getY(i)+73)/140)
    return shape(p,geo,material,0,0,z)
  }
  // Ears, die-cast side cheeks and controls. Local +Z points outwards.
  const wheels=[]
  const registers={group,shape,mat,rolledPlate,screw,disk,ring,ridge,dark,nickel,black,chrome,silver,enamel}
  let handle,mode,dial,counter,safety,reminder
  for(let s of [-1,1]){
    yield 'body'
    const side=group(body,s*sideX,0,cheekZ);side.rotation.y=s*half
    side.name=s<0?'Crank casting':'Scale casting'
    // Inboard guide web and outboard casting straddle each moving slide.
    // Their centre channel is open at the front. No solid crosses the rack.
    const web=sideX-36.1
    cheek(side,s,cheekMetal,.26,-web,.584,.14)
    cheek(side,s,silver,0,-.77,2.56,.28).name='Outer cheek rim'
    box(side,cheekMetal,s*33.74,1,-3.3,3.22,128,5.45,.66)
    box(side,cheekMetal,0,64.98,-3.7,69.99,2.23,6.2,.45)
    box(side,cheekMetal,0,-57.55,-3.3,69.7,2.59,5.43,.42)
    if(s<0)lowerBoss(side,cheekMetal,-(halfCheekDepth-16.25),-56,pocketX,pocketY,seatRadius)
    else disk(side,cheekMetal,halfCheekDepth-16.25,-56,-3.3,15.84,5.44)
    // Turn the front lip back towards the guides between the two raceways.
    const hi=s<0?57.83:49.69,lo=s<0?-11:5.15
    box(side,cheekMetal,-s*34.4,(hi+lo)/2,-3.88,1.91,hi-lo,6.36,.34)
    cheek(side,s,black,1,1.9,.35,.16)
    cheek(side,s,leatherSide,1.58,2.24,.64,.14)
    strapLug(side,s,registers)
    const foot=group(side,-s*(wheelZ-cheekZ),-49.44,-2.55)
    foot.name='Focus shaft bracket'
    shape(foot,bearing(s),cheekMetal,0,0,1.01).name='Focus · bored flange'
    clampBar(foot,s,cheekMetal,{shape,mat,group})
    const knob=group(side,-s*(wheelZ-cheekZ),wheelY,wheelOuter-15.7-sideX,'focus');wheels.push(knob)
    handwheel(knob,focusSkin,focusHide,shape,mat)
    if(s<0){
      const k=group(side,crankZ-cheekZ,3,3,'wind')
      crankHousing(k,wheelSkin)
      handle=windingArm(k,side)
      const selector=group(side,23.64,2,3.048,'multi')
      modeScale(selector,registers)
      mode=group(selector)
      modeKnob(mode,registers)
      counter=frameRegister(side,registers)
    }else{
      const selector=group(side,-11.87,9,3,'unlock')
      reminder=filmRegister(selector,registers)
      dial=group(selector)
      lockKnob(dial,registers)
      const diamond=spoolKnurl()
      for(const y of [supply,takeup]){
        const stud=group(side,cheekZ-axleZ,y,0)
        studs.push(stud)
        disk(stud,nickel,0,0,-1.19,3.05,9.17)
        fitSpoolGrip(stud,diamond,registers)
        ring(stud,silver,0,0,8.41,9.17,.54)
        shape(stud,rollHide,rollSkin,0,0,8.49).name='Spool knob leather'
      }
      coldShoe(side,registers)
      safety=safetySlider(side,registers)
    }
  }
  const tools={T,box,coveredStrip,put,mat,shape,group,screw,plate,disk,ring,post,ridge,leather,black,rubber,enamel,chrome,silver,satin,nickel,red,dark,brass,half,pi,tau,ink}
  const floorZ=11.5
  yield 'body'
  const {updateBack,backMount}=buildRear(body,tools,studs,castingLimit)
  yield 'body'
  // The two screw heads sit immediately behind the badge casting in IMG_4475.
  const bottom=group(body,0,-71,floorZ);bottom.rotation.x=half
  bottom.name='Tripod plate and film door hinge'
  const basePaint=mat(0x262627,.23,.49,{emissive:0x141416,emissiveIntensity:.69})
  const socketY=socketZ-floorZ
  // Both layers have real cutouts. The back door returns beneath the U recess.
  function basePlate(w,h,notch,z,depth,b,material){
    const outline=new T.Shape()
    outline.moveTo(-w,h-2)
    outline.quadraticCurveTo(-w,h,-w+2,h)
    outline.lineTo(w-2,h)
    outline.quadraticCurveTo(w,h,w,h-2)
    outline.lineTo(w,-38.93)
    outline.lineTo(24.5,-38.93)
    outline.lineTo(24.5,notch-4.5)
    outline.quadraticCurveTo(24.5,notch,20,notch)
    outline.lineTo(-20,notch)
    outline.quadraticCurveTo(-24.5,notch,-24.5,notch-4.5)
    outline.lineTo(-24.5,-38.93)
    outline.lineTo(-w,-38.93)
    outline.closePath()
    for(let x of [-23.73,0,23.73]){
      const bore=new T.Path()
      bore.absarc(x,socketY,x?2.44:3.52,0,tau,true)
      outline.holes.push(bore)
    }
    shape(bottom,new T.ExtrudeGeometry(outline,{depth,bevelThickness:b,bevelSize:b,bevelSegments:2,curveSegments:18}),material,0,0,z)
  }
  // Leave the thickness of the sill above the rear wings. A flat
  // casting up to the front standard would cut the 25 mm spool flanges.
  basePlate(35.1,30.49,-28.889,-3.728,2.578,.509,black)
  basePlate(29.1,23.21,-27.882,-.74,.62,.17,basePaint)
  box(bottom,basePaint,0,26.85,-1.03,69.1,6.99,1.51,.7)
  box(bottom,dark,0,23.388,-.32,58.6,.23,.31,.08)
  // A turned metal insert with an inset bore and the visible thread profile.
  function turned(x,points,material){
    const profile=points.map(([r,z])=>new T.Vector2(r,z))
    const geo=new T.LatheGeometry(profile,64).rotateX(half)
    return shape(bottom,geo,material,x,socketY,0)
  }
  const bush=millFinish(mat(0xc6bcb1,.87,.289),'turned')
  turned(0,[[3.432,-4.57],[3.432,-.23],[3.59,-.09],[6,-.09],[6,.78],
    [5.85,.94],[3.62,.94],[3.5,.907],[3.217,.563],[tripodThread.major,tripodThread.to]],bush).name='Tripod bush · chamfer'
  shape(bottom,screwThread(tripodThread),bush,0,socketY,0).name='Tripod bush · 1/4–20'
  turned(0,[[tripodThread.major,tripodThread.from],[3.31,-4.57],[3.432,-4.57]],nickel)
  disk(bottom,dark,0,socketY,-4.67,3.45,.18)
  turned(0,[[11.86,.01],[11.86,.74],[11.65,.98],[11.07,.98],[10.91,.01]],chrome)
  const annulus=new T.Shape()
  annulus.absarc(0,0,11.02,0,tau)
  annulus.holes.push(new T.Path().absarc(0,0,5.97,0,tau,true))
  const footPad=new T.ExtrudeGeometry(annulus,{depth:.65,bevelThickness:.061,bevelSize:.06,bevelSegments:2,curveSegments:38})
  shape(bottom,embossHide(footPad,annulus,.711,22,22,true),leather(22,22),0,socketY,.108).name='Tripod bush surround' 
  for(const s of [-1,1]){
    turned(s*23.73,[[3.35,-.06],[3.35,.18],[3,.38],[2.37,.25],[1.78,-.58],[1.78,-3.2]],enamel)
    disk(bottom,dark,s*23.73,socketY,-3.23,2.4,.28)
    disk(bottom,enamel,s*14.4,20.75,.07,.91,.14)
    ring(bottom,black,s*14.4,20.75,.18,.91,.12)
    box(bottom,enamel,s*29.65,-5.63,-.309,1.49,58.39,1.15,.45)
    box(bottom,nickel,s*30.17,-5.63,.12,.34,58.11,.31,.15)
    screw(bottom,s*22.39,25.55,-.21,1.43,black)
    box(bottom,silver,s*36.55,-9.09,-13.75,6.75,32.77,4.2,.89)
  }
  // A stepped apron fills the return above the axle. Its short wings
  // stop short of the removable eyes, even with the door folded flat.
  for(const s of [-1,1]){
    box(bottom,black,s*30.06,-39.563,-2.76,10.77,4.431,4.021,.404).name='31 · Outer abutment'
    coveredStrip(bottom,s*28.39,-40.64,-1.929,9.713,2.55,.689,.275).name='31 · Floor shoulder'
  }
  box(bottom,dark,0,-35.534,-3.924,70.778,13.047,.593,.171).name='31 · Lower recess'
  coveredStrip(bottom,0,-35.811,-3.011,47.57,12.305,1.297,.556).name='31 · Recessed floor leather'
  yield 'body'
  const {gg,front,rear,leaves,mag,updateFinder,fixture}=buildHood(body,screen,tools)
  handle.name='Film advance crank'
  mode.name='Film or multiple exposure'
  dial.name='Lens interlock'
  rear.name='Hood - rear'
  wheels.forEach((o,i)=>o.name='Focus wheel '+(i?'left':'right'))
  leaves.forEach((o,i)=>o.name='Hood - '+(i?'left':'right'))
  return {wheels,handle,mode,dial,counter,reminder,safety,gg,front,rear,leaves,mag,updateBack,backMount,updateFinder,fixture}
}
// Put the peak brightness in the material so GLB vertex colours stay in [0, 1].
// Actual open slots on the winding side, visible against the pleats.
function slottedRail(frame){
 const s=new T.Shape()
 // At infinity the trailing corner is directly over the roller seat.
 // Relieve it about the seat axis in slide coordinates. Positive extension
 // moves the entire profile forward, increasing the clearance.
 const cx=cheekZ+pocketX-(parkedStandard-1),cy=pocketY-slideY
 const tail=-74,bottom=-47.7,clearance=seatRadius+.57
 const start=Math.asin((bottom-cy)/clearance),end=Math.acos((tail-cx)/clearance)
 s.moveTo(tail,-21);s.lineTo(-4,-21);s.lineTo(-4,bottom)
 s.absarc(cx,cy,clearance,start,end,false)
 s.closePath()
 for(const [l,r] of [[-64.7,-57],[-43,-10.3]]){
   const cut=new T.Path()
   cut.moveTo(l,-28.2);cut.lineTo(r,-28.2);cut.absarc(r,-33.3,5.1,half,-half,true)
   cut.lineTo(l,-38.4);cut.absarc(l,-33.3,5.1,-half,half,true);cut.closePath()
   s.holes.push(cut)
 }
 const geom=new T.ExtrudeGeometry(s,{depth:2.2,bevelSize:.25,bevelThickness:.28,steps:1,bevelSegments:2,curveSegments:12})
 shape(frame,geom,silver,0,0,-.82).name='Slotted crank-side slide'
 box(frame,chrome,-34.7,-21.2,.5,61.57,1.45,2.5,.28)
}
// Coordinates of the two front-standard cheeks are in their own side views.
// +X on the crank cheek points towards the lenses. Local +Z points outwards.
function rolledPlate(p,m,path,z,depth,edge=.11){
  return shape(p,new T.ExtrudeGeometry(path,{depth,bevelThickness:edge,bevelSize:edge,
      bevelSegments:3,curveSegments:20,steps:1}),m,0,0,z)
}
function sleeve(p,profile,m){
  const curve=profile.map(([r,v])=>new T.Vector2(r,v))
  return shape(p,new T.LatheGeometry(curve,60).rotateX(half),m)
}
const cheekMetal=millFinish(mat(0xbdbcb9,.803,.327),'cast')
const sideHead=(p,x,y,z,r,angle)=>slottedHead(p,x,y,z,r,angle,{T,group,shape,disk,dark,mat,pi})
function shutterSlide(frame,panel){
  const release=group(frame,0,0,0,'fire')
  release.name='Body release'
  // Finger piece, tappet and U-slot are formed in the same moving sheet.
  const side=new T.Shape()
  side.moveTo(-9.36,65.15)
  side.lineTo(.44,65.15)
  side.lineTo(4.79,-20.72)
  side.lineTo(-10.07,-20.72)
  side.lineTo(-10.07,-13.06)
  side.lineTo(-9.36,-13.06)
  side.closePath()
  const slot=new T.Path()
  slot.moveTo(-5.28,42.36);slot.lineTo(-5.28,51.46)
  slot.absarc(-3.54,51.46,1.74,pi,0,true)
  slot.lineTo(-1.8,42.36);slot.absarc(-3.54,42.36,1.74,0,-pi,true)
  slot.closePath();side.holes.push(slot)
  rolledPlate(release,cheekMetal,side,1.97,.94,.12).name='Slotted sliding plate'
  box(release,nickel,-2.57,-20.7,2.98,13.97,.109,.13,.032)
  box(frame,nickel,-3.54,46,1.66,3.75,15,.287,.135).name='Slide · underlay'
  disk(frame,nickel,-3.54,43.7,2.46,1.38,1.37)
  // The pin wrench bears in two bored sockets, with the bottom of
  // each bore below the face instead of two black dots on top.
  const cap=new T.Shape()
  cap.absarc(0,0,3.927,0,tau)
  for(const sign of [-1,1]){
    const bore=new T.Path()
    bore.absarc(sign*2.71,sign*.64,.607,0,tau,true);cap.holes.push(bore)
  }
  const nut=group(frame,-3.54,43.7,3.085)
  nut.name='Slide · two-pin locking head'
  rolledPlate(nut,millFinish(mat(0xcecdc9,.83,.32),'etched'),cap,.107,.658,.101)
  disk(nut,nickel,0,0,.037,3.93,.095)
  ring(nut,silver,0,0,.734,3.94,.089)
  const button=group(release,-4.06,-3.6,3.04)
  button.name='Body shutter button'
  disk(button,nickel,0,0,.44,3.74,.88)
  ridge(button,silver,0,0,3.97,3.92,6.43,47,.22)
  ring(button,chrome,0,0,7.19,3.52,.31)
  disk(button,satin,0,0,7.28,3.16,.36)
  ring(button,nickel,0,0,7.47,2.33,.24)
  disk(button,silver,0,0,7.62,2.09,.34)
  // Folded bracket over the moving plate, bored vertically for a cable release.
  const fixed=group(panel,-railX-6.5,71,-6,'toggleCable')
  fixed.name='Cable release socket'
  fixed.rotation.x=-half
  const lug=new T.Shape()
  lug.moveTo(-4.5,-5.64);lug.lineTo(4.95,-5.64);lug.lineTo(4.95,5.34)
  lug.lineTo(-4.5,5.34);lug.closePath()
  const hole=new T.Path()
  hole.absarc(0,0,2.37,0,tau,true);lug.holes.push(hole)
  rolledPlate(fixed,silver,lug,-1.76,.97,.17)
  box(fixed,silver,4.33,.16,.66,1.02,10.75,4.32,.36)
  // The insert neck passes through the folded lug. Leave a working
  // clearance below the lug for the tappet and sprung cable plunger.
  const throat=z=>threadRadius(cableThread,z,0)
  sleeve(fixed,[[throat(cableThread.from),cableThread.from],[1.416,-4.151],[3.29,-4.151],[3.51,-3.97],
    [3.51,-2.13],[3.35,-1.972],[2.126,-1.968],[2.126,-.593],[3.52,-.582],[3.636,-.433],
    [3.53,-.135],[3.344,-.032],[2.79,.02],[2.067,-.018],[throat(cableThread.to),cableThread.to]],satin).name='Cable release · socket shoulders'
  shape(fixed,screwThread(cableThread),nickel).name='Cable release · conical thread'
  ring(fixed,chrome,0,0,-.09,2.85,.13)
  for(let i of [-1,1])box(fixed,nickel,i*2.99,0,-.031,1.13,.29,.11,.033)
  const tab=group(release,-5,65.56,6.5)
  tab.rotation.x=-half
  box(tab,silver,0,0,0,10.9,8.12,.98,.31)
  disk(tab,nickel,0,0,.53,2.71,.58)
  // The sliding side plate wraps around the hinge wire and steps back
  // down to the plane of the shutter. Coordinates below are panel X/Z.
  const pusher=group(release,0,18.89,-railX)
  pusher.rotation.y=half
  pusher.name='Folded shutter actuator'
  const bend=new T.Shape()
  bend.moveTo(-railX-2.95,1.66);bend.lineTo(-railX-2.95,4.46)
  bend.quadraticCurveTo(-railX-2.95,6.22,-railX-1.36,6.22)
  bend.lineTo(-30.573,6.22)
  bend.quadraticCurveTo(-29.478,6.22,-29.079,4.65)
  bend.quadraticCurveTo(-28.91,4.05,-28.559,4.05)
  bend.lineTo(-28.559,3.298)
  bend.quadraticCurveTo(-29.314,3.298,-29.884,4.632)
  bend.quadraticCurveTo(-30.056,5.16,-30.56,5.16)
  bend.lineTo(-railX-1.14,5.16);bend.quadraticCurveTo(-railX-1.93,5.16,-railX-1.93,4.11)
  bend.lineTo(-railX-1.93,1.66);bend.closePath()
  const bent=rolledPlate(pusher,silver,bend,0,6.87,.1)
  bent.rotation.x=half;bent.position.y=3.435
  const nose=new T.Shape()
  nose.moveTo(-28.618,3.43);nose.lineTo(-22.24,2.13)
  nose.quadraticCurveTo(-20.6,1.74,-20.6,0)
  nose.quadraticCurveTo(-20.6,-1.75,-22.24,-2.13)
  nose.lineTo(-28.618,-3.43);nose.closePath()
  rolledPlate(pusher,silver,nose,3.298,.752,.096).name='Body release · folded nose'
  const bearing=group(pusher,-22.61,0,4.056)
  bearing.name='Body release · roller'
  disk(bearing,nickel,0,0,.129,1.99,.264)
  turned(bearing,chrome,[[1.7,.26],[1.79,.34],[1.79,3.25],[1.73,3.61],[1.59,3.91],[1.21,4.22],[.64,4.42],[0,4.49]])
  ring(bearing,silver,0,0,.151,1.94,.074)
  return {release,cableSocket:fixed}
}
function sideCasting(frame,sign){
  // IMG_4500 and 4501. Both uprights widen toward the foot. Their
  // leading edges have a long shallow rake and two radiused shoulders.
  const shape2D=new T.Shape()
  const line=(x,y)=>shape2D.lineTo(-sign*x,y)
  const round=(a,b,c,d)=>shape2D.quadraticCurveTo(-sign*a,b,-sign*c,d)
  shape2D.moveTo(sign*10.08,76.43)
  round(-10.04,78.5,-8.5,77.76)
  line(-.51,71.71);round(.29,71.07,.34,69.41)
  if(sign>0)catchSlot(line,round)
  line(4.78,-20.69);round(4.97,-23.48,7.05,-25.01)
  line(bedOverhang-.48,-31.46);round(bedOverhang+2.13,-33.17,bedOverhang+2.13,-36.24)
  line(bedOverhang+2.13,-40.96);line(-10.08,-40.96);shape2D.closePath()
  rolledPlate(frame,cheekMetal,shape2D,-1.47,3.02,.24)
  if(sign<0)sideHead(frame,-5.5,-37.43,1.79,1.51,-.15)
  sideHead(frame,-sign*(bedOverhang-2.45),-37.43,1.79,1.54,-sign*.73)
  sideHead(frame,sign*5.67,sign>0?66.88:68.34,1.79,1.33,1.57)
  if(sign>0)sideHead(frame,4.65,12.23,1.79,1.53,1.83)
}
// IMG_4485, 4496, 4498. A single folded strip has a rounded foot on
// the common lens board and a rounded upright behind the contact plate.
function syncBracket(){
  const section=new T.Shape(),width=8.22
  section.moveTo(2.35,.052)
  section.lineTo(1.19,.052)
  section.absarc(1.19,1.19,1.138,-half,-pi,true)
  section.lineTo(.052,5.83);section.lineTo(.728,5.83)
  section.lineTo(.728,1.19)
  section.absarc(1.19,1.19,.462,pi,pi+half,false)
  section.lineTo(2.35,.728);section.closePath()
  const g=new T.ExtrudeGeometry(section,{steps:44,depth:width,curveSegments:12,
    bevelSize:.052,bevelThickness:.052,bevelSegments:3})
  // Vary the lengths of the two legs across the bend. The bend radius
  // and gauge stay constant up to the rolled edges.
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const u=p.getX(i),v=p.getY(i),w=p.getZ(i),t=pi*Math.min(1,Math.max(0,w/width))
    const d=w<0?w:w>width?w-width:0
    p.setXYZ(i,u+(u>2?2.28*Math.sin(t):0),width/2*Math.cos(t)-d,v+(v>5?width/2*Math.sin(t):0))
  }
  g.computeVertexNormals()
  return g
}
function flashTerminal(set){
  // In port space Z points along the tube, X runs between the two
  // face screws and Y points forward along the optical axis.
  const theta=27.5*pi/180,c=Math.cos(theta),s=Math.sin(theta)
  const reach=6.06, height=5.83
  const port=group(set,16.51+reach*c,34+14.1+reach*s,1.59+height,'toggleFlash')
  port.name='Synchroflash tip'
  port.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(
    new T.Vector3(-s,c,0),new T.Vector3(0,0,1),new T.Vector3(c,s,0)))
  const base=group(port,0,-height,-reach)
  // Local axes of the foot are tube, tangent, optical axis.
  base.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(
    new T.Vector3(0,0,1),new T.Vector3(1,0,0),new T.Vector3(0,1,0)))
  const alloy=millFinish(mat(0xc9b898,.71,.395),'contact')
  const bright=millFinish(mat(0xc2af90,.83,.36),'contact')
  const steel=millFinish(mat(0xd7ccbd,.82,.33),'contact')
  const screwTools={T,group,shape,disk,dark,mat:()=>steel,pi}
  shape(base,syncBracket(),alloy).name='21 · Bent sync bracket'
  for(const i of [-1,1]){
    slottedHead(base,2.68,2.54*i,.78,1.07,i>0?-.56:.03,screwTools)
    slottedHead(port,2.96*i,0,-3.94,1.02,i>0?.41:-.54,screwTools)
  }
  sleeve(port,[[0,-5.28],[4.06,-5.28],[4.09,-5.2],[4.09,-5.16],[0,-5.16]],nickel)
  sleeve(port,[[0,-5.17],[4.07,-5.17],[4.2,-5.06],[4.2,-4.12],[4.14,-4.02],
    [4.04,-3.94],[1.78,-3.94],[1.6,-3.92],[1.52,-3.82],[1.48,-.12],
    [1.43,-.035],[1.36,0],[1.19,0],[1.12,-.063],[1.12,-3.96],[0,-3.96]],bright).name='PC outer contact'
  // Recessed insulating annulus and a hollow silver centre contact.
  sleeve(port,[[1.12,-3.93],[1.12,-.21],[1.07,-.145],[.81,-.145],[.77,-.2],[.77,-3.93]],rubber)
  sleeve(port,[[.77,-3.91],[.77,-.205],[.73,-.12],[.52,-.12],[.46,-.19],[.46,-.26]],steel).name='PC inner contact'
  sleeve(port,[[.46,-.26],[.46,-3.91]],mat(0x211b19,.39,.51))
  disk(port,dark,0,0,-3.76,.47,.12)
  return port
}
function* standard(body){
  const panel=group(body,0,0,parkedStandard)
  const {geometry,extend,support}=bellowsMesh()
  const bellows=new T.Mesh(geometry,millFinish(mat(0x232021,.057,.36,{vertexColors:true}),'pleats'))
  bellows.material.foldSupport=support
  bellows.position.z=rearHem
  body.add(bellows)
  let release,cableSocket
  for(let i of [-1,1]){
    const frame=group(panel,i*railX,0,-1)
    frame.rotation.y=i*half
    const cheek=group(frame)
    cheek.name=i===1?'24 · Slotted outer cheek':'Release cheek'
    sideCasting(cheek,i)
    const rail=box(frame,silver,i*40.8,i>0?53.8:62.1,.03,66.25,7.6,3.21,.4)
    if(i>0)rail.name='Right upper slide'
    if(i<0){
      const slotBase=group(frame,0,slideY,0)
      slottedRail(slotBase)
      const slider=shutterSlide(frame,panel)
      release=slider.release;cableSocket=slider.cableSocket
    }else buildScales(body,frame,{T,box,group,shape,disk,mat,silver,satin,dark,rolledPlate,half,pi,millFinish})
  }
  const upper=group(panel,0,9,0)
  yield 'lens'
  const {pivot,bend}=lensSocket(upper)
  yield 'lens'
  const setStop=buildCatchStop(body,panel,{T,group,mat,shape,box,disk,ring,rolledPlate,nickel,silver,satin,chrome,black,half,pi,tau})
  buildBed(body,panel,{T,group,box,disk,mat,plate,rolledPlate,millFinish,black,dark,nickel,satin,silver,half,pi,tau})
  buildNameplate(upper,{T,box,put,mat,shape,group,screw,plate,disk,ring,post,ridge,leather,black,rubber,enamel,chrome,silver,satin,nickel,red,dark,brass,half,pi,tau,ink,rolledPlate})
  let pair=group(panel,0,9,.45)
  yield 'lens'
  const lenses={80:lensPair(pair,80)}
  yield 'lens'
  lenses[105]=lensPair(pair,105)
  yield 'lens'
  for(const [mm,lens] of Object.entries(lenses))lens.optics=buildOptics(lens.set,Number(mm))
  lenses[80].cap=buildLensCap(lenses[80].set,{T,box,put,mat,shape,group,screw,plate,disk,ring,post,ridge,leather,black,rubber,enamel,chrome,silver,satin,nickel,red,dark,brass,half,pi,tau,ink,rolledPlate})
  barrelShadows(panel,pair,lenses)
  const flashSocket=flashTerminal(lenses[80].set)
  flashTerminal(lenses[105].set)
  panel.name='Sliding standard'
  bellows.name='Bellows'
  release.name='Body release'
  pair.name='Twin lens unit'
  return {panel,extend,release,pair,lenses,cableSocket,flashSocket,pivot,bend,setStop}
}
// Both entry points use the same assembly order, materials and mesh data.
// Native WebViews can relinquish the main thread between subassemblies.
// Exporters and desktop tools can finish the same iterator synchronously.
export function buildModel(screen){
 const assembly=buildModelStages(screen)
 let part
 do{part=assembly.next()}while(!part.done)
 return part.value
}
export function* buildModelStages(screen){
 const body=new T.Group
 const {wheels,handle,mode,dial,counter,reminder,safety,gg,front,rear,leaves,mag,updateBack,backMount,updateFinder,fixture}=yield* bodyParts(body,screen)
 yield 'lens'
 const {panel,extend,release,pair,lenses,cableSocket,flashSocket,pivot,bend,setStop}=yield* standard(body)
 body.traverse(o=>{
   if(o.isMesh && o.material.isMeshStandardMaterial && !o.material.transparent && !o.userData.opticalGlass){
     o.receiveShadow=true;o.castShadow=o.material.alphaTest===0
   }
 })
 const sectionParts=['24 · Slotted outer cheek','24 · Knurled head shell','Right upper slide'].map(name=>panel.getObjectByName(name))
 const folding=handle.getObjectByName('Folding crank arm')
 const roller=handle.getObjectByName('Crank · free roller')
 const animation={safety:0,clip:0,lift:0,cap:0,back:0,film:0,latch:0,shift:0,window:0,sports:0,mx:0,opening:.5,magnifier:0,hood:0,extension:0,cock:0,unlock:0,aperture:2,speed:speeds.indexOf(125),multi:0,register:0,asa:0}
 let from=0,to=0,duration=1,windRotation=0,windFrame=0,dragFrom=0
 let leadAngle=0,feedStart=-Infinity,feedTarget=0,feedDuration=1,returning=false
 let exchange=-Infinity,oldLens=80
 let winding=-Infinity,press=-Infinity,tripTime=-Infinity,exposed=-Infinity,hold=0
 function react(a,state,ok=true){
   let now=performance.now()
   if(ok&&Object.hasOwn(filmTimes,a)){
     feedStart=now;feedTarget=state.filmStep;feedDuration=filmTimes[a]
     if(a==='align'){
       // The back locks with the handle still at the start-mark angle.
       winding=-Infinity;from=to=.19;dragFrom=0
       leadAngle=(alignTurns%1)*tau
       windRotation=travelForFrame(0)
     }
   }
   if(a==='advance'){
     const stage=state.crank
     winding=now
     dragFrom=state.crankDrag||0
     returning=stage===3
     duration=Math.max(1,windTime(state)*(1-dragFrom))
     from=[.81,0,.19,.55][stage]
     to=[1,.19,.55,.81][stage]
     if(stage===1){
       // Effective ratio follows the changing radius of the wound pack.
       leadAngle=0
       windRotation=travelForFrame(state.frame)
     }
     if(stage===2)windFrame=Math.max(0,state.frame-1)
   }
   if(a==='fire')press=now
   if(a==='trip')tripTime=now
   if(ok&&(a==='fire'||a==='trip')){
     exposed=now
     hold=state.speed==='B'?Infinity:1000/state.speed
   }
   if(a==='swap'){
     oldLens=state.lens===80?105:80
     exchange=now
     animation.cock=+state.cocked
     animation.aperture=stops(state.lens).indexOf(state.aperture)
     animation.speed=speeds.indexOf(state.speed)
   }
 }
 function closeBulb(now){
   if(hold===Infinity)hold=Math.max(1,now-exposed)
 }
 function update(state,now,dt,section=false){
   for(const o of sectionParts)o.visible=!section
   let busy=false
   function ease(k,v,speed=14){
     let a=animation[k]
     if(Math.abs(a-v)<.001) return animation[k]=v
     busy=true;return animation[k]=a+(v-a)*(1-Math.exp(-dt*speed))
   }
   const clamp=t=>Math.min(1,Math.max(0,t)),smooth=t=>t*t*(3-2*t)
   const ext=ease('extension',drawMM(state.focus,state.lens))
   const fast=dt>1.65
   const sports=stroke('sports',state.hood&&state.sport,.43)
   const keepLoupe=!fast&&sports>0&&sports<1&&animation.magnifier>.93
   const magTravel=stroke('magnifier',state.hood&&state.magnified||keepLoupe,.307)
   const openFinder=state.hood||!fast&&(sports>0||magTravel>0)
   const hood=stroke('hood',openFinder,openFinder?.714:.929)
   updateFinder(hood,smooth(sports),smooth(magTravel))
   const turnLatch=ease('latch',+!!state.latchUnlocked)
   const shift=ease('shift',+!!state.doorOpen,21)
   const open=smooth(stroke('back',state.doorOpen&&shift>.73,.88))
   if(state.doorOpen){
     const target=state.filmStep??0
     const t=target===feedTarget&&dt<2?clamp((now-feedStart)/feedDuration):1
     animation.film=target-1+t
     if(t<1)busy=true
   }else if(!open)animation.film=0
   // Closed storage and the moving leader are different inputs. Only the
   // open-door feed is allowed to rotate the crank towards the START marks.
   const lockTravel=stroke('unlock',state.unlocked,catchTiming.unlock/1000)
   const progress=clamp((now-winding)/duration)
   const w=from+(to-from)*progress,p=clamp((now-press)/270)
   if(progress<1||p<1)busy=true
   const turn=clamp((w-.19)/.62)
   folding.rotation.x=-pi*smooth(clamp(Math.min(w,1-w)/.19))
   const clockwise=turn<.36/.62?smooth(turn*.62/.36):1-smooth((turn*.62-.36)/.26)
   let phase=clockwise
   if(progress<1&&dragFrom){
     phase=state.crank===2?dragFrom+(1-dragFrom)*smooth(progress):(1-dragFrom)*(1-smooth(progress))
   }else if(state.crankDrag!=null){
     phase=state.crank===1?state.crankDrag:1-state.crankDrag
   }
   // On the clockwise stroke the film advances monotonically. The pawl
   // disengages for the return, including when a gesture is interrupted.
   const driving=!state.doorOpen&&!open&&(state.crank===2&&progress<1||state.crank===1&&state.crankDrag!=null)
   const previous=state.crank===2?windFrame:state.frame
   const registered=driving?gateBetween(gateForFrame(previous),gateForFrame(previous+1),phase):
     state.doorOpen||open?aligned:gateForFrame(state.frame)
   const wound=state.frame===13&&registered>=full-.0001
   const inGate=state.doorOpen||open?animation.film:wound?-1:state.filmStep??0
   updateBack(open,turnLatch,shift,ease('window',+!!state.redWindow),inGate,smooth(lockTravel),registered)
   // The ratchet releases on the return. Do not unwind the full lead-in.
   const feed=clamp(animation.film-3)
   const backStroke=returning||state.crank===2&&state.crankDrag!=null
   const backAngle=(leadAngle+windRotation)%tau
   if((state.doorOpen||open)&&(feed>0||state.filmStep===4)){
     folding.rotation.x=-pi*smooth(clamp(feed/.16))
     handle.rotation.z=crankRest-tau*alignTurns*driveFraction(feed)
   }else if(state.doorOpen){
     folding.rotation.x=0
     handle.rotation.z=crankRest
   }else{
     const shiftAngle=state.crank===1||state.crank===2?leadAngle:0
     handle.rotation.z=crankRest-(backStroke?backAngle*phase:shiftAngle+windRotation*phase)
   }
   // At full extension the pin points back along local Z. The roller
   // can stay in the hand while the arm turns around it.
   roller.rotation.z=handle.rotation.z-crankRest
   wheels.forEach((v,i)=>v.rotation.z=(i?1:-1)*ext*focusRadiansPerMM)
   release.position.y=-Math.sin(p*pi)*5.2
   mode.rotation.z=-half*ease('multi',+(state.mode==='multi'))
   dial.rotation.z=-1.72*smooth(lockTravel)
   const diff=asaAngle(state.asa??100)-animation.asa
   const delta=Math.atan2(Math.sin(diff),Math.cos(diff))
   reminder.rotation.z=ease('asa',animation.asa+delta,26)
   // The frame wheel advances only during the last part of the driving
   // stroke. Neither folding the crank nor its return turns it backwards.
   const wind=state.crank===2&&progress<1
   const indicated=wind?windFrame+(state.frame-windFrame)*smooth(clamp((phase-.74)/.26)):state.frame
   if(wind)animation.register=indicated
   turnRegister(counter,wind?indicated:ease('register',indicated,30))
   panel.position.z=parkedStandard+ext
   extend(ext)
   const change=clamp((now-exchange)/520)
   const selected=change<.5?oldLens:state.lens, lens=lenses[selected]
   for(const mm in lenses)lenses[mm].set.visible=+mm===selected
   // The free end first drops out of the dogleg slot. The spring then
   // clears the filter rim on the way around the LEFT vertical bearing.
   function stroke(key,on,duration){
     const end=Number(!!on),d=clamp(dt/duration)
     const f=animation[key]
     animation[key]=f+Math.min(d,Math.max(-d,end-f))
     if(animation[key]!==end)busy=true
     return animation[key]
   }
   const slide=stroke('safety',state.safety,catchTiming.safety/1000)
   safety.position.x=1.65-6.81*smooth(slide)
   const clip=stroke('clip',state.catchOpen,catchTiming.catch/1000)
   const pose=interlockPose(ext,lockTravel,slide,clip)
   setStop(pose,section)
   pivot.rotation.y=pose.lower
   bend(pose.down,pose.swing-pose.lower)
   const lift=stroke('lift',state.detached||change<1,.76)
   const raised=change===1?0:190*smooth(1-Math.abs(2*change-1))
   if(change<1)busy=true
   const leave=smooth(clamp(lift/.55))
   const aside=smooth(clamp((lift-.25)/.75))
   // The taking and viewing cells always leave their socket together.
   pair.position.set(aside*45,9+aside*16+raised,.45+leave*32+aside*42)
   pair.rotation.set(-.08*aside,.47*aside,0)
   // A lens cover remains on its own assembly while it is off the body.
   const cap=lenses[80].cap
   if(change>=.5&&change<1)animation.cap=+!!state.cap
   const covered=change<.5?animation.cap:stroke('cap',state.cap,.37)
   cap.visible=covered>0
   cap.position.z=22*(1-smooth(covered))
   if(change<.5)return true
   // Clockwise viewed from in front of the taking lens. A slower
   // loading stroke ends with a detent; the spring returns on release.
   if(state.cockPreview!=null)animation.cock=state.cockPreview
   const loaded=state.cockPreview??ease('cock',+state.cocked,state.cocked?9:42)
   lens.cock.rotation.z=selected===80?.465-.895*loaded:silverDial.rest-silverDial.stroke*loaded
   const mx=lens.set.getObjectByName('M-X switch')
   const sync=selected===80?syncAngle:silverDial.sync
   if(state.mxPreview!=null)animation.mx=state.mxPreview
   mx.rotation.z=-sync.X+(sync.X-sync.M)*(state.mxPreview??ease('mx',+(state.mx==='M')))
   const trip=lens.set.getObjectByName('Lens release lever')
   const drive=tripAngle(-release.position.y)
   const alone=clamp((now-tripTime)/195)
   if(alone<1)busy=true
   if(trip)trip.rotation.z=Math.max(drive,tripAngle(releaseStroke*Math.sin(pi*alone)))
   lens.setting.rotation.z=(ease('speed',speeds.indexOf(state.speed))-speeds.indexOf(125))*(selected===80?speedPitch:silverDial.speed)
   const apertureIndex=ease('aperture',stops(state.lens).indexOf(state.aperture))
   lens.aperture.rotation.z=selected===80?-(apertureIndex-2)*irisPitch:irisPosition(2)-irisPosition(apertureIndex)
   const irisRadius=ease('opening',stops(state.lens)[0]/state.aperture,15)
   const elapsed=now-exposed
   // For sub-frame exposures, slow only the visible travel. The photo
   // and metadata always use the selected speed or measured B duration.
   const span=hold<75?32+Math.sqrt(hold/75)*43:hold
   const transit=Math.max(1,Math.min(span*.42,24))
   if(elapsed<span+transit&&Number.isFinite(span)||elapsed<transit)busy=true
   const shutterTravel=smooth(clamp(elapsed/transit))*smooth(clamp((span+transit-elapsed)/transit))
   lens.optics.drive(irisRadius,shutterTravel)
   if(hold===Infinity){
     if(press===exposed)release.position.y=-5.2
     if(trip)trip.rotation.z=tripAngle(releaseStroke)
   }
   return busy
 }
 // Reset only transient animation clocks when switching bodies. The spool
 // phase is reconstructed from frame and crank, including an aligned leader.
 function settle(state){
   feedStart=exchange=winding=press=tripTime=exposed=-Infinity
   hold=0;dragFrom=0;returning=state.crank===3
   from=to=[0,.19,.55,.81][state.crank||0]
   leadAngle=state.frame===0&&state.crank===1||state.frame===1&&state.crank===2?(alignTurns%1)*tau:0
   windFrame=Math.max(0,state.frame-1)
   windRotation=travelForFrame(state.crank===2?windFrame:Math.min(12,state.frame||0))
   animation.film=state.filmStep
   update(state,performance.now(),4)
 }
 return {body,update,react,settle,closeBulb,gg,cableSocket,flashSocket,panel,release,handle,pair,fixture,backMount,
   optics(mm){return lenses[mm].optics},
   get feedProgress(){return animation.film},
   get travelRadians(){return to===.55?(leadAngle+windRotation)%tau:windRotation},
   get pulse(){return Math.max(0,1-(performance.now()-exposed)/115)}}
}
