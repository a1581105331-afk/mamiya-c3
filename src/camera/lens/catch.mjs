import {parkedStandard,railX} from '../dimensions.mjs'
// Mamiya C3, no. 23 and 24. The body pin pushes the SHORT lower end of
// the stop. The upper end backs out of the wire seat, not out of the body.
// X is camera left, +Z is towards the subject. All sizes in mm, estimated
// from IMG_4473, 4480, 4486 and 4496–97. See the C series summary §5.1.
const axisZ=-5.56, axisY=54.02, pinY=44.72, heel=-3.9
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>clamp(x)**2*(3-2*clamp(x))
export const catchTiming={safety:365,catch:790,unlock:330}

// Coordinate u along Z, v along Y relative to the pivot. A small rounded
// contact land sits just beneath the end of the 1.58 mm spring wire.
// Round the land about its actual bearing. A square-ended lever would
// lift the spring as the projecting corner sweeps under the wire.
export const stopFace=Array.from({length:13},(_,i)=>{
  const u=1.15+i*3.01/12
  return [u,Math.sqrt(10.205**2-u*u)]
})
export const seatZ=-3.05, seatY=64.89
export const hingeX=-33.18,hingeZ=3.091
// The same contour is used by the side casting and the clearance check.
// Coordinates here use the cheek origin, one mm behind the panel origin.
export function catchSlot(line,round){
  const back=seatZ+1
  line(.63,62.38);line(back+2.02,62.38)
  round(back+1.65,62.38,back+1.65,62.78)
  line(back+1.65,seatY)
  round(back+1.65,seatY+1.7,back,seatY+1.7)
  round(back-1.79,seatY+1.7,back-1.79,seatY)
  line(back-1.79,62.28)
  round(back-1.79,59.21,back+.92,59.21)
  line(.77,59.21)
}

export function interlockPose(extension,unlocked,slide,stroke){
  const engaged=extension<=.04
  const angle=.466*ease(engaged?Math.min(unlocked,slide):0)
  // The back of the follower is straight. Compute its intersection with
  // the stationary plunger at pinY rather than keyframing two moving parts.
  const face=axisZ+(heel-.081-.82-(pinY-axisY)*Math.sin(angle))/Math.cos(angle)+.82
  const pinTip=parkedStandard+face-.31*(1-ease(unlocked))
  const arm=engaged&&angle>.465?clamp(stroke):0
  const drop=ease(arm/.22)*(1-ease((arm-.36)/.115))
  const turn=ease((arm-.22)/.78)
  // Bare C3 front and three-quarter photographs bound the two free
  // arms independently. The preloaded lower toe stays seated until
  // rotation at the top has taken up the twist in the vertical shaft.
  const swing=-2.022*turn,freeTwist=.865
  const lower=-Math.max(0,-swing-freeTwist)
  const rise=ease((arm-.361)/.134)
  // Lift past the filter and fitted twin cap. Once clear of both
  // barrels, allow the unloaded limb to settle.
  const lift=8.92*rise-10.55*ease((turn-.704)/.268)
  return {angle,pinTip,drop,turn,rise,down:Math.atan2(-4.09*drop+lift,railX-hingeX),swing,lower}
}

export function buildCatchStop(body,panel,tools){
  const {T,group,mat,shape,box,disk,ring,rolledPlate,nickel,silver,satin,chrome,black,half,pi,tau}=tools
  // Left in the photo of the inside of the cheek is the rear of the body.
  const wall=group(panel,railX-2.71,axisY,axisZ,'safety')
  wall.rotation.y=-half
  wall.name='23 · Inside of slotted standard'
  const blueSteel=mat(0x29282b,.67,.325)
  const cutaway=mat(0xb1864a,.62,.34,{emissive:0x633d1c,emissiveIntensity:.74})
  const spring=mat(0xb5a58d,.84,.245)
  const swivel=group(wall)
  swivel.name='Pivoting wire stop'
  const path=new T.Shape()
  path.moveTo(heel,-10.54)
  path.lineTo(heel,-6.17)
  path.quadraticCurveTo(-3.62,-4.03,-2.19,-1.34)
  path.lineTo(-1.29,5.97)
  path.lineTo(.32,9.2)
  for(const p of stopFace)path.lineTo(...p)
  path.lineTo(4.13,8.75)
  path.lineTo(2.96,8.39)
  path.lineTo(2.05,1.48)
  path.quadraticCurveTo(2.57,-.6,1.29,-1.92)
  path.lineTo(-1.78,-9.71)
  path.quadraticCurveTo(-2.15,-11.02,-3.12,-11.09)
  path.quadraticCurveTo(-3.9,-11.12,heel,-10.54)
  path.closePath()
  const bore=new T.Path()
  bore.absarc(0,0,1.085,0,tau,true)
  path.holes.push(bore)
  const cam=rolledPlate(swivel,blueSteel,path,0,.82,.081)
  cam.name='Single-sided stop plate'
  // Inner cheek bearing, shouldered cross pin, washer and lower spring post.
  const backing=box(wall,black,-1.51,-1.15,-.88,6.39,15.34,1.66,.53)
  backing.name='Inner mounting block'
  disk(wall,satin,0,0,-1.45,1.36,.51,1.23)
  disk(wall,nickel,0,0,-1.74,.81,.16,.94)
  ring(wall,chrome,0,0,-1.73,1.13,.082)
  disk(wall,nickel,0,0,.67,1.04,3.9)
  disk(wall,satin,0,0,1.27,2.12,.68,2.21)
  ring(wall,nickel,0,0,1.57,1.97,.113)
  disk(wall,chrome,0,0,2.58,1.39,.32,1.52)
  disk(wall,satin,0,0,2.82,1.17,.26,1.32)
  box(wall,black,0,0,2.97,1.76,.22,.08,.024).rotation.z=.48
  // The small spring anchor is on the inward side of the rocker.
  box(wall,black,.12,-2.26,1.149,1.87,5.87,.32,.15).rotation.z=.056
  disk(wall,nickel,.26,-4.53,1.812,.78,1.29)
  disk(wall,satin,.26,-4.53,2.46,1.03,.47,1.16)
  ring(wall,chrome,.26,-4.53,2.68,.88,.092)
  const wire=(owner,pts,r)=>{
    const curve=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)))
    shape(owner,new T.TubeGeometry(curve,pts.length*3,r,9,false),spring)
  }
  const coil=[]
  for(let i=0;i<=63;i++){
    const a=-.67+tau*1.105*i/63
    coil.push([1.39*Math.cos(a),1.39*Math.sin(a),1.81+.418*i/63])
  }
  wire(wall,[[1.41,-5.35,1.81],[1.25,-4.34,1.81],[1.09,-1.59,1.81],...coil],.158)
  wire(swivel,[[1.39,-.04,2.2],[1.41,1.13,2.19],[2.28,7.44,1.77],[2.39,8.97,1.66],[2.17,9.26,.95]],.157)

  // This is the projecting tab visible BELOW the long guide in IMG_4473.
  // It must remain on the body as the standard extends for close focus.
  const socket=group(body,railX-3.12,pinY,parkedStandard-11.38,'safety')
  socket.name='Body-mounted interlock plunger'
  box(socket,black,0,0,-.22,4.91,5.62,2.28,.69)
  box(socket,nickel,0,0,.7,3.66,4.56,.73,.41)
  box(socket,black,0,0,1.1,2.68,3.76,.47,.32)
  const plunger=group(socket)
  box(plunger,satin,0,0,-4.96,1.89,3.11,7.59,.28)
  const tip=disk(plunger,silver,0,0,-.82,.82,1.89)
  tip.rotation.y=half
  return (pose,section)=>{
    backing.visible=!section
    cam.material=section?cutaway:blueSteel
    swivel.rotation.z=pose.angle
    plunger.position.z=pose.pinTip-socket.position.z
  }
}
