// C3 instructions pp.14–15, Fig.13. The screen carrier, the two side studs
// and the threaded clamp belong to the body. The keyed rim lifts off with
// the folded viewer. Working profiles fitted to IMG_4486–88, 4500–01.
import * as T from 'three'
import {hoodZ,hoodDatum,glassHeight} from '../dimensions.mjs'
import {millFinish} from '../../render/lighting.mjs'
import {screwThread} from '../threads.mjs'
const half=Math.PI/2,tau=4*half,front=27.93,pinZ=24.09,pinY=65.17
const screwY=63.28
const clamp=x=>Math.max(0,Math.min(1,x))
const ramp=x=>clamp(x)**2*(3-2*clamp(x))
export function finderMount(body,root,deck,finish,japanned,tools){
 const {shape,group,disk,ring,ridge,mat,box,black,chrome,satin,silver,nickel,dark,screw}=tools
 const base=group(body,0,hoodDatum,hoodZ+8)
 base.name='Finder · fixed bed'
 root.name='Folding hood assembly'
 const brass=millFinish(mat(0xb59a68,.83,.293),'contact')
 const alloy=millFinish(mat(0xb4aca1,.88,.33),'cast')
 function extrude(parent,outline,metal,depth,b,x,y,z,name){
   const g=new T.ExtrudeGeometry(outline,{depth,bevelThickness:b,bevelSize:b,
     bevelSegments:3,curveSegments:12})
   const o=shape(parent,g,metal,x,y,z)
   o.name=name
   return o
 }
 // Frame supported on the casting. The body retains the optical surface
 // and its stepped surround when a different hood is fitted.
 const level=glassHeight-hoodDatum
 // Set the mating planes explicitly. Four narrow lands carry the
 // ground glass. Only the upper lip of the bezel overlaps its face.
 function ledge(material,w,h,lo,hi,opening,r,name){
   deck(base,material,w,h,hi-lo,(lo+hi)/2-hoodDatum,-8,opening,r).name=name
 }
 ledge(black,73.42,69.41,66.471,68.032,53.31,.274,'Finder · lower flange')
 ledge(nickel,69.83,58.09,68.039,68.197,52,.051,'Finder · seat shim')
 ledge(japanned,60.04,56.56,68.205,glassHeight-1.278,52.33,.287,'Ground glass well')
 ledge(black,60,56.52,glassHeight-1.269,glassHeight+.012,54.374,.121,'Screen · retainer')
 ledge(nickel,55.71,55.29,glassHeight+.019,glassHeight+.25,52.44,.061,'Screen · bright edge')
 for(const side of [-1,1]){
   const x=side*28.937
   for(const z of [-32.4,16.4]) {
     const lug=group(base,x,level+.105,z)
     lug.rotation.x=-half
     screw(lug,0,0,0,.83,nickel)
   }
 }
 const frame=group(root,0,0,0,'hood')
 frame.name='Finder · detachable rim'
 // The two open-ended slots are continuous with the rim. No solid plate
 // closes either notch. U is measured back from the front of the camera.
 const u=front-pinZ
 for(const side of [-1,1]){
   const wall=new T.Shape()
   wall.moveTo(.2,71.32)
   wall.lineTo(.2,67.77)
   wall.quadraticCurveTo(.2,67.31,.75,67.215)
   wall.lineTo(u,66.92)
   wall.absarc(u,pinY,1.75,half,-half,true)
   wall.lineTo(.2,63.16)
   wall.lineTo(.2,61.43)
   wall.lineTo(5.35,60.689)
   wall.lineTo(70.99,60.689)
   wall.lineTo(71.43,61.16)
   wall.lineTo(71.43,71.164)
   wall.lineTo(70.73,71.32)
   wall.closePath()
   const sideWall=extrude(frame,wall,finish,1.43,.163,side>0?36.697:-38.127,0,front,'Hood · open side notch')
   sideWall.rotation.y=half
   // Folded seating arm and a lapped transverse rivet, both body-fixed.
   const holder=group(base,side*36.06,pinY,pinZ)
   holder.name='Finder · locating pin'
   holder.rotation.y=side*half
   const bracket=new T.Shape()
   bracket.moveTo(-2.44,-4.91);bracket.lineTo(2.57,-4.91)
   bracket.lineTo(2.57,-.04);bracket.absarc(.065,-.04,2.505,0,Math.PI)
   bracket.closePath()
   extrude(holder,bracket,alloy,.77,.092,0,0,-.89,'Pin · anchor')
   disk(holder,brass,0,0,.421,1.157,1.1)
   disk(holder,alloy,0,0,1.44,1.119,1.35,1.152)
   ring(holder,brass,0,0,2.075,1,.103)
   disk(holder,satin,0,0,2.122,.889,.067)
 }
 // Front crossmember is relieved below the pivot. The rear rail has an
 // inverted slot for the screw shank, with a wider pocket around the head.
 box(frame,finish,0,69.64,26.922,70.14,3.69,1.881,.218)
 box(frame,japanned,0,64.52,27.174,69.94,6.82,1.2,.225)
 const back=new T.Shape()
 back.moveTo(-36.88,60.69);back.lineTo(-1.97,60.69)
 back.lineTo(-1.696,screwY);back.absarc(0,screwY,1.696,Math.PI,0,true)
 back.lineTo(1.97,60.69);back.lineTo(36.88,60.69)
 back.lineTo(36.88,71.35);back.lineTo(-36.88,71.35)
 back.closePath()
 const receiver=extrude(frame,back,finish,.891,.15,0,0,-42.78,'Hood · clamp slot')
 receiver.userData.action='hoodScrew'
 for(const s of [-1,1]){
   const lip=new T.Shape()
   lip.moveTo(s*7.24,-42.84);lip.lineTo(s*9.16,-43.92)
   lip.lineTo(s*37.52,-43.92);lip.lineTo(s*38.06,-43.26)
   lip.lineTo(s*38.06,-42.68);lip.lineTo(s*7.24,-42.68)
   lip.closePath()
   const shoulder=extrude(frame,lip,finish,10.675,.133,0,71.347,0,'Hood · back shoulder')
   shoulder.rotation.x=half
 }
 // Lock screw threads into the body. A shoulder wider than the shank
 // traps the U-shaped groove. The clamp remains captive during removal.
 const boss=group(base,0,screwY,-41.661)
 boss.rotation.y=Math.PI
 boss.name='Hood · fixed clamp block'
 const anchor=new T.Shape()
 anchor.moveTo(-8,-2.921);anchor.lineTo(8,-2.921)
 anchor.lineTo(8,2.61);anchor.lineTo(-8,2.61);anchor.closePath()
 anchor.holes.push(new T.Path().absarc(0,0,1.632,0,tau,true))
 extrude(boss,anchor,black,4.214,.101,0,0,-4.32,'Clamp · pierced block')
 const spec={major:1.51,pitch:.59,depth:.23,from:-4.37,to:.089,steps:44}
 shape(boss,screwThread(spec),brass).name='Clamp · female helix'
 const lock=group(boss,0,0,0,'hoodScrew')
 lock.name='Focusing hood lock screw'
 shape(lock,screwThread({...spec,from:-4.285,to:.73,outer:true,major:1.426}),nickel).name='Clamp · spindle'
 disk(lock,satin,0,0,.969,1.232,.753)
 disk(lock,nickel,0,0,1.529,3.258,.46)
 ring(lock,chrome,0,0,1.726,3.15,.121)
 ridge(lock,silver,0,0,3.392,3.693,3.355,47,.343)
 disk(lock,chrome,0,0,5.056,3.344,.123)
 ring(lock,chrome,0,0,5.13,2.84,.166)
 disk(lock,millFinish(mat(0xb5b4b0,.826,.324),'turned'),0,0,5.137,2.64,.096)
 const saved=root.position.clone()
 // Loosen first. Pitch about the pins, slide both slots clear, then
 // lift the complete rigid assembly. Installation runs in reverse.
 function pose(f){
   const unscrew=ramp(f/.304)
   lock.position.z=2.36*unscrew
   lock.rotation.z=lock.position.z/spec.pitch*tau
   const tilt=ramp((f-.304)/.192)
   const slide=ramp((f-.496)/.154)
   const lift=ramp((f-.65)/.35)
   const a=.117*tilt-.082*lift
   const z=pinZ+.893*tilt+4.567*slide
   root.rotation.x=a
   root.position.set(0,saved.y+pinY*(1-Math.cos(a))+z*Math.sin(a)+43*lift,
      saved.z+pinZ-z*Math.cos(a)-pinY*Math.sin(a)-8*ramp((lift-.293)/.707))
 }
 return {base,level,lock,pose}
}
