// Front release, IMG_4470/4484. The vertical slide carries a round
// follower. Its centre is measured relative to the taking optical axis.
// On contact the upper face of the SEIKO lever must remain tangent to
// the roller as it moves along the lever. Coordinates in millimetres.
import * as T from 'three'
import {millFinish} from '../render/lighting.mjs'
const tilt=.30,roller=1.79,rx=22.61,ry=25.89,clearance=.31
const height=(ry-clearance)*Math.cos(tilt)-rx*Math.sin(tilt)-roller
export const releaseStroke=5.2
export const releaseSlot={a:.539,b:1.035,z0:1.251,z1:2.346}
export function tripAngle(depression){
  const y=ry-Math.max(0,Math.min(releaseStroke,depression))
  return Math.max(0,tilt+Math.atan2(rx,y)-Math.acos((height+roller+.004)/Math.hypot(rx,y)))
}
// The stationary shutter casing is pierced behind the speed band. Keep
// the narrow lands on both sides of the lever and the two radial walls.
export function shutterSkirt(parent,metal,wide,shape,turned){
  const r=wide?25.87:27,bore=wide?24.23:24.24,end=wide?2.698:2.40
  const {a,b,z0,z1}=releaseSlot
  const arc=(outer,inner,from,to)=>{
    const s=new T.Shape()
    s.absarc(0,0,outer,from,to)
    s.absarc(0,0,inner,to,from,true)
    s.closePath()
    return s
  }
  const section=arc(r-.024,bore+.024,Math.PI/2+b+.001,Math.PI*2.5+a-.001)
  const cut=new T.ExtrudeGeometry(section,{depth:z1-z0-.048,bevelThickness:.024,
    bevelSize:.024,bevelSegments:2,curveSegments:80})
  shape(parent,cut,metal,0,0,z0+.024).name='Shutter casing · release window'
  for(const [p,q] of [[0,z0],[z1,end]]){
    const e=Math.min(.046,(q-p)*.31)
    turned(parent,metal,[[r-e,p],[r,p+e],[r,q-e],[r-e,q],[bore,q],[bore,p],[r-e,p]]).name='Shutter casing · window lip'
  }
}
export function lensTrip(set,mm,group,mat,rolledPlate){
  const direct=group(set,0,-16,2.961,'trip')
  direct.name='Lens release lever'
  const mount=group(direct)
  mount.rotation.z=-tilt
  const y=height-.079
  const path=new T.Shape()
  path.moveTo(-19.64,y);path.lineTo(-29.65,y)
  path.bezierCurveTo(-30.43,y,-30.773,y-.542,-30.66,y-1.007)
  path.bezierCurveTo(-30.511,y-1.58,-29.78,y-1.727,-29.18,y-1.81)
  path.lineTo(-22.12,y-3.038)
  path.quadraticCurveTo(-20.921,y-3.211,-20.40,y-2.721)
  path.lineTo(-19.39,y-.532);path.quadraticCurveTo(-19.171,y,-19.64,y)
  const nickel=millFinish(mat(mm===80?0xc8c4bc:0xd6d4cd,.86,.263),'grain')
  const blade=rolledPlate(mount,nickel,path,0,.742,.079)
  blade.name='Lens trip · ground contact face'
  return direct
}
