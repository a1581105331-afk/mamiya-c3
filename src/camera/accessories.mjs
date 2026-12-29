import {millFinish} from '../render/lighting.mjs'
import {railFace,shoeY,shoeFront} from './hardware.mjs'
import {Dies,printRelief} from '../materials/engraving.mjs'
import {screwThread,ferruleThread,threadRadius} from './threads.mjs'
import {sideX,cheekZ,parkedStandard} from './dimensions.mjs'
// Millimetres in the body frame. Each plug inherits the orientation and
// travel of its socket. Only the free spans have to deform when focusing.
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const half = Math.PI / 2
const V = (x,y,z)=>new T.Vector3(x,y,z)
function finish(color,metalness,roughness,extra={}){
  return new T.MeshStandardMaterial({color,metalness,roughness,...extra})
}
function place(parent,obj,x,y,z,action){
  obj.position.set(x,y,z)
  if(action)obj.userData.action=action
  parent.add(obj)
  return obj
}
function group(parent,name,x=0,y=0,z=0,action){
  const g=place(parent,new T.Group(),x,y,z,action)
  g.name=name
  return g
}
function part(p,geom,mat,x=0,y=0,z=0){
  const obj=place(p,new T.Mesh(geom,mat),x,y,z)
  obj.castShadow=obj.receiveShadow=true
  return obj
}
function block(p,m,x,y,z,w,h,d,r){
  return part(p,new RoundedBoxGeometry(w,h,d,2,r),m,x,y,z)
}
// Turned parts are assembled from profiles on the local Z axis.
function lathe(p,m,points,n=64){
  const g=new T.LatheGeometry(points.map(([r,z])=>new T.Vector2(r,z)),n)
  return part(p,g.rotateX(half),m)
}
function collar(p,m,z,r,h,b=.16){
  const a=Math.min(b,h*.45)
  return lathe(p,m,[[0,z],[r-a,z],[r,z+a],[r,z+h-a],[r-a,z+h],[0,z+h]])
}
function knurl(p,m,z,r,h,n,amount){
  const g=new T.CylinderGeometry(r,r,h,n*4)
  const pos=g.attributes.position
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),d=pos.getZ(i)
    const ratio=Math.cos(n*Math.atan2(x,d))>.01?1:1-amount/r
    pos.setXYZ(i,x*ratio,pos.getY(i),d*ratio)
  }
  g.computeVertexNormals()
  return part(p,g.rotateX(half),m,0,0,z+h/2)
}
function relief(size,fn){
  const data=new Uint8Array(size*size)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++)data[x+y*size]=fn(x/size,y/size)
  const map=new T.DataTexture(data,size,size,T.RedFormat)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipMapLinearFilter
  map.generateMipmaps=true
  map.anisotropy=4
  map.needsUpdate=true
  return map
}
function wire(parent,material,radius,segments){
  let mesh
  return points=>{
    const curve=new T.CatmullRomCurve3(points,false,'centripetal')
    const g=new T.TubeGeometry(curve,segments,radius,12,false)
    if(mesh){
      mesh.geometry.dispose()
      mesh.geometry=g
    }else mesh=part(parent,g,material)
  }
}

export function makeAccessories(body,panel,cableSocket,flashSocket){
  const chrome=finish(0xe1e0de,.98,.168)
  const satin=finish(0xbdbbbc,.92,.32)
  const gunmetal=finish(0x65656a,.88,.25)
  const black=finish(0x16171a,.23,.32)
  const rubber=finish(0x111214,.03,.5)
  const recess=finish(0x050507,.1,.45)
  const red=finish(0x9b2012,.21,.2,{emissive:0x701006,emissiveIntensity:.55})
  const weave=relief(96,(u,v)=>{
    const a=Math.sin((u+v)*Math.PI*8),b=Math.sin((u-v)*Math.PI*8)
    return 100+72*((a*b>0)?a:b)+50*(a+b)*.5
  })
  weave.repeat.set(93,3)
  const braided=finish(0x212227,.06,.55,{bumpMap:weave,bumpScale:.35})
  const mountZ=cheekZ+shoeFront-6
  const flash=group(body,'Cold shoe flash',sideX+38,shoeY+17,mountZ,'toggleFlash')
  const pc=group(flashSocket,'PC terminal plug',0,0,0,'toggleFlash')
  const terminals=[flashSocket]
  if(flashSocket.name)panel.traverse(node=>{
    if(node!==flashSocket && node.isGroup && node.name===flashSocket.name)terminals.push(node)
  })
  const lead=group(body,'Sync cable',0,0,0,'toggleFlash')
  const release=group(body,'Remote cable',0,0,0,'toggleCable')
  const coupling=group(cableSocket,'Tapered release coupling',0,0,0,'toggleCable')
  const hand=group(release,'Plunger',-82,-21,32,'cableFire')
  hand.rotation.order='ZXY'
  hand.rotation.set(-half,0,.17,'ZXY')

  // A narrow slide fits beneath the top and bottom lips of the cold shoe.
  const foot=group(flash,'Shoe lock',-32,-17,6)
  foot.rotation.y=half
  // The slide stops just in front of the rear screw. The spring washer
  // clamps both lips. The nut advances by .82 mm for a complete turn.
  block(foot,satin,-2.12,0,-.687,14.95,18.43,2.116,.241).name='Flash · slide'
  block(foot,gunmetal,-1.63,0,1.18,13.28,11.57,1.758,.24).name='Flash · keyed stem'
  collar(foot,gunmetal,1.92,6.07,7.48)
  const nut=group(foot,'Flash · locking nut')
  const steel=millFinish(finish(0xc8c4bd,.836,.276),'turned')
  lathe(nut,steel,[[6.099,0],[8.78,0],[8.97,.157],[8.97,.498],[8.7,.61],[6.099,.61],[6.099,0]])
  knurl(nut,black,.604,9.69,3.184,63,.57)
  collar(nut,satin,3.77,8.77,.475)
  collar(foot,gunmetal,8.77,8.79,.7)
  collar(foot,black,9.46,6.92,3.8)
  // Front and rear clamshells with a satin gasket, prism and metering cell.
  block(flash,black,0,-.1,-3.3,39.8,53.1,40.5,3.2)
  block(flash,gunmetal,0,-.1,16.5,39.55,52.75,2,.84)
  block(flash,black,0,-.1,19,39.95,53.29,5.6,2.15)
  block(flash,recess,0,11,22.1,37.75,25.86,2.4,1.53)
  block(flash,satin,0,11,23.19,36.44,24.6,1.77,1.22)
  block(flash,gunmetal,0,11,24.03,35.3,23.41,1.37,.88)
  const flutes=relief(128,(u,v)=>55+150*(u%1)**.6+36*Math.sin(v*2*Math.PI))
  flutes.repeat.set(29,5)
  const diffuser=finish(0xd4d2c6,.28,.217,{
    bumpMap:flutes,bumpScale:.56,emissive:0xebf6ff,emissiveIntensity:.055
  })
  block(flash,diffuser,0,11,24.66,34.21,22.54,1.7,.79)
  // Fine etched prism facets catch the studio strips at grazing angles.
  const facets=[]
  for(let x=-16;x<=16;x++){
    const a=x-.43,b=x+.43,low=-10.74,hi=10.74
    facets.push(a,low,0,b,low,.21,b,hi,.21,a,low,0,b,hi,.21,a,hi,0)
  }
  const prism=new T.BufferGeometry()
  prism.setAttribute('position',new T.Float32BufferAttribute(facets,3))
  const uv=[]
  for(let i=0;i<facets.length;i+=3)uv.push((facets[i]+17)/34,(facets[i+1]+11)/22)
  prism.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  prism.computeVertexNormals()
  part(flash,prism,diffuser,0,11,25.522)
  const meter=group(flash,'Automatic sensor',0,-12.3,21.6)
  collar(meter,gunmetal,0,5.92,1.85)
  collar(meter,chrome,1.79,5.43,.4)
  collar(meter,recess,2.15,4.85,.38)
  collar(meter,black,2.49,3.85,.25)
  lathe(meter,finish(0x102429,.48,.11),[[3.03,2.74],[2.25,3.01],[.89,3.21],[0,3.24]])
  const lamp=group(flash,'Ready lamp',12.82,-12.3,21.73)
  collar(lamp,gunmetal,0,1.66,.48)
  collar(lamp,red,.44,1.22,.92,.39)
  for(let s of [-1,1]){
    const side=group(flash,'Side panel',s*19.8,0,0)
    side.rotation.y=s*half
    block(side,rubber,1,-6,0,29.4,33.4,.86,1)
    for(let i=0;i<7;i++)block(side,black,0,-17.4+i*2.56,.5,24.1,.82,.83,.35)
    for(let x of [-14,14]){
      const fastener=group(side,'Case screw',x,19,.09)
      collar(fastener,gunmetal,0,1.05,.2)
      block(fastener,recess,0,0,.21,1.62,.3,.15,.07).rotation.z=.71
    }
  }
  const reverse=group(flash,'Power control',0,0,-23.43)
  reverse.rotation.y=Math.PI
  block(reverse,rubber,0,8.2,.19,34.55,25.78,.88,1.5)
  block(reverse,recess,0,-12,.18,28.86,10.18,.9,1.25)
  block(reverse,satin,0,-12,.62,13.4,4.3,.35,.39)
  block(reverse,black,3.6,-12,1.5,6.74,5.43,2,.58)
  for(let x=2;x<6;x++)block(reverse,gunmetal,x,-12,2.5,.33,3.5,.45,.11)
  // Screen-printed guide panel on the flash case. Letters stay legible
  // from the side and the substrate remains visible between strokes.
  const guidePanel=group(reverse,'Flash exposure guide',0,8.2,.61)
  block(guidePanel,finish(0x222225,.093,.43),0,0,.086,31.35,21.62,.204,.084)
  const guide=new Dies(), ivory=0xebe8dc, ochre=0xebbb7c
  guide.word('AUTO  ·  MANUAL',-3.36,8.56,1.68,ivory,{width:21.44,weight:1.84})
  const rows=[['ASA','25','50','100','200','400'],['m','1','1.4','2','2.8','4','5.6'],
    ['ft','3','5','7','9','13','18'],['F','16','11','8','5.6','4','2.8']]
  for(const [i,row] of rows.entries()){
    const color=i===3?ochre:ivory,y=4.6-4.13*i
    guide.stroke([[-14.21,y+1.98],[14.21,y+1.98]],.084,color)
    for(const [j,v] of row.entries()){
      const x=j===0?-12.56:-8.17+(j-1)*(i===0?5.12:4.25)
      guide.word(v,x,y,1.48,color,{weight:1.57,tracking:.18})
    }
  }
  printRelief(guidePanel,guide,.188,'Guide numbers',.023)

  const terminal=group(flash,'Sync jack',-10,26.32,3)
  terminal.rotation.x=-half
  collar(terminal,satin,0,3.73,.87)
  collar(terminal,black,.84,3.23,3.63)
  collar(terminal,rubber,4.38,1.91,3)
  // A PC plug grips the outside of the tube. Only the small centre
  // pin enters the bore. Leave a clear gap above the two face screws.
  collar(pc,chrome,-2.77,.413,3.25,.085)
  lathe(pc,chrome,[[1.61,-3.04],[1.78,-3.04],[1.85,-2.92],[1.85,-.31],
    [2.37,.09],[2.37,.45],[1.52,.45],[1.52,-2.91],[1.61,-3.04]])
  collar(pc,black,.25,2.65,.51)
  collar(pc,chrome,.53,3.14,.53)
  knurl(pc,satin,.97,3.22,3.67,44,.20)
  collar(pc,chrome,4.56,3.2,.7)
  lathe(pc,rubber,[[2.97,5.17],[2.9,7.75],[1.58,12.5],[0,12.5]])
  for(let i=0;i<3;i++)collar(pc,black,7.93+i*1.38,3.06-i*.41,.52)
  // The screw collar turns around the sheath. Its spring rod is free to
  // slide right through the tapered fitting to the shutter's moving tab.
  const nose=group(coupling,'Release · rotating ferrule')
  const a=ferruleThread.from,b=ferruleThread.to
  part(nose,screwThread(ferruleThread),chrome).name='Release · mating taper'
  lathe(nose,satin,[[threadRadius(ferruleThread,b,0),b],[1.53,.273],[2.11,.31],[2.24,.41],
    [2.24,1.21],[2.13,1.44],[.588,1.44],[.588,-3.568],[.697,a],[threadRadius(ferruleThread,a,0),a]])
  const pin=group(coupling,'Release · push rod')
  collar(pin,chrome,-4.602,.51,12.63,.1)
  knurl(nose,chrome,1.41,3.52,4.65,44,.27)
  collar(coupling,satin,5.99,3.44,.76)
  lathe(coupling,chrome,[[3.1,6.68],[2.86,7.66],[1.86,11.77],[0,11.77]])
  for(let i=0;i<5;i++)collar(coupling,gunmetal,11.45+i*.81,1.89-i*.07,.66)

  // Cable release with finger saddle, locking collar and sprung mushroom.
  lathe(hand,chrome,[[1.42,0],[2.9,4],[3.14,5],[3.14,8],[0,8]])
  for(let i=0;i<4;i++)collar(hand,gunmetal,1.5+i*.9,2.16+i*.28,.46)
  knurl(hand,satin,7.6,3.72,5.9,38,.25)
  collar(hand,chrome,13.5,3.87,1.85)
  collar(hand,black,15.2,3.72,10.87)
  for(let z of [15.9,24.88])collar(hand,chrome,z,3.83,.52)
  collar(hand,satin,26,4.12,2.05)
  block(hand,chrome,0,0,28.65,20.8,7.28,2.73,1.27)
  for(let s of [-1,1])block(hand,gunmetal,s*7.27,0,30,4.49,5.43,.46,.21)
  knurl(hand,gunmetal,29.86,4.42,3.44,48,.24)
  collar(hand,chrome,33.26,3.86,.85)
  const trigger=group(hand,'Plunger button',0,0,0,'cableFire')
  collar(trigger,chrome,32.6,1.72,11.7)
  lathe(trigger,chrome,[[1.61,42.74],[2.38,43.2],[4.97,43.95],[5.36,44.37],[5.36,45.31],[5.04,45.74],[3.6,46.1],[0,46.24]])
  collar(trigger,black,45.94,3.87,.52)
  const drawLead=wire(lead,rubber,1.13,80)
  const drawCable=wire(release,braided,1.41,116)
  function tip(socket,z){
    // Both sockets are descendants of the moving lens panel.
    const point=V(0,0,z)
    let current=socket
    while(current && current!==body){
      current.updateMatrix()
      point.applyMatrix4(current.matrix)
      if(current===panel)break
      current=current.parent
    }
    return point
  }
  let lastCable, lastFlash,lastShoeZ,seated=0,inserted=0
  function ramp(u){
    const t=Math.max(0,Math.min(u,1))
    return t*t*(3-2*t)
  }
  function sync({cable=false,flash:lit=false,extension:e=0,press=0,pulse=0,dt=1}={}){
    const target=lit?1:0
    seated+=Math.sign(target-seated)*Math.min(Math.abs(target-seated),dt/.99)
    const slide=ramp(seated/.425),loose=1-ramp((seated-.425)/.231)
    flash.position.z=mountZ+23.86*(1-slide)
    nut.position.z=railFace-6+.015+.82*loose
    nut.rotation.z=loose*2*Math.PI
    pc.position.z=10.34*(1-ramp((seated-.656)/.344))
    flash.visible=pc.visible=lead.visible=lit||seated>0
    const fit=cable?1:0
    inserted+=Math.sign(fit-inserted)*Math.min(Math.abs(fit-inserted),dt/.958)
    if(cable&&press>0)inserted=1
    const unscrew=Math.min(1,(1-inserted)/.76)
    const lift=Math.max(0,(.24-inserted)/.24)
    const travel=3.676*unscrew*unscrew*(3-2*unscrew)
    nose.rotation.z=travel*2*Math.PI/ferruleThread.pitch
    coupling.position.z=travel+3.96*lift*lift*(3-2*lift)
    release.visible=coupling.visible=!!cable||inserted>0
    pin.position.z=-5.2*press
    trigger.position.z=-6.67*press
    diffuser.emissiveIntensity=.055+30*pulse
    const cableKey=e+'/'+coupling.position.z
    const moving=seated!==target||inserted!==fit
    if(coupling.visible && cableKey!==lastCable){
      drawCable([tip(coupling,14.8),tip(coupling,18.8),
        V(-57,102+coupling.position.z*.76,parkedStandard-6+.94*e),V(-86,84,20+.72*e),
        V(-105,31,11+.33*e),V(-107,-30,14),V(-96,-54,23),
        V(-81,-50,30),V(-80.3,-31,32),V(-82,-21,32)])
      lastCable=cableKey
    }
    if(pc.visible){
      // Each interchangeable lens has its own PC connector. Move the same
      // plug to the active pair and follow the short lens-removal travel too.
      const port=terminals.find(t=>t.parent?.visible) || flashSocket
      if(pc.parent!==port)port.add(pc)
      const start=tip(pc,11.88)
      if(lastShoeZ===flash.position.z && lastFlash && start.distanceToSquared(lastFlash)<1e-5)return moving
      // The spare length forms a loop in depth behind the flash as the
      // standard retracts, leaving roughly 14 cm of free sync lead.
      drawLead([start,tip(pc,16.28),
        V(50+pc.position.z*.56,86,58+.92*e),V(54,100,38+.83*e),
        V(64,101,cheekZ+1+.57*e),V(68,98,cheekZ-3+.48*e),
        tip(terminal,12.68),tip(terminal,6.98)])
      lastFlash=start;lastShoeZ=flash.position.z
    }
    return moving
  }
  sync()
  return {sync}
}
