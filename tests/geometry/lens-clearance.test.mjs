// Work on the production camera. Include the board behind the driver pins
// and the real shutter windows. Use the mesh rather than contact envelopes.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
const entry=String.raw`
import * as T from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {buildModel} from '../../src/camera/model.mjs'
import {CameraC3,stops,speeds} from '../../src/camera/mechanics.mjs'
import {tripAngle,releaseStroke} from '../../src/camera/trip.mjs'
import {irisPosition,irisIndex,speedPitch,irisPitch,indexAngle,syncAngle,silverDial} from '../../src/camera/lens/barrel-controls.mjs'

window.test=()=>{
 const m=buildModel(document.createElement('canvas')),s=new CameraC3()
 const rel=new T.Matrix4(),left=new T.Box3(),right=new T.Box3(),vec=new T.Vector3()
 const index=g=>g.boundsTree??(g.boundsTree=new MeshBVH(g,{indirect:true}))
 const shown=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true}
 let now=0,checks=0,poses=0,pins=0,labels=0,glass=0,minSeat=Infinity,title=''
 function advance(){m.update(s,now+=4100,4)}
 function hit(x,y){
   left.setFromPoints([x.a,x.b,x.c])
   right.setFromPoints([y.a,y.b,y.c])
   return left.intersectsBox(right)&&x.intersectsTriangle(y)
 }
 function reject(a,b){
   if(a===b||!a.box.intersectsBox(b.box))return
   checks++
   rel.copy(a.o.matrixWorld).invert().multiply(b.o.matrixWorld)
   if(index(a.g).bvhcast(index(b.g),rel,{intersectsTriangles:hit}))
      throw Error(title+' — '+a.name+' touches '+b.name)
 }
 const near=(a,b,text)=>{
    if(Math.abs(a-b)>.0001||!Number.isFinite(a+b))throw Error(title+' '+text+' '+a+' / '+b)
 }
 for(const mm of [80,105]){
   s.lens=mm
   advance();advance()
   const unit=m.pair.getObjectByName('Mamiya-Sekor '+mm+' mm lens-shutter assembly')
   const train=m.optics(mm),iris=train.iris,shutter=train.shutter
   if(!shown(unit))throw Error('Missing installed lens '+mm)
   const byName=n=>unit.getObjectByName(n)
   const moving=['Cocking lever '+mm,'Shutter speed ring '+mm,'Aperture ring '+mm,
     'M-X switch','Lens release lever'].map(byName)
   const [lever,speed,aperture,sync,trip]=moving
   if(moving.some(o=>!o))throw Error('Incomplete controls '+mm)
   const groups=new Set([...moving,iris.track,shutter.track,...iris.pivots,...shutter.pivots])
   const all=[],glassParts=[],pinsIn=[],movingParts=[]
   const syncPositions=mm===80?syncAngle:silverDial.sync
   function gather(o){
     if(!o.isMesh||!shown(o))return
     const g=o.geometry
     if(!g.boundingBox)g.computeBoundingBox()
     let parent=o
     while(parent&&!groups.has(parent))parent=parent.parent
     const name=o.name||o.parent.name+' #'+o.parent.children.indexOf(o)
     const a={o,g,box:new T.Box3(),name,parent}
     all.push(a)
     if(parent){
       movingParts.push(a)

     }
     if(o.userData.opticalGlass&&unit.getObjectById(o.id))glassParts.push(a)
     if(name.startsWith('Iris · driving pin'))pinsIn.push(a)
   }
   m.body.traverse(gather)
   const track=all.find(a=>a.name==='Iris · slotted cam ring')
   const board=all.find(a=>a.name==='Common lens and shutter board')
   if(pinsIn.length!==5||!track||!board)throw Error('Incomplete iris')
   function update(){
     m.body.updateMatrixWorld(true)
     for(const a of all)a.box.copy(a.g.boundingBox).applyMatrix4(a.o.matrixWorld)
   }
   update()
   title=mm+' glass'
   for(const a of glassParts){
     for(const b of all)reject(a,b)
     glass++
   }
   const apertures=stops(mm),speedZero=speeds.indexOf(125)
   for(let j=0;j<88;j++){
     const i=j%8,k=j%11
     s.speed=speeds[k];s.aperture=apertures[i]
     s.mxPreview=j%2
     advance()
     title=mm+' speed '+speeds[k]+' f/'+apertures[i]
     const datum=mm===80?indexAngle:silverDial.index
     near(datum+(k-speedZero)*(mm===80?speedPitch:silverDial.speed)-speed.rotation.z,datum,'speed readout')
     if(mm===80)near(indexAngle-(i-2)*irisPitch-aperture.rotation.z,indexAngle,'iris reference')
     else near(irisIndex(irisPosition(2)-aperture.rotation.z),i,'silver pointer')
     near(-sync.rotation.z,j%2?syncPositions.M:syncPositions.X,'sync timing')
     labels++
   }
   // Sweep continuous strokes as well as all marked speeds. Use different
   // phases to avoid testing the same pairs only at their end stops.
   const movingSet=new Set(movingParts)
   const held=all.filter(a=>!movingSet.has(a))
   for(let j=0;j<=120;j++){
     const t=j/120,phase=n=>Math.abs(1-Math.abs((n*t)%2-1))
     const apertureIndex=phase(3)*7,speedIndex=phase(5)*10
     Object.assign(s,{mxPreview:phase(7),cockPreview:t})
     advance()
     title=mm+' stroke '+j
     speed.rotation.z=(speedIndex-speedZero)*(mm===80?speedPitch:silverDial.speed)
     aperture.rotation.z=mm===80?-(apertureIndex-2)*irisPitch:irisPosition(2)-irisPosition(apertureIndex)
     trip.rotation.z=tripAngle(phase(4)*releaseStroke)
     train.drive(1-(1-apertures[0]/32)*t,phase(1))
     update()
     for(const a of movingParts){
       for(const b of held)reject(a,b)
     }
     for(const [k,a] of movingParts.entries())for(let i=k+1;i<movingParts.length;i++){
       const b=movingParts[i]
       if(a.parent!==b.parent)reject(a,b)
     }
     for(const [i,a] of pinsIn.entries()){
       // The pin centre stays inside its own rotated radial slot. Its
       // bottom must engage the plate without projecting into the board.
       vec.set(0,0,0).applyMatrix4(a.o.matrixWorld)
       iris.track.worldToLocal(vec)
       const u=i*Math.PI*.4
       const along=vec.x*Math.cos(u)+vec.y*Math.sin(u)
       near(vec.y*Math.cos(u)-vec.x*Math.sin(u),11.9,'cam offset')
       if(Math.abs(along-9.47)>4.052)throw Error(title+' pin left slot '+along)
       const seat=a.box.min.z-board.box.max.z
       if(seat<.012||track.box.max.z-a.box.min.z<.28)throw Error(title+' pin depth '+seat)
       minSeat=Math.min(minSeat,seat)
       pins++
     }
     poses++
   }
 }
 return {poses,checks,pins,labels,glass,minSeat:+minSeat.toFixed(3)}
}
`
const {outputFiles}=await build({stdin:{contents:entry,resolveDir:import.meta.dirname},bundle:true,write:false})
const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'})
try{
 const pg=await b.newPage()
 await pg.addScriptTag({content:outputFiles[0].text})
 console.log('Both shutters, five followers, glass, engraving index and control sweeps passed',await pg.evaluate(()=>window.test()))
}finally{await b.close()}
