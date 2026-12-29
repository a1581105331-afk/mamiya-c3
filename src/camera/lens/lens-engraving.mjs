// Lettering on the two cells is deliberately clocked differently (IMG_4470,
// 4484, 4485). The owner's serial numbers are not included in the web model.
import {Dies,engraveDrum,engraveRing} from '../../materials/engraving.mjs'
import {indexAngle,speedPitch,irisPitch,speedBand,irisBand,syncBand,syncAngle} from './barrel-controls.mjs'
import {releaseSlot} from '../trip.mjs'
import {speeds,stops} from '../mechanics.mjs'

const ivory=0xefe6c8, vanilla=0xf3e7bd, chalk=0xf4eed6, pi=Math.PI
// Positions are the angles of individual punches, not a fixed amount of
// letter spacing. After centring the two circles in IMG_4470 the separate
// inscriptions agree to a few tenths of a degree with a 3.435 rad offset.
const inscriptions=[
 ['MAMIYA-SEKOR',[-.333,-.184,-.029,.085,.195,.314,.452,.589,.727,.861,.998,1.136],
  [1.803,1.674,1.803,.183,1.539,1.674,1.018,1.517,1.328,1.461,1.64,1.491]],
 ['1:2.8',[2.101,2.228,2.353,2.431,2.515],[.778,.328,1.241,.321,1.167]],
 ['f=80mm',[2.934,3.082,3.213,3.335,3.467,3.601],[1.156,1.241,1.167,1.11,1.657,1.657]]
]
export function blackNameRing(parent,metal,front,inner,viewing,outline){
 const die=new Dies()
 const r=viewing?19.018:18.683
 for(const [text,angles,widths] of inscriptions){
   const brand=text.startsWith('M')
   for(const [i,ch] of [...text].entries()){
     const a=angles[i]+(viewing?0:3.435)
     const h=brand?1.94:ch==='m'?2.002:1.876
     const weight=ch===':'||ch==='.'?1.78:brand?1.041:ch==='m'?1.312:1.435
     die.arc(ch,r,a,h,brand?vanilla:ivory,{width:widths[i],weight,style:'sekor'})
   }
 }
 engraveRing(parent,metal,die,outline,inner,front,(viewing?'Viewing':'Taking')+' · engraved name ring')
}
export function barrelOrigin(top,barrel){
 // Three engraved rows on the top of the barrel. Read from the finder.
 const print=new Dies()
 print.word('MADE IN JAPAN',0,3.19,1.48,ivory,{angle:pi,width:18.02,tracking:.422})
 print.word('LENS',0,.70,1.53,ivory,{angle:pi,width:6.67,tracking:.66})
 print.word('80',0,-2.09,2.62,vanilla,{angle:pi,width:3.84,tracking:.6})
 engraveDrum(top,barrel,print,20.86,6.195,9.916,'Lens barrel origin')
}
export function filterSize(filter,finish,lip){
 const {outer:r,back,front,segments}=lip
 const marks=new Dies().word('46mm',r*1.614,0,1.72,ivory,{angle:pi,width:6.58,tracking:.182,weight:1.68})
 return engraveDrum(filter,finish,marks,r,(front+back)/2,front-back,'Filter diameter',segments)
}
function radialNumeral(die,a,r,v,direction){
 const s=String(v),length=s.length
 const width=length===1?1.057:length===2?2.14:s.includes('.')?2.987:3.23
 die.word(s,r*a,0,2.073,ivory,{angle:direction*pi/2,width,tracking:.223,weight:1.78})
}
export function exposureBands(setting,aperture,bottom,barrel,lacquer,base){
 const speed=new Dies(),fstop=new Dies(),sync=new Dies()
 const rs=speedBand.r,ra=irisBand.r
 // The speed and iris drums are independent and share the red index.
 // Leave the fluted grip sectors unlettered.
 for(const [i,v] of speeds.entries()){
   const a=indexAngle+(i-speeds.indexOf(125))*speedPitch
   radialNumeral(speed,a,rs,v,1)
 }
 for(const [i,v] of stops(80).entries()){
   const a=indexAngle-(i-2)*irisPitch
   radialNumeral(fstop,a,ra,v,1)
   const x=a*ra
   const end=String(v).length>2?1.61:String(v).length===2?1.183:.726
   fstop.stroke([[x,end],[x,2.054]],.156,ivory)
 }
 for(const [mark,angle] of Object.entries(syncAngle))sync.word(mark,syncBand.r*angle,-.505,1.754,ivory,{angle:pi/2,width:1.43,weight:1.88})
 engraveDrum(setting,barrel,speed,rs,speedBand.z,speedBand.height,'Shutter speeds')
 engraveDrum(aperture,lacquer,fstop,ra,irisBand.z,irisBand.height,'Aperture graduations')
 engraveDrum(bottom,base,sync,syncBand.r,syncBand.z,syncBand.height,'Flash synchronisation',240,releaseSlot)
}
