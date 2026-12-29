import {ribbonStock,leaders,tailPrint} from './paper.mjs'
import {parkedStandard,takeupRoof,axleZ as filmAxisZ} from '../dimensions.mjs'
import {roll,spool as format,feed,rollRadius,paperFeed,slotAngle,resting,threadPosition,aligned,gateBetween,
  edgeWidth,full,tailAngle,tailOrigin} from './stock.mjs'
import {makeWinding} from './winding.mjs'
import {buildSpool} from './spool.mjs'
import {guideRoller,measuringWheel,castWell} from '../back/rollers.mjs'
import {shieldPad} from '../../materials/flock.mjs'
import {pressureTongue} from '../back/spring.mjs'
import {slottedHead} from '../scale.mjs'

// Rear local X points to the photographer's right, +Z out of the back.
// Keep both spool axes coincident with the external release studs.
export const supply=feed.lower,takeup=feed.upper,startY=feed.red
export const filmTimes=Object.freeze({unload:2750,transfer:3000,insertRoll:1970,thread:2340,align:4070})
export {alignTurns} from './stock.mjs'
export function driveFraction(t){
  // Start gently, wind steadily, then slow down while sighting the dots.
  const u=clamp((t-.16)/.84)
  return step(0,1,u)*.55+(.5-.5*Math.cos(Math.PI*u))*.45
}
const axleZ=-47.2-filmAxisZ
const clamp=v=>Math.max(0,Math.min(1,v))
function step(a,b,t){
  const u=clamp((t-a)/(b-a))
  return u*u*(3-2*u)
}

// Reuse the same outer lap when the exposed roll is lifted off the fork.
// The tab is initially doubled back. It peels, pivots clear of the paper,
// then wraps around the free edge only when the roll is out of the body.
function paperTail(parent,tools,wrapped){
  const root=tools.group(parent)
  root.name='120 exposed backing and gummed seal'
  const tail=ribbonStock(root,'Exposed roll tail',242,0xe2ded4,tailPrint(),0x282424,roll.paper,false,tailOrigin)
  const tab=(name,n)=>ribbonStock(root,name,n,0xb99d71,null,0xb99d71,.052)
  const base=tab('Seal anchor',36),seal=tab('Gummed strip',64)
  function centre(p,s){
    wrapped.point(p,s)
    p.h=edgeWidth(s);p.y-=takeup;p.z-=axleZ
  }
  tail.bend(wrapped.first,wrapped.last,0,0,0,0,centre)
  const R=wrapped.b.r
  const radial=(p,r,a)=>{
    p.h=5.895;p.y=r*Math.sin(a);p.z=r*Math.cos(a)
  }
  const hinge=tailAngle+.41/R
  base.bend(0,5.9,0,0,0,0,(p,s)=>radial(p,R+.053,hinge+(5.9-s)/R))
  let old=-1
  return (visible,t)=>{
    root.visible=visible
    if(!visible||old===t)return
    old=t
    const peel=step(.544,.591,t),flip=step(.591,.681,t),apply=step(.681,.74,t)
    const travel=6.26,r=R+.086+.047*apply
    seal.bend(0,travel,0,0,0,0,(p,s)=>{
      const sign=flip<.5?1:-1
      const arc=Math.min(s,travel*(1-peel+apply))
      const a=hinge+sign*arc/R
      radial(p,r,a)
      // The tangent normal rotates by half a turn around the fold.
      const q=a-Math.PI*flip
      p.y+=(s-arc)*Math.cos(q)
      p.z-=(s-arc)*Math.sin(q)
    })
  }
}

export function buildFilm(back,tools,studs){
  const {T,box,mat,group,shape,disk,ridge,plate,chrome,satin,nickel,dark,black,half,pi,tau}=tools
  const bay=group(back,0,0,3.2)
  bay.name='120 film gate and spool chambers'
  // The cutaway reveals these same working parts, in their mounted positions.
  const path=group(bay)
  path.name='120 · film transport'
  const sides=[-1,1]
  const paint=mat(0x323133,.35,.39)
  const lining=mat(0x161517,.1,.72,{emissive:0x111113,emissiveIntensity:.32})
  const blackened=mat(0x262528,.58,.31)
  const aluminum=mat(0xdfdbd8,.65,.325)
  const rollers=[]
  const vermilion=mat(0xc82112,.21,.26,{emissive:0xa30b03,emissiveIntensity:.42})
  const steel=mat(0x95928c,.73,.42)
  const dot=mat(0xf4c134,.32,.37)
  const crankMark=mat(0xf8f5e7,.17,.38)
  const gate=group(bay,0,-7,0)
  gate.name='Exposure gate and light well'
  // The front of the chassis is open to the rear element. The film
  // travels across the rails in front of this well, never through it.
  function frame(w,h,x,y,z,thickness,finish,edge){
    const s=new T.Shape()
    s.moveTo(-w,-h);s.lineTo(w,-h);s.lineTo(w,h);s.lineTo(-w,h);s.closePath()
    const hole=new T.Path()
    hole.moveTo(-x,-y);hole.lineTo(-x,y);hole.lineTo(x,y);hole.lineTo(x,-y);hole.closePath()
    s.holes.push(hole)
    const geo=new T.ExtrudeGeometry(s,{depth:thickness,bevelSegments:3,bevelThickness:edge,bevelSize:edge})
    return shape(gate,geo,finish,0,0,z)
  }
  const halfImage=roll.frameLength/2
  castWell(gate,lining,box)
  frame(34.81,30.26,halfImage+.098,halfImage+.098,-.81,.682,paint,.098).name='Gate · 56 mm aperture'
  const seat= -47.2-parkedStandard+13.76
  frame(26.67,26.6,20.32,20.37,seat,1.31,paint,.36)
  frame(20.6,20.6,19.96,19.95,seat+.97,.63,black,.16)
  // The blind rises with the unlock knob, before the spring catch can
  // release the board. At LOCK it parks against the lower wall of the well.
  const slide=group(gate,0,-25.28,seat+4.18)
  const blind=mat(0x151517,.25,.56)
  box(slide,blind,0,25.14,0,51.63,50.51,.64,.29)
  shieldPad(slide)
  for(const x of [-24.89,24.89]){
    box(slide,blackened,x,25.06,.35,.85,49.51,.36,.159)
    const pin=disk(slide,satin,x,0,0,.81,2.81)
    pin.rotation.y=half
  }
  slide.name='Film shield during lens change'
  for(const i of sides){
    // Four short polished inserts, two ruby start dots and four screws.
    box(gate,aluminum,i*28.962,0,.17,1.884,58.91,.73,.183)
    box(gate,chrome,i*28.153,0,.47,.19,58.23,.19,.068)
    box(gate,blackened,i*32.271,0,-.005,4.54,59.72,.41,.16)
    for(const j of sides){
      box(gate,steel,i*33.7,j*18.61,.124,1.96,14.42,.54,.25)
      slottedHead(gate,i*32.211,28.762*j,.203,1.57,.37*i+.88*j,{...tools,mat:()=>blackened})
      slottedHead(gate,i*23.45,j*23.56,seat+1.53,.74,.4*i+j,tools)
    }
    disk(bay,vermilion,i*feed.dotX,startY,.421,.691,.128,.746)
      .name='18 · Red start dot'
    rollers.push(guideRoller(path,i>0,group))
    box(gate,nickel,0,i*28.579,.01,55.88,1.13,.41,.18)
    box(gate,blackened,0,i*25.59,-55.14,52.24,1.1,2.44,.26)
  }
  const ramp=group(gate,0,-25.87,-51.27)
  ramp.rotation.x=-half
  plate(ramp,lining,0,0,0,[[-19,17.6],[19,17.6],[15,-17.95],[-15,-17.95]],.38,.18)
  for(const i of sides)box(ramp,blackened,i*16.85,0,.42,.69,36,.74,.14).rotation.z=-i*.109

  // Recessed cylindrical chambers, machined left pins and slotted drive.
  const pins=[],studStroke=5.15
  const well=mat(0x0b0b0c,.07,.74)
  const chamberNames=['14 · Supply chamber','16 · Take-up chamber']
  const upperDrive=group(path,0,takeup,axleZ)
  upperDrive.name='120 · driving fork and yellow index'
  for(const [i,y] of [supply,takeup].entries()){
    const chamber=group(bay,0,y,axleZ)
    chamber.name=chamberNames[i]
    if(i){
      // A continuous pressing between the spool flanges and the
      // mirror bed. The inclined return is tangent to the roll.
      const section=new T.Shape()
      section.moveTo(13.02,-14.672)
      section.lineTo(13.02,4.88)
      section.quadraticCurveTo(13.02,takeupRoof-13.02,12.817,takeupRoof-12.817)
      section.lineTo(takeupRoof-15.68,15.68)
      section.lineTo(3.164,16.346)
      section.lineTo(13.555,5.955)
      section.quadraticCurveTo(14.016,5.494,14.016,4.861)
      section.lineTo(14.016,-14.672)
      section.closePath()
      const g=new T.ExtrudeGeometry(section,{depth:66.24,curveSegments:9,
        bevelThickness:.068,bevelSize:.068,bevelSegments:3})
      const roof=shape(chamber,g,well,-33.12,0,0)
      roof.rotation.y=half
      roof.name='Take-up · folded well'
    }else box(chamber,well,0,.902,-13.49,66.39,29.156,1.234,.74)
    for(const sign of sides){
      // The retractable left support clears the whole flange when pulled.
      // Only the mandrel or driving key enters a spool, never the bearing.
      const wall=new T.Shape()
      wall.moveTo(-14.7,-13.4);wall.lineTo(14.7,-13.4)
      wall.lineTo(14.7,13.4);wall.lineTo(-14.7,13.4);wall.closePath()
      wall.holes.push(new T.Path().absarc(0,0,4.97,0,tau,true))
      const g=new T.ExtrudeGeometry(wall,{depth:.401,bevelThickness:.081,bevelSize:.081,bevelSegments:2,curveSegments:17})
      const plate=shape(chamber,g,blackened,sign*35.709,0,.41)
      plate.rotation.y=sign*half
      plate.name='Spool well · pierced cheek'
      const axle=group(path,sign*35.71,y,axleZ)
      axle.name=i?'120 · take-up bearing':'120 · supply bearing'
      axle.rotation.y=sign*half
      disk(axle,black,0,0,.44,4.815,.663)
      if(sign<0){
        const pin=group(axle)
        pin.name='Retracting spool seat'
        pins.push(pin)
        disk(pin,nickel,0,0,-.814,4.56,1.85)
        disk(pin,aluminum,0,0,-1.945,3.75,1.54)
        disk(pin,satin,0,0,-3.617,2.44,1.923)
        disk(pin,chrome,0,0,-4.716,2.43,.327,2.148)
      }else if(i){
        const drive=group(upperDrive,33.572,0,0)
        drive.name='Keyed driver'
        drive.rotation.y=half
        disk(drive,blackened,0,0,1.312,7.18,1.88)
        disk(drive,nickel,0,0,.177,4.053,.472)
        disk(drive,satin,0,0,-1.02,2.322,1.961)
        for(const side of sides)box(drive,steel,0,side*3.182,-.886,1.736,2.838,1.723,.189)
        const mark=group(upperDrive,33.922,0,5.621)
        mark.rotation.y=-half
        disk(mark,dot,0,0,0,.627,.085)
        box(mark,dot,-1.124,0,-.002,2.5,.642,.083,.035)
        box(chamber,crankMark,34.583,8.081*Math.sin(slotAngle),8.081*Math.cos(slotAngle),1.686,.581,1.41,.136).rotation.x=-slotAngle
      }else{
        disk(axle,nickel,0,0,-.905,4.56,2.114)
        disk(axle,steel,0,0,-2.001,3.38,.529)
        disk(axle,satin,0,0,-3.062,2.327,2.074)
      }
    }
  }
  // Spring fixed under the top lip. The free end turns back into the
  // chamber. Its width tapers from the two rivets to the folded tip.
  const spring=group(path,0,takeup,axleZ)
  spring.name='Take-up leaf spring'
  const press=pressureTongue(spring)
  box(spring,blackened,0,15.687,10.988,34.08,2.175,1.203,.072).name='Spring · upper support'
  box(bay,black,0,57,-2.41,64,2.78,4.21,.62)
  box(bay,blackened,0,55.94,-1.04,53.5,1.11,2.41,.33)
  const meter=measuringWheel(path,tools)
  // The lower pressure tongue relaxes as the supply roll empties.
  // Its polished nose must ride the outside winding, even on a bare core.
  const tension=group(path,0,supply,axleZ)
  tension.name='Supply roll follower'
  const deflect=pressureTongue(tension,true)
  box(tension,blackened,0,14.27,2.984,14.42,.957,1.98,.124).name='Spring · lower support'
  for(const side of sides)box(bay,nickel,side*14.5,-39.01,-14,25.68,.32,8.3,.15).rotation.z=-side*.083
  for(const x of [-17,0,17])disk(bay,blackened,x,-63.37,-26.2,.72,.52)
  // One light-tight floor above the removable hinge. The visible barrel
  // on the open camera is the very same one seen from underneath.
  box(bay,lining,0,-66.479,-19.166,67.18,.438,17.712,.181).name='14 · Lower sill'
  box(bay,blackened,0,-66.389,-10.157,66.495,.424,.291,.112).name='14 · Raised lip'
  for(const x of [-14.45,14.45])disk(bay,dark,x,-66.109,-3.211,.413,.089)

  // No leader in the initial view. The same ribbed black spool lifts out
  // of the lower pocket and seats between the two upper shafts.
  const empty=buildSpool(path,tools)
  // Spin the core about its own axis before applying the lift and tilt.
  empty.rotation.order='ZYX'
  empty.userData.action='transfer' 
  const stock=group(path)
  stock.name='120 supply roll'
  const core=buildSpool(stock,tools)
  core.name='Supply roll core'
  // The printed face runs from the tongue at s=0 towards the unopened
  // roll. The same moving strip feeds over both guides.
  const rollR=rollRadius
  const supplyPack=makeWinding(stock,true,'Supply · wound film',0,0)
  const finishedFeed=paperFeed(full)
  const tail=paperTail(stock,tools,finishedFeed)
  const taken=makeWinding(path,false,'Wound leader',takeup,axleZ),layers=taken.root
  const exposed=layers.clone()
  exposed.name='Exposed · wound film';exposed.position.set(0,0,0)
  stock.add(exposed)
  const {ribbon,bend}=ribbonStock(path,'120 backing paper',598,0xe2ded4,leaders(roll.mark),0x282424,roll.paper,true)
  let prior=-Infinity,lastFeed
  function paperPath(reach,alignedPart,rollLift,tilt,offset,entryY,registered){
    const loose=step(0,.88,reach),tucked=step(.88,1,reach)
    const G=alignedPart>=1?registered:alignedPart>0?
      gateBetween(threadPosition,aligned,alignedPart):
      resting+(threadPosition-feed.tip-resting)*loose+feed.tip*tucked
    const key=[G,rollLift,entryY,offset,tilt].join('/')
    if(prior===key)return lastFeed
    prior=key
    const path=paperFeed(G),{a,first,last}=path
    supplyPack.cut(path)
    taken.cut(path)
    ribbon.userData.atGate=G
    // The leader has slack on its way to the open slot. Once the tip is
    // captured, all lengths are measured on the tangents and circular arcs.
    bend(first,last,reach===0?tilt:0,offset,rollLift,axleZ,(row,s)=>{
      path.point(row,s)
      row.h=edgeWidth(s)
      if(reach<1){
        const d=Math.max(0,a.s-s),free=a.s
        const slack=1-loose
        row.z+=slack*(5.9*step(0,10,d)*(1-step(67,free,d))+
           9.13*Math.sin(pi*d/free)**2*step(15,56,free))
      }
      row.y+=entryY
    })
    return lastFeed=path
  }
  let last=NaN,wasOpen=false,lowerAngle=0
  function pose(stage,locked,open,registered=aligned){
    slide.rotation.x=half*(1-Number(locked))
    const tag=stage===4?stage+registered:stage
    if(tag===last&&wasOpen===open)return
    last=tag;wasOpen=open
    const move=clamp(stage),insert=clamp(stage-1),thread=clamp(stage-2)
    const align=driveFraction(clamp(stage-3))
    // Step -1 is the finished roll before removal. Reuse the stock spool
    // for the exposed roll and leave the empty supply core in place.
    const finished=stage<0,unload=clamp(stage+1)
    // Ease the left flange out first, pivoting at the fixed right stud.
    // Seat the right end in the take-up driver before lowering the left.
    // With a real 25 mm flange, a large rotation inside the well binds
    // against both rails. Lift the left end by a few mm, then withdraw
    // axially from the driver. More tilt is possible outside the body.
    function releasePose(t,lower=false){
      const up=step(.121,.271,t),clear=step(.301,.529,t)
      const tilt=.041*up*(lower?1-step(.531,.611,t):1)+(lower?.218:.177)*step(.841,1,t)
      const x=format.half*(1-Math.cos(tilt))-2.046*clear
      const z=format.half*Math.sin(tilt)+48.2*step(.54,1,t)
      // Once clear of the pin bring both flanges parallel to the guide.
      // Follow the outer race as the lower roll passes the folded lip.
      // Fit a smooth tangent onto the straight run at either end.
      const dz=z-(feed.roller-feed.axle)
      const dip=14.384-(feed.centre-feed.guide-supply)-dz*dz/(2*14.384)
      const relief=lower?(dip<-.36?0:dip>.36?dip:(dip+.36)**2/1.44):
        step(.555,.67,t)-step(.738,.866,t)
      return {x,z,tilt,relief}
    }
    const out=releasePose(Math.min(1,move/.38,(1-move)/.38),move<=.5)
    // After disengaging the key, guide the flange around its idler.
    // The upper and lower spools pass on opposite sides of the frame.
    const around=move>.5?3.126:-1
    empty.position.set(out.x,supply+(takeup-supply)*step(.35,.65,move)+around*out.relief,axleZ+out.z)
    empty.rotation.y=out.tilt
    empty.rotation.z=.242*(step(.383,.49,move)-step(.51,.617,move))
    upperDrive.rotation.x=-slotAngle
    if(finished)lowerAngle=Math.atan2(Math.sin(finishedFeed.lowerAngle),Math.cos(finishedFeed.lowerAngle))
    empty.rotation.x=-lowerAngle+(lowerAngle-slotAngle)*step(.355,.635,move)
    empty.userData.action=finished||stage>=4?undefined:stage<.5?'transfer':stage>=2.5?'align':stage>=1.5?'thread':'insertRoll'
    stock.userData.action=finished?'unload':stage<2.5?'thread':stage<4?'align':undefined
    stock.visible=finished||insert>.001
    ribbon.visible=insert>.001
    if(!ribbon.visible){layers.visible=false;prior=-Infinity}
    if(!finished)exposed.visible=false
    tail(finished,unload)
    const lowering=releasePose(clamp((.982-insert)/.721),true)
    const {tilt,x:dx,z:rollLift}=lowering
    const entryY=-78*(1-step(0,.238,insert))-lowering.relief
    stock.position.set(dx,supply+entryY,axleZ+rollLift)
    stock.rotation.set(0,tilt,0)
    core.rotation.x=0
    if(finished){
      supplyPack.root.visible=false
      taken.cut(finishedFeed,exposed)
      upperDrive.rotation.x=core.rotation.x=-slotAngle
      // Pull the left knob, turn it to hold, lift the left flange first
      // and slide free of the right fork. Present the sealed tail on exit.
      const out=releasePose(clamp((unload-.141)/.569))
      const exit=step(.747,1,unload),swing=step(.702,.882,unload)
      stock.position.set(out.x+16*exit,takeup+2.873*out.relief-17*step(.657,.747,unload)+203*exit,axleZ+out.z+11*exit)
      stock.rotation.set(-.588*step(.513,.636,unload)+.393*step(.714,.846,unload),out.tilt-.36*swing,-.12*swing+.32*exit)
    }
    ribbon.userData.action=stage>=4?undefined:stage<2.5?'thread':'align'
    const feedPath=ribbon.visible?paperPath(thread,align,rollLift,tilt,dx,entryY,registered):null
    for(const rollGuide of rollers)rollGuide(finished?full:ribbon.userData.atGate??resting,finished||!!feedPath)
    if(feedPath){
       upperDrive.rotation.x=empty.rotation.x=-feedPath.upperAngle
       core.rotation.x=-feedPath.lowerAngle
    }
    const low=step(0,.041,move)-step(.377,.437,move)+step(0,.18,insert)-step(.927,.995,insert)
    const high=finished?step(0,.1,unload)-step(.68,.77,unload):step(.46,.56,move)-step(.96,1,move)
    const twist=finished?step(.09,.17,unload)-step(.61,.69,unload):step(.55,.62,move)-step(.88,.94,move)
    for(const [i,pull] of [low,high].entries()){
      studs[i].position.z=pins[i].position.z=studStroke*pull
      studs[i].rotation.z=i?half*twist:0
      studs[i].userData.action=!open?undefined:finished?(i?'unload':undefined):i?empty.userData.action:stage<.5?'transfer':stage<1.5?'insertRoll':undefined
    }
    const loadedBelow=!finished&&insert>.001
    let lowerR=format.core,upperR=format.core
    let raiseLower=0,raiseUpper=0
    if(finished)upperR=finishedFeed.b.r
    else if(feedPath){
      upperR+=(feedPath.b.r-format.core)*step(.95,2.02,feedPath.topAngle)
      lowerR+=(feedPath.a.r-format.core)*step(roll.total+1,roll.total-9,feedPath.a.s)
      // The folded seal passes each narrow pressure tongue, first on
      // the supply and later on the take-up spool. It does not touch
      // the off-centre measuring disc at the edge of the paper.
      if(feedPath.a.s>roll.total-87){
        const tab={}
        feedPath.point(tab,roll.total-3.54)
        const rise=.149*step(6.72,-1,tab.z-axleZ)
        if(feedPath.a.s<roll.total&&tab.y<supply+9)
          raiseLower=rise*step(-7.5,-2.21,tab.y-supply)
        if(feedPath.b.s>roll.total-13)
          raiseUpper=rise*step(-7.5,-1.67,tab.y-takeup)
      }
    }else if(loadedBelow)lowerR=rollR+.069
    deflect(loadedBelow?stock:empty,lowerR+raiseLower)
    press(finished?stock:empty,upperR+raiseUpper)
    meter(finished?stock:empty,upperR,finished?finishedFeed:feedPath)
  }
  return {bay,pose}
}
