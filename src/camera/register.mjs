// Mechanical indication at the side windows. A single index wheel carries
// all numbers and the fixed housing masks the remainder of the wheel.
// Carrier geometry behind the visible parts is a reconstruction.
import * as T from 'three'
import {Dies,printRelief,engravePlate} from '../materials/engraving.mjs'
import {millFinish} from '../render/lighting.mjs'
import {asaValues} from './mechanics.mjs'

const tau=2*Math.PI, pitch=tau/14
const axisX=12.47,axisY=32, engraverRadius=23-axisX
const gilt=0xf8ecd3
function round(path,x,y,a,b,r){
  path.moveTo(x+a-r,y+b);path.lineTo(x-a+r,y+b)
  path.quadraticCurveTo(x-a,y+b,x-a,y+b-r);path.lineTo(x-a,y-b+r)
  path.quadraticCurveTo(x-a,y-b,x-a+r,y-b);path.lineTo(x+a-r,y-b)
  path.quadraticCurveTo(x+a,y-b,x+a,y-b+r);path.lineTo(x+a,y+b-r)
  path.quadraticCurveTo(x+a,y+b,x+a-r,y+b);path.closePath()
  return path
}
export function cutRegisterSeat(shape,z){
  if(z<-1)return
  const cut=new T.Path()
  // The outer casting has a circular bearing well. The hide and the
  // stamped mask are drilled only where the stationary window fits.
  if(z<0)cut.absarc(axisX,axisY,13.5,0,tau,true)
  else round(cut,23,32,2.99,2.64,.31)
  shape.holes.push(cut)
}
export function frameRegister(side,tools){
  const {group,shape,mat,rolledPlate,disk,ring,dark,nickel}=tools
  const mount=group(side,23,32,3.03)
  mount.name='Frame counter'
  const brass=millFinish(mat(0xba955f,.7,.331),'contact')
  const bezel=round(new T.Shape(),0,0,4.04,3.54,.46)
  bezel.holes.push(round(new T.Path(),0,0,2.55,2.09,.18))
  rolledPlate(mount,brass,bezel,.033,.569,.27).name='Counter · brass bezel'
  const throat=round(new T.Shape(),0,0,2.775,2.47,.32)
  throat.holes.push(round(new T.Path(),0,0,2.272,1.852,.19))
  rolledPlate(mount,nickel,throat,-1.07,1.36,.058).name='Counter · window lining'
  const axis=group(side,axisX,axisY,0)
  disk(axis,dark,0,0,.15,13.045,.25)
  disk(axis,nickel,0,0,.82,1.7,1.1)
  const wheel=group(axis)
  wheel.name='Frame counter · indexed wheel'
  const disc=new T.Shape()
  disc.absarc(0,0,12.94,0,tau)
  const hole=new T.Path()
  hole.absarc(0,0,1.788,0,tau,true)
  disc.holes.push(hole)
  const porcelain=millFinish(mat(0xe4dac2,.125,.456),'enamel')
  rolledPlate(wheel,porcelain,disc,1.12,.476,.042).name='Ivory frame counter drum'
  ring(wheel,brass,0,0,1.43,12.986,.066)
  const d=new Dies()
  for(let i=0;i<14;i++){
    const a=i*pitch
    d.word(i===13?'–':i,Math.cos(a)*engraverRadius,Math.sin(a)*engraverRadius,
      2.53,0x8d341d,{angle:a,weight:1.7,tracking:.17,aspect:.774})
  }
  printRelief(wheel,d,1.638,'Frame counter · figures',.03)
  return wheel
}
export function modeScale(selector,tools){
 const {enamel}=tools
 const s=new T.Shape()
 s.absarc(0,0,7.73,-Math.PI/2,Math.PI/2)
 // The crescent on the left clears the circular crank housing.
 for(let i=0;i<=24;i++){
   const y=7.73-15.46*i/24
   s.lineTo(-23.26+Math.sqrt(16.33**2-(y-1)**2),y)
 }
 s.closePath()
 const d=new Dies()
 d.word('SHEET or',-3.48,6.016,1.406,gilt,{tracking:.196,width:7.12,weight:2.38})
 d.arc('Multi-exp.',6.344,.804,1.376,gilt,{tracking:.195,width:8.97,weight:2.15})
 d.word('ROLL FILM',-3.014,-6.07,1.328,gilt,{tracking:.163,width:8.746,weight:2.21})
 for(const y of [-4,4])d.dot(-4,y,.445,gilt)
 engravePlate(selector,s,enamel,d,.91,.705,.114,'Film mode legend',{depth:.064,recess:.017})
}
export function filmRegister(selector,tools){
 const {group,mat,ring,ridge,disk,black,chrome}=tools
 const face=new T.Shape()
 face.absarc(0,0,16.44,0,tau)
 // Top and bottom edges follow the ASA wheel, with two radial sides.
 const window=new T.Path()
 window.absarc(0,0,16.04,Math.PI/2-.172,Math.PI/2+.172)
 window.absarc(0,0,13.246,Math.PI/2+.172,Math.PI/2-.172,true)
 window.closePath()
 face.holes.push(window)
 const d=new Dies()
 d.arc('ASA',14.34,-.54,1.94,gilt,{tracking:1.085,width:6.9})
 d.arc('FILM',14.34,.59,1.89,gilt,{tracking:.908,width:8.53})
 d.arc('UNLOCK',14.23,Math.PI+.855,1.774,gilt,{reverse:true,tracking:.913,width:13.91})
 d.arc('LOCK',14.23,Math.PI-.86,1.79,gilt,{reverse:true,tracking:.969,width:9.01})
 const wheel=group(selector,0,0,0,'asa')
 wheel.name='Film speed reminder'
 ridge(wheel,chrome,0,0,.51,17.1,.992,106,.24)
 disk(wheel,mat(0xdecda9,.11,.461),0,0,1.059,16.5,.084).name='ASA reminder window'
 const marking=new Dies()
 for(const [i,val] of asaValues.entries()){
   marking.arc(String(val),14.63,(i-2)*tau/asaValues.length,1.984,0x241e18,
     {tracking:.21,aspect:.847,weight:1.86})
 }
 printRelief(wheel,marking,1.101,'ASA values',.026)
 engravePlate(selector,face,black,d,1.475,.153,.071,'ASA and lens lock',{depth:.077,recess:.019,steps:84})
 ring(selector,chrome,0,0,1.16,16.655,.204)
 return wheel
}
export function turnRegister(wheel,frame){
 wheel.rotation.z=-frame*pitch
}
export function asaAngle(value){return (asaValues.indexOf(value)-2)*tau/asaValues.length}

// The centre runs on its own shaft inside the ASA reminder. IMG_4500
// shows parallel draw marks across a flat top and a recessed red index.
export function lockKnob(dial,{group,shape,mat,ring,ridge,chrome}){
 const axis=group(dial)
 axis.rotation.z=-.36
 ridge(axis,chrome,0,0,3.21,11.7,3.46,73,.52)
 const profile=[[0,4.886],[10.91,4.886],[10.81,5.036],[10.58,5.172],
   [10.47,5.211],[10.237,5.218],[10.107,5.172],[10.077,5.037],[10.077,4.97],[0,4.97]]
 const crown=new T.LatheGeometry(profile.map(v=>new T.Vector2(...v)),144).rotateX(Math.PI/2)
 shape(axis,crown,millFinish(mat(0xcac9c6,.91,.247),'turned')).name='Lock dial · nickel bezel'
 ring(axis,chrome,0,0,5.088,10.026,.061)
 const face=new T.Shape()
 face.absarc(0,0,9.849,0,tau)
 const die=new Dies()
 die.polygon([[9.345,-2.464],[5.923,-2.655],[6.503,-.337]],0xc72911)
 const brushed=millFinish(mat(0xd0cfca,.82,.357),'brushed')
 engravePlate(axis,face,brushed,die,5.182,.075,.067,'Lock dial · pointer',{depth:.101,recess:.044,steps:80})
}
