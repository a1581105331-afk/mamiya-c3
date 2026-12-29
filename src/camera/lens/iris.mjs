// No. 0 Seiko, Mamiya Professional C. Type 734 reference, drawings 3–4,
// shutter blade order on service sheet 3. Cam radii and stamped outlines
// fitted to this barrel. The marked stock gauges are in millimetres.
import * as T from 'three'
import {irisZ,shutterZ,irisOpening} from '../../optics/optical-profile.mjs'
import {millFinish} from '../../render/lighting.mjs'
const turn=Math.PI*2, count=5, step=turn/count
const steel=millFinish(new T.MeshStandardMaterial({color:0xa09a91,metalness:.83,roughness:.28}),'turned')
const guideSteel=millFinish(new T.MeshStandardMaterial({color:0xbdb096,metalness:.86,roughness:.29}),'turned')
const carbon=millFinish(new T.MeshStandardMaterial({color:0x363537,metalness:.69,roughness:.36}),'turned')
const graphite=millFinish(new T.MeshStandardMaterial({color:0x202126,metalness:.57,roughness:.41}),'enamel')
const spring=millFinish(new T.MeshStandardMaterial({color:0x625f5a,metalness:.81,roughness:.26}),'grain')
const spin=(p,a)=>p.rotateAround(new T.Vector2(),a)
function hole(s,x,y,r){
  const h=new T.Path()
  h.absarc(x,y,r,0,turn,true)
  s.holes.push(h)
}
function slot(s,center,axis,half,r){
  const p=new T.Path(),a=center.clone().addScaledVector(axis,-half),b=center.clone().addScaledVector(axis,half)
  const theta=Math.atan2(axis.y,axis.x)+Math.PI/2
  p.absarc(a.x,a.y,r,theta,theta+Math.PI,false)
  p.absarc(b.x,b.y,r,theta+Math.PI,theta+turn,false)
  p.closePath()
  s.holes.push(p)
}
function irisOutline(pin){
  const f=new T.Shape()
  f.moveTo(-.44,-4.54)
  f.bezierCurveTo(-.51,1.12,-.13,5.93,-.665,7.87)
  f.bezierCurveTo(-1.37,10.32,-2.847,12.87,-2.39,14.37)
  f.bezierCurveTo(-1.89,15.98,-1.38,15.47,-1.16,17.23)
  f.bezierCurveTo(-1.22,18.93,-.72,19.43,.24,19.44)
  f.bezierCurveTo(1.86,19.46,2.03,17.08,4.16,15.23)
  f.bezierCurveTo(9.92,10.47,11.78,8.06,11.024,3.39)
  f.quadraticCurveTo(10.72,1.63,9.69,.96)
  f.bezierCurveTo(6.65,-.55,3.12,-1.19,.35,-4.99)
  f.quadraticCurveTo(-.42,-5.01,-.44,-4.54)
  f.closePath()
  hole(f,0,pin,.593)
  hole(f,3,pin-5.45,.424)
  return f
}
const guideCenter=new T.Vector2(1.01,2.22),guideAxis=new T.Vector2(Math.cos(.667),Math.sin(.667))
const race=20.35
function shutterOutline(pin,short=false){
  const f=new T.Shape()
  f.moveTo(-1.84,pin+.07)
  f.bezierCurveTo(-1.87,pin+2.82,-1.08,pin+4.045,1.51,pin+4.045)
  f.lineTo(3.91,pin+4.045)
  f.quadraticCurveTo(4.36,pin+4.045,4.36,pin+3.81)
  f.lineTo(4.36,pin-.16)
  if(short){
    f.lineTo(2.45,pin-2.19)
    f.quadraticCurveTo(.76,pin-3.77,-.67,pin-2.22)
    f.quadraticCurveTo(-1.46,pin-1.43,-1.84,pin+.07)
  }else{
    f.lineTo(9.814,pin-7.53)
    f.bezierCurveTo(12.27,pin-11.13,10.995,pin-14.6,8.31,1.058)
    f.bezierCurveTo(5.795,-.119,-.1,-4.124,-1.72,-4.91)
    f.bezierCurveTo(-2.59,-4.91,-2.78,-4.35,-2.48,-3.29)
    f.bezierCurveTo(-.756,-.36,-.12,4.37,-.645,7.53)
    f.bezierCurveTo(-1.09,10.29,-3.23,13.09,-2.62,15.04)
    f.bezierCurveTo(-2.17,16.57,-1.79,16.32,-1.84,pin+.07)
  }
  f.closePath()
  hole(f,0,pin,.591)
  slot(f,guideCenter.clone().add(new T.Vector2(0,pin)),guideAxis,.493,.52)
  hole(f,1.394,pin,.384)
  hole(f,2.978,pin+2.309,.387)
  return f
}
// Rotate the optical axis back to the blade's rest frame. Find the point
// closest to the axis on each segment, including the partially open nose.
function clearance(points,a,pinRadius) {
  const x=-pinRadius*Math.sin(a),y=pinRadius*(1-Math.cos(a))
  let d=Infinity,inside=false
  for(let i=0;i+1<points.length;i++){
    const p=points[i],q=points[i+1],dx=q.x-p.x,dy=q.y-p.y
    // A closed shutter overlaps the axis. Its closest edge can be
    // 0.8 mm away while the hole is still completely covered.
    if((p.y>y)!==(q.y>y)&&x<p.x+dx*(y-p.y)/dy)inside=!inside
    const u=((x-p.x)*dx+(y-p.y)*dy)/(dx*dx+dy*dy||1)
    const t=Math.max(0,Math.min(1,u))
    d=Math.min(d,(x-p.x-t*dx)**2+(y-p.y-t*dy)**2)
  }
  return (inside?-1:1)*Math.sqrt(d)
}
function bladeCam(profile,pinRadius,rest){
  const points=profile.getPoints(12)
  const closed=clearance(points,rest,pinRadius)
  return {closed,angle(radius){
    if(radius<=closed)return rest
    let lo=rest,hi=.94
    for(let i=0;i<17;i++){
      const mid=(lo+hi)*.5
      if(clearance(points,mid,pinRadius)<radius)lo=mid
      else hi=mid
    }
    return (lo+hi)*.5
  }}
}
function make(p,g,m,z,name){
  const o=new T.Mesh(g,m)
  o.name=name
  o.position.z=z
  p.add(o)
  return o
}
// Each capsule is a machined opening. The shutter base has arcs for the
// driver's posts. In the iris it is the inclined, slotted ring which rotates.
function plate(p,s,a,b,m,name,bevel=.03){
  const g=new T.ExtrudeGeometry(s,{depth:b-a-2*bevel,bevelThickness:bevel,bevelSize:bevel,
    bevelSegments:2,curveSegments:24}).translate(0,0,a+bevel)
  return make(p,g,m,0,name)
}
function annulus(r,outer=23.937){
  const s=new T.Shape()
  s.absarc(0,0,outer,0,turn,false)
  hole(s,0,0,r+.032)
  return s
}
function crown(p,r,low,high,mat,name){
  const path=[[0,low],[r,low],[r,high-.069],[r-.068,high-.013],[r*.63,high],[.11,high+.012],[0,high+.012]]
  return make(p,new T.LatheGeometry(path.map(v=>new T.Vector2(...v)),36).rotateX(Math.PI/2),mat,0,name)
}
function turnPart(parent,profile,m,name){
  const section=profile.map(v=>new T.Vector2(...v))
  return make(parent,new T.LatheGeometry(section,80).rotateX(Math.PI/2),m,0,name)
}
// Stationary standoffs avoid the swept envelope of all five sectors. Both
// the retaining plate and shutter seat have clearance for their shoulders.
function spacing(s,iris){
  for(let i=0;i<count;i++){
    const a=i*step+(iris?-.215:.211)
    hole(s,-22.62*Math.sin(a),22.62*Math.cos(a),.732)
    const b=i*step+(iris?.035:.947)
    hole(s,-22.742*Math.sin(b),22.742*Math.cos(b),.552)
  }
}
function standoffs(ring,iris,name){
  const z=iris?-.115:-.607
  const g=new T.Group()
  g.name=name+' · spacing posts'
  ring.add(g)
  for(let i=0;i<count;i++){
    const a=i*step+(iris?-.215:.211)
    const pin=turnPart(g,[[0,z],[.58,z],[.63,z+.043],[.63,.593],[.781,.593],[.821,.633],
      [.821,.698],[.767,.748],[.739,.756],[.525,.756],[.497,.739],[.455,.755],[.337,.739],
      [.301,.691],[.301,.587],[.198,.538],[0,.499]],spring,name+' · shouldered post '+(i+1))
    pin.position.set(-22.62*Math.sin(a),22.62*Math.cos(a),0)
  }
}
function bridge(p,iris,pin,opening,name){
  // 110-0020: bearing plate with five tapering lightening windows.
  const cover=annulus(opening)
  spacing(cover,iris)
  for(let i=0;i<count;i++){
    const a=i*step
    hole(cover,-pin*Math.sin(a),pin*Math.cos(a),.647)
    if(iris){
      const x=[[-2.36,13.02],[-2.81,13.61],[-1.96,18.98],[-1.36,19.48],[1.36,19.48],
        [1.96,18.98],[2.81,13.61],[2.36,13.02]]
      const path=new T.Path(x.map(v=>spin(new T.Vector2(...v),a-.37)))
      path.closePath();cover.holes.push(path)
    }
  }
  return plate(p,cover,.203,.584,carbon,name+' · retaining ring')
}
// A moving pin on the shutter driver follows the hand of the diagonal
// slot. Intersect the slot line with the pitch circle to get the exact phase.
export function shutterPhase(a){
  const c=spin(guideCenter.clone(),a),d=spin(guideAxis.clone(),a)
  c.y+=18
  const b=c.dot(d),t=Math.sqrt(b*b+race*race-c.lengthSq())-b
  c.addScaledVector(d,t)
  return {phase:Math.atan2(-c.x,c.y),slide:t}
}
const follower=()=>new T.Vector2(3,-5.45)
export function irisPhase(a){
  const q=spin(follower(),a)
  q.y+=18.25
  const slide=Math.sqrt(q.lengthSq()-11.9**2)
  return {phase:Math.atan2(q.y,q.x)-Math.atan2(11.9,slide),slide}
}
function driver(p,iris,pin,opening,name){
  const ring=new T.Group()
  ring.name=iris?'110-0015 · iris track':'110-2019 · shutter drive'
  p.add(ring)
  if(iris){
    const track=annulus(opening)
    for(let i=0;i<count;i++){
      const u=i*step
      slot(track,spin(new T.Vector2(9.47,11.9),u),spin(new T.Vector2(1,0),u),4.04,.513)
    }
    plate(ring,track,-.572,-.191,graphite,'Iris · slotted cam ring')
  }else{
    const seat=annulus(opening)
    spacing(seat,false)
    for(let i=0;i<count;i++){
      const u=i*step
      hole(seat,-pin*Math.sin(u),pin*Math.cos(u),.66)
      slot(seat,spin(new T.Vector2(.16,20.316),u),spin(new T.Vector2(1,0),u),1.08,.615)
      const rod=crown(ring,.465,-.615,.176,guideSteel,name+' · driving pin '+(i+1))
      rod.position.set(-race*Math.sin(u),race*Math.cos(u),0)
    }
    plate(p,seat,-.563,-.193,graphite,'Shutter · pivot plate')
    plate(ring,annulus(19.49,21.35),-.798,-.581,spring,'Shutter · driving hoop')
  }
  return ring
}
function stamp(profile,thickness,pin){
  return new T.ExtrudeGeometry(profile,{depth:thickness-.01,bevelSize:.009,bevelThickness:.005,
    steps:1,bevelSegments:2,curveSegments:12}).translate(0,-pin,-(thickness-.01)/2)
}
const stock=[.04,.04,.05,.05,.04]
const shutterOrder=['730-2031','730-2031-1','110-2031','110-2031','730-2133']
export function leafBank(parent,iris,mm){
  const name=iris?'Iris':'Shutter',ring=new T.Group()
  ring.name=iris?'Diaphragm · five iris blades':'Leaf shutter · five sectors'
  ring.position.z=iris?irisZ:shutterZ
  ring.rotation.z=iris?.52:-.17
  parent.add(ring)
  const opening=iris?12.149:12.173,pin=iris?18.25:18
  const cover=bridge(ring,iris,pin,opening,name)
  const track=driver(ring,iris,pin,opening,name)
  standoffs(ring,iris,name)
  const profile=iris?irisOutline(pin):shutterOutline(pin)
  const cam=bladeCam(profile,pin,iris?0:.017)
  const thin=stamp(profile,.04,pin),thick=stamp(profile,.05,pin)
  const pivots=[]
  let level=-.082
  for(let i=0;i<count;i++){
    const sector=new T.Group(),axle=new T.Group()
    ring.add(sector);sector.add(axle)
    sector.rotation.z=i*step
    sector.name=name+' · station '+(i+1)
    axle.name=name+' · pivot '+(i+1)
    const thickMM=iris?.04:stock[i]
    const z=iris?(i-2)*.054:level+thickMM/2
    axle.position.set(0,pin,z)
    const mat=millFinish(new T.MeshStandardMaterial({color:iris?0x29282a:0x3b3a3f,metalness:iris?.57:.66,
      roughness:[.434,.468,.431,.482,.452][i]+(iris?.054:0)}),'blade')
    mat.name=iris?'Blackened iris stock':'Blued steel'
    const leaf=make(axle,thickMM===.04?thin:thick,mat,0,name+' blade '+(i+1))
    leaf.userData.gauge=thickMM
    if(iris){
      // The back of the 0.381 mm cam is only 0.008 mm above the fitted
      // lens board. Stop the follower inside the slot, clear of the board.
      const rod=crown(axle,.403,-.533-z,.037,guideSteel,'Iris · driving pin '+(i+1))
      rod.position.set(3,-5.45,0)
    }else{
      leaf.userData.catalogue=shutterOrder[i]
      if(i===0){
        const secondary=millFinish(new T.MeshStandardMaterial({color:0x353439,metalness:.66,roughness:.466}),'blade')
        const sub=make(axle,stamp(shutterOutline(pin,true),.07,pin),secondary,-.124-z,'Shutter · sub-blade 730-2034')
        sub.userData.gauge=.07
      }
      for(const [x,y] of [[1.394,0],[2.978,2.309]]){
        const stud=crown(axle,.368,i===0?-.166-z:-.056,.035,spring,'Shutter · staking')
        stud.position.set(x,y,0)
      }
    }
    const rod=crown(sector,.54,iris?-.151:-.61,.577,steel,name+' pin '+(i+1))
    const head=turnPart(sector,[[0,.573],[.538,.573],[.581,.594],[.758,.594],[.833,.621],
      [.853,.646],[.851,.689],[.804,.724],[.718,.735],[.637,.71],[.58,.706],
      [.538,.737],[.16,.752],[0,.719]],guideSteel,name+' rivet '+(i+1))
    head.position.y=rod.position.y=pin
    pivots.push(axle)
    level+=thickMM+.006
  }
  let previous=-1,openingRadius=0
  function drive(fraction){
    if(previous===fraction)return
    previous=fraction
    // The shutter stroke starts with overlap, before the first light.
    // Include the stamped edge in the marginal-ray clearance at the iris.
    const cut=iris?irisOpening(mm,fraction)+.009-.029*Math.max(0,1-fraction/.02):
      cam.closed+(12.265-cam.closed)*fraction
    openingRadius=Math.max(0,cut-.009)
    ring.userData.openingRadius=openingRadius
    const angle=cam.angle(cut)
    for(const joint of pivots)joint.rotation.z=angle
    track.rotation.z=(iris?irisPhase(angle):shutterPhase(angle)).phase
  }
  drive(iris?.5:0)
  return {ring,drive,cover,track,pivots,get radius(){return openingRadius},get fraction(){return previous}}
}
