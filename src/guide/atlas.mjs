import {wheelOuter,wheelY,wheelZ,cheekZ,sideX,railX,parkedStandard,axleZ,hoodZ} from '../camera/dimensions.mjs'
import {socketZ,backAxis} from '../camera/back/back-mount.mjs'
import {feed} from '../camera/transport/stock.mjs'
import {parts} from './parts.mjs'

// Model coordinates in mm. Each line contains the callout position, orbit,
// and field height for one numbered entry of the original C3 manual.
const views=[
 [-wheelOuter,wheelY,wheelZ,-1.04,.06,108],[-54,-14,-25,-1.78,.22,114],
 [-railX-10,-3.6,parkedStandard-5,-1.23,.07,108],[-sideX-4.5,32,cheekZ+23,-1.38,.05,82],
 [-sideX-6,2,cheekZ+23,-1.46,.07,84],[-railX-6.5,71,parkedStandard-6,-.79,.88,96],
 [-29,119,hoodZ+40,-.43,.24,128],[0,115,hoodZ+38,.02,.01,104],
 [0,141,hoodZ+12,-2.85,.88,109],[28,121.6,hoodZ+43.5,.91,.21,88],
 [0,74,hoodZ-41,3.14,.28,100],[0,48.32,-56.46,3.14,.02,93],
 [0,-13.96,-54.81,3.14,.02,94],[0,-53,-37,3.14,.02,130],
 [sideX+8.95,-53,axleZ,2.19,.02,114],[0,38,-34,3.14,.02,130],
 [sideX+8.95,38,axleZ,2.19,.02,114],[feed.dotX,feed.red,-47.7,3.14,.02,136],
 [25.3,5.6,parkedStandard+12,.65,.12,98],[24.21,2.35,parkedStandard+4,.99,.13,77],
 [21.885,59.90,parkedStandard+7.87,.85,.41,42],[sideX+8.3,9,cheekZ+11.87,1.32,.1,111],
 [sideX+7,44,cheekZ-1.65,1.62,.09,100],[railX+8.8,64.89,parkedStandard-3.05,1.22,.085,64],
 [railX+2.4,-9,64,1.53,.02,112],[railX+2.4,-37.6,59,1.535,-.02,108],
 [sideX+5,23,cheekZ+11.87,1.57,.05,84],[sideX+8,38,cheekZ+25,1.12,.2,99],
 [-sideX-7,67,cheekZ+14,-1.67,.49,91],[0,-71.94,socketZ,.001,-1.565,133],
 [-12.19,backAxis.y-.39,backAxis.z+4.71,.001,-1.439,81]
]
export function entry(id){
 const [x,y,z,yaw,pitch,span]=views[id-1]
 // IMG_4502/4503 show the empty core still in the lower chamber.
 // Show the threaded leader only when identifying the pair of start dots.
 const open=id>=14&&id<=18
 const aligned=id===18
 return {...parts[id-1],x,y,z,yaw,pitch,span,pose:{
   lens:80,speed:125,aperture:5.6,frame:0,cocked:false,crank:0,mode:'roll',
   unlocked:false,hood:id>=7&&id<=10,magnified:id===9||id===8,focus:id===25||id===26?1:0,
   latchUnlocked:open||id===12,doorOpen:open,loaded:!open||aligned,filmStep:aligned?4:0,
   sport:id===8,redWindow:id===13,
   cable:false,flash:false,mx:'X'
 }}
}
export function atlasControls(select){
 const el=s=>document.querySelector(s)
 const list=el('#partList')
 const labels=['机身与操作','取景装置','后盖与片仓','镜头与附件']
 const boundaries=[1,7,12,19]
 let region
 for(const p of parts){
   if(boundaries.includes(p.id)){
     region=document.createElement('optgroup')
     region.label=labels[boundaries.indexOf(p.id)]
     list.appendChild(region)
   }
   region.append(new Option(String(p.id).padStart(2,'0')+'   '+p.name,p.id))
 }
 list.onchange=()=>select(+list.value)
 el('#previousPart').onclick=()=>select(+list.value===1?31:+list.value-1)
 el('#nextPart').onclick=()=>select(+list.value===31?1:+list.value+1)
 return p=>{
   list.value=String(p.id)
   el('#partPin').textContent=String(p.id).padStart(2,'0')
   el('#partProgress').textContent=String(p.id).padStart(2,'0')+'   /   31'
   el('#structure').textContent=p.structure
   el('#operation').textContent=p.use
   el('#sourcePage').textContent='C3 原版手册 · 第 '+p.pages+' 页 ↗'
   el('#sourcePage').href='https://www.cameramanuals.org/mamiya_pdf/mamiya_c3.pdf#page='+(parseInt(p.pages,10)+2)
 }
}
