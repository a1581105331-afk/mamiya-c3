// The front-reading Mamiya-Sekor 105/3.5 (silver Seikosha-S).
// Reference views and scope of the reconstruction in 结构核对.md.
// Coordinates in the common lens-board frame, independent of focus.
import * as T from 'three'
import {opticalPitch} from '../dimensions.mjs'
import {stops,speeds} from '../mechanics.mjs'
import {screwThread,silverFilterThread} from '../threads.mjs'
import {shutterSkirt,lensTrip,releaseSlot} from '../trip.mjs'
import {millFinish} from '../../render/lighting.mjs'
import {slottedHead} from '../scale.mjs'
import {Dies,engraveCone,engraveDrum} from '../../materials/engraving.mjs'
import {silverDial,irisPosition} from './barrel-controls.mjs'

const pi=Math.PI,tau=2*pi
const bright=0xfff2d7,ink=0x16151a
const land=(ri,zi,ro,zo)=>({r:(ri+ro)/2,z:(zi+zo)/2,width:Math.hypot(ro-ri,zo-zi),beta:Math.atan2(zo-zi,ro-ri)})
const speedFace=land(23.694,12.679,26.414,10.969)
const fixedFace=land(20.844,14.585,23.583,12.793)
const nameFace=land(16.436,29.883,19.772,31.414)
const screwSeat=({group,shape,disk,dark},metal)=>({T,group,shape,disk,dark,mat:()=>metal,pi})

// Both sets of opposed cuts have real sloping facets. Between them a
// small uncut flat is left on the outside diameter of each knurled ring.
// Rows stagger by half a tooth. The two end rows return to the blank.
let knurl
function checkering(){
  if(knurl)return knurl
  const positions=[],facets=[]
  const count=156,bands=8,step=tau/count
  const a=29.308,b=32.815,d=(b-a)/bands
  const corners=[[1,0],[0,1],[-1,0],[0,-1]]
  for(let j=0;j<=bands;j++)for(let i=0;i<count;i++){
    const base=i+.5*(j%2)
    const vertex=(x,y,t)=>{
      const u=(base+x*.5)*step
      const r=20.815+t*.185
      return [r*Math.cos(u),r*Math.sin(u),a+(j+y)*d]
    }
    function polygon(...pts){
      const start=positions.length/3
      for(const p of pts)positions.push(...p)
      for(let k=2;k<pts.length;k++)facets.push(start,start+k-1,start+k)
    }
    const at=step=>corners.map(([x,y])=>vertex(x*step,y*step,1-step))
    if(j===0||j===bands){
      const sign=j?1:-1
      const [u,v]=[vertex(-sign,0,0),vertex(sign,0,0)]
      polygon(u,vertex(0,-sign,0),v)
      continue
    }
    const foot=at(1)
    const head=corners.map(([x,y])=>vertex(x*.255,y*.255,1))
    for(let k=0;k<4;k++)polygon(foot[k],foot[(k+1)%4],head[(k+1)%4],head[k])
    polygon(...head)
  }
  knurl=new T.BufferGeometry()
  knurl.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  knurl.setIndex(facets)
  knurl.computeVertexNormals()
  return knurl
}

// The 42 mm OD ring surrounds a 40.5 mm filter seat. Leave radial
// clearance for the 105's convex front vertex below the filter thread.
function cell(root,top,t,m){
  const {shape,turned,chrome}=t
  const side=top?'Viewing':'Taking'
  const f=silverFilterThread
  const inner=top?18.712:16.117
  const start=top?21.443:14.761
  turned(root,m.turn,[[20.456,start],[20.656,start+.152],[20.709,start+.331],
    [20.709,28.585],[20.674,28.657],[20.585,28.726],[20.578,28.842],
    [20.78,28.942],[20.831,29.086],[20.825,29.25],[20.815,29.308],
    [20.612,29.308],[20.612,31.375],[20.25,31.375],[20.03,31.419],[19.823,31.419],
    [19.812,30.971],[inner,29.488],[inner,start],[20.456,start]]).name=side+' 105 · filter barrel'
  shape(root,checkering(),m.crown).name=side+' 105 · diamond knurl'
  turned(root,chrome,[[20.815,32.815],[20.838,32.979],[20.81,33.103],[20.743,33.19],[20.607,33.23],
    [20.396,33.23],[20.289,33.147],[20.25,f.to]]).name=side+' 105 · front lip'
  shape(root,screwThread(f),m.cut).name=side+' 105 · M40.5 × 0.5 internal thread'
  turned(root,m.cut,[[20.25,f.from],[20.179,31.527],[20.078,31.502],[19.837,31.494],[19.765,31.413],
    [19.772,31.33],[20.24,31.423],[20.25,f.from]]).name=side+' 105 · thread relief'
  if(!top){
    const profile=[[16.113,25.011],[16.113,29.457],[19.82,30.969],[19.82,31.299],[16.41,29.684],
      [16.31,29.63]]
    for(let i=0;i<6;i++){
      const z=29.62-i*.467
      profile.push([16.254,z],[16.276,z-.112],[16.063,z-.398])
    }
    profile.push([15.741,26.771],[15.62,26.713],[15.846,26.655],[16.064,26.622],[16.064,25.011],[16.113,25.011])
    turned(root,m.shade,profile).name='Taking 105 · recessed front cell'
  }else{
    turned(root,m.shade,[[18.692,28.88],[18.692,29.519],[19.819,30.963],[19.819,31.294],
      [16.374,29.685],[16.255,29.632],[18.673,29.632],[18.673,28.88],[18.692,28.88]]).name='Viewing 105 · inner shoulder'
  }
  turned(root,m.shade,[[16.484,29.667],[16.443,29.883],[16.319,29.844],
    [16.253,29.742],[16.25,29.646],[16.43,29.646],[16.484,29.667]]).name=side+' 105 · blackened retaining lip'
  const die=new Dies(),r=nameFace.r
  // The two legends have independent clocking. The owner's identifying
  // serial and removable inspection decals are deliberately omitted.
  die.word('MAMIYA-SEKOR',r*(top?.265:-.854),.085,1.93,bright,{tracking:.586,width:28.53,weight:1.68})
  die.word('1:3.5',r*(top?2.521:1.843),.056,1.897,bright,{tracking:.556,width:10.57})
  die.word('f = 105mm',r*(top?-2.561:2.637),.076,1.866,bright,{tracking:.379,width:16.056})
  engraveCone(root,m.shade,die,nameFace,side+' 105 · recessed conical name ring')
}

function scales(p,setting,t,m){
  const {group,turned}=t
  const fixed=group(p,0,0,0,'aperture')
  fixed.name='105 · stationary diaphragm scale'
  // Put the seam of the unwrapped cone at twelve, away from both the
  // lettering and the triangle. The aperture pointer lives on the outside.
  fixed.rotation.z=pi
  const iris=new Dies()
  const x=a=>fixedFace.r*(a>0?a-pi:a+pi)
  for(const [i,v] of stops(105).entries()){
    const s=String(v),u=x(irisPosition(i)),digits=s.length
    iris.word(s,u,-.401,1.798,ink,{angle:pi,width:digits===3?2.315:digits===2?1.757:.794,tracking:.128,weight:1.49})
    iris.stroke([[u,.711],[u,1.475]],.143,ink)
  }
  const u=x(silverDial.index)
  iris.stroke([[u,1.286],[u-.808,-.78],[u+.808,-.78]],.236,ink,true)
  iris.word('SEIKOSHA-S',0,-.022,1.739,ink,{angle:pi,tracking:.529,width:19.201,weight:1.393})
  engraveCone(fixed,m.face,iris,fixedFace,'105 · fixed iris scale and speed index',.091,.026)
  for(const [i,angle] of [irisPosition(0)-.101,irisPosition(7)+.255].entries()){
    const axis=group(p)
    axis.rotation.z=-angle
    const base=group(axis,0,fixedFace.r,fixedFace.z+.036)
    base.rotation.x=fixedFace.beta
    slottedHead(base,0,0,0,.823,i?-.62:.725,screwSeat(t,m.screw))
    base.name='105 · scale fastener'
  }
  turned(p,m.turn,[[23.455,10.658],[23.568,10.881],[23.585,11.698],[23.581,12.791],
    [20.84,14.443],[20.84,14.578],[20.774,14.616],[20.667,14.596],
    [20.521,14.548],[20.401,14.547],[20.37,14.423],
    [16.177,14.423],[16.177,10.658],[23.455,10.658]]).name='105 · fixed scale backing'
  const speed=new Dies()
  for(const [i,v] of speeds.entries()){
    const u=speedFace.r*(silverDial.index+(i-speeds.indexOf(125))*silverDial.speed)
    const s=String(v),w=s.length>2?2.961:s.length===2?1.936:.893
    const jog=v===500?.446:v===250?.112:0
    speed.word(s,u+jog,.398,1.792,ink,{angle:pi,width:w,tracking:.151,weight:1.643})
    const line=[[u,-1.491],[u,-.866]]
    if(jog)line.push([u+jog,-.866])
    speed.stroke(line,.143,ink)
  }
  engraveCone(setting,m.bright,speed,speedFace,'105 · rotating speed scale',.088,.024)
  turned(setting,m.turn,[[26.284,9.024],[26.453,9.105],[26.467,9.21],[26.447,9.263],
    [26.447,10.634],[26.502,10.669],[26.499,10.842],[26.409,10.964],
    [26.211,10.893],[23.853,12.346],[23.733,12.42],[23.696,12.669],[23.667,12.615],[23.668,9.04],[26.284,9.024]]).name='105 · speed ring shoulder'
  t.flutes(setting,m.cut,26.765,9.952,1.339,191,.297).name='105 · speed milling'
}

// A narrow strap wraps over the outer moving drum and finishes in a
// pointed end at the stationary f-number scale. The narrow waist faces
// the speed-ring knurl. Its full stroke stays on the crank side.
function pointer(aperture,t,m){
  const {group,turned,rolledPlate}=t
  turned(aperture,m.turn,[[26.034,5.179],[26.466,5.179],[26.56,5.264],[26.56,5.906],
    [26.49,5.987],[26.001,5.987],[26.001,5.179],[26.034,5.179]]).name='105 · aperture carrier'
  const vane=group(aperture)
  vane.rotation.z=-irisPosition(2)
  vane.name='105 · folded iris index'
  // Cross-section along Z and radius, bent up over the bevel.
  const section=new T.Shape()
  section.moveTo(5.349,26.643)
  section.lineTo(5.349,27.426)
  section.quadraticCurveTo(5.349,27.798,5.754,27.798)
  section.lineTo(10.68,27.798)
  section.quadraticCurveTo(11.058,27.8,11.299,27.379)
  section.lineTo(12.543,25.501)
  section.lineTo(13.384,23.825)
  section.lineTo(13.098,23.797)
  section.lineTo(12.162,25.35)
  section.lineTo(10.922,27.246)
  section.quadraticCurveTo(10.841,27.393,10.692,27.395)
  section.lineTo(5.914,27.395)
  section.lineTo(5.914,26.643)
  section.closePath()
  const hand=rolledPlate(vane,m.bright,section,0,1.838,.064)
  hand.name='105 · tapered indicator'
  const pos=hand.geometry.attributes.position
  for(let i=0;i<pos.count;i++){
    const z=pos.getX(i),r=pos.getY(i),u=pos.getZ(i)-.919
    const taper=z<11?1:Math.min(1,Math.max(.039,(r-23.742)/1.577))
    pos.setXYZ(i,-u*taper,r,z)
  }
  pos.needsUpdate=true
  hand.geometry.computeVertexNormals()
  const screw=group(vane,0,27.825,6.681)
  screw.rotation.x=-pi/2
  slottedHead(screw,0,0,0,.681,.849,screwSeat(t,m.screw))
}

function shutter(p,t,m){
  const {shape,turned,group,rolledPlate}=t
  const skirt=group(p,0,0,1.5)
  shutterSkirt(skirt,m.body,false,shape,turned)
  const sync=new Dies()
  const r=27.127
  for(const [key,a] of Object.entries(silverDial.sync))
    sync.word(key,r*a,.193,1.87,bright,{angle:pi/2,width:1.519,weight:1.953})
  engraveDrum(skirt,m.body,sync,r,1.2,2.391,'105 · flash timing scale',240,releaseSlot)
  turned(p,m.body,[[25.714,3.931],[25.717,4.94],[25.795,5.008],[25.806,6.163],
    [26.662,6.163],[26.76,6.298],[26.76,7.568],[26.673,7.69],
    [23.553,7.69],[23.553,10.593],[16.177,10.593],[16.177,4.637],[24.251,4.637],
    [24.251,3.931],[25.714,3.931]]).name='105 · Seikosha casing'
  // Open sector in the black casing at the base of the winding roller.
  const profile=[[26.749,7.734],[26.821,7.857],[26.821,8.77],[26.724,8.914],[25.635,8.914],[25.635,7.734],[26.749,7.734]]
  const wall=new T.LatheGeometry(profile.map(v=>new T.Vector2(...v)),168,pi-1.175,tau-1.036).rotateX(pi/2)
  shape(p,wall,m.body).name='105 · cocking slot'
  for(const [a,sign] of [[1.175,1],[2.211,-1]]){
    const end=new T.Shape(profile.map(([x,y])=>new T.Vector2(x,y)))
    const cap=new T.ShapeGeometry(end)
    const v=cap.attributes.position
    for(let k=0;k<v.count;k++)v.setXYZ(k,v.getX(k)*Math.sin(a),v.getX(k)*Math.cos(a),v.getY(k))
    if(sign<0)for(let i=0;i<cap.index.count;i+=3){
      const j=cap.index.array[i];cap.index.array[i]=cap.index.array[i+2];cap.index.array[i+2]=j
    }
    cap.computeVertexNormals()
    shape(p,cap,m.body).name='105 · cocking slot stop'
  }
  const handle=group(p,0,0,0,'mx')
  handle.name='M-X switch'
  const arc=(x,r)=>new T.Vector2(r*Math.sin(x/27),r*Math.cos(x/27))
  const edge=[[-4.971,26.067],[-4.971,27.477]]
  for(let i=0;i<7;i++){
    const x=-4.872+i*.687
    edge.push([x,27.637],[x+.201,27.941],[x+.41,27.941],[x+.63,27.637])
  }
  edge.push([1.061,27.529],[1.061,26.131],[1.012,25.988])
  for(let x=.72;x>-4.834;x-=.41)edge.push([x,25.962])
  const block=new T.Shape(edge.map(([x,y])=>arc(x,y)))
  block.closePath()
  rolledPlate(handle,m.cut,block,4.147,.707,.074).name='105 · M-X finger rest'
  const collar=group(handle,0,27.531,4.052)
  collar.rotation.x=-pi/2
  const nose=new T.Shape([[-.91,.041],[.88,.041],[.801,.301],[.012,.646],[-.841,.302]].map(v=>new T.Vector2(...v)))
  nose.closePath()
  rolledPlate(collar,m.bright,nose,-.201,.371,.05).name='105 · synchro pointer'
}

function roller(cock,t,m){
  const {turned,ridge,rolledPlate}=t
  const centre=28.791
  const outer=25.362
  const a=Math.asin(1.51/outer)
  const shell=new T.Shape()
  shell.absarc(0,0,outer,a,tau-a)
  shell.lineTo(centre,-1.51)
  shell.absarc(centre,0,1.51,-pi/2,pi/2)
  shell.lineTo(outer*Math.cos(a),1.51)
  shell.closePath()
  shell.holes.push(new T.Path().absarc(0,0,24.291,0,tau,true))
  rolledPlate(cock,m.turn,shell,7.928,.788,.088).name='105 · cocking carrier and tongue'
  turned(cock,m.turn,[[0,8.819],[1.284,8.819],[1.405,8.928],[1.405,10.875],[1.587,11.147],
    [1.662,11.233],[1.7,11.696],[1.852,11.776],[2.61,11.936],[2.712,12.049],
    [2.721,12.21],[0,12.21],[0,8.819]]).position.x=centre
  ridge(cock,m.cut,centre,0,13.933,3.024,3.437,39,.189).name='105 · cocking roller'
  const cap=turned(cock,m.crown,[[0,15.677],[2.689,15.677],[2.742,15.737],[2.747,15.867],
    [2.653,15.981],[2.543,16.007],[2.408,15.982],[2.338,15.902],[2.255,15.876],
    [1.898,15.859],[0,15.849],[0,15.677]])
  cap.name='105 · roller end cap'
  cap.position.x=centre
}

export function silverSekor(set,setting,aperture,cock,t){
  const {group,turned,mat,rolledPlate}=t
  const metal=(c,m,r,finish='turned')=>millFinish(mat(c,m,r),finish)
  const m={
    body:metal(0x252529,.475,.356,'enamel'),
    shade:metal(0x16161b,.58,.322),
    face:metal(0xb9b5af,.844,.359),
    turn:metal(0xbebcb8,.862,.283),
    bright:metal(0xd1cfc8,.879,.319),
    crown:metal(0xc1bfba,.883,.367,'grain'),
    cut:metal(0xd5d4d1,.923,.263,'chrome'),
    screw:metal(0xc2b8a1,.918,.256)
  }
  const top=group(set,0,opticalPitch-16,0,'finder')
  const bottom=group(set,0,-16,0,'aperture')
  top.name='Viewing lens 105'
  bottom.name='Taking lens 105'
  setting.position.y=aperture.position.y=-16
  setting.userData.action='speed'
  aperture.userData.action='aperture'
  turned(top,m.body,[[20.273,1.62],[20.707,1.802],[20.985,2.182],[21.025,2.575],
    [21.025,3.892],[20.91,4.072],[20.04,4.138],[19.949,4.269],
    [19.949,20.925],[20.145,21.056],[20.155,21.384],[18.718,21.384],
    [18.718,8.762],[13.618,8.762],[13.618,1.62],[20.273,1.62]]).name='105 · viewing barrel'
  turned(bottom,m.shade,[[16.132,14.451],[20.555,14.451],[20.68,14.739],[16.132,14.739],[16.132,14.451]]).name='105 · front cell seal'
  cell(top,true,t,m)
  cell(bottom,false,t,m)
  scales(bottom,setting,t,m)
  shutter(bottom,t,m)
  pointer(aperture,t,m)
  roller(cock,t,m)
  lensTrip(set,105,group,mat,rolledPlate)
  return {set,cock,setting,aperture}
}
