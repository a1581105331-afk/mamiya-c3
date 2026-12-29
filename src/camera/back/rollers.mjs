// The rear assembly is in millimetres. Local Z of a turned part is
// its axis, so these machining profiles also define the bearing bores.
import * as T from 'three'
import {millFinish} from '../../render/lighting.mjs'
import {screwThread} from '../threads.mjs'
import {feed,roll,spool} from '../transport/stock.mjs'

function turn(parent,name,material,profile,z=0,reverse=false,sides=80){
  const curve=profile.map(a=>new T.Vector2(...a))
  const g=new T.LatheGeometry(curve,sides).rotateX(Math.PI/2)
  const part=new T.Mesh(g,material)
  if(reverse)part.rotation.y=Math.PI
  part.position.z=z
  part.name=name
  parent.add(part)
  return part
}
function mirror(profile){
  const half=profile.slice().reverse().map(([r,z])=>[r,-z])
  return half.concat(profile)
}
const metal=(color,roughness,metalness=.935,mode='turned')=>
  millFinish(new T.MeshStandardMaterial({color,metalness,roughness}),mode)
export const guideRadius=1.488

export function guideRoller(parent,top,group){
  const y=feed.centre+(top?feed.guide:-feed.guide)
  const base=group(parent,0,y,feed.roller)
  base.name=top?'120 · upper roller':'120 · lower roller'
  base.rotation.y=Math.PI/2
  const finish=metal(0xd6d1ce,.184,.952,'chrome')
  const sleeve=metal(0x434349,.302,.688,'grain')
  const seat=metal(0xa7a29a,.305)
  // Narrow necks terminate in smaller-diameter journals. The shoulders
  // stay outside the running edge of the widest paper.
  const end=roll.paperWidth*.5+.275
  const profile=mirror([[guideRadius,end],[guideRadius,32.384],[1.482,32.45],
    [1.459,32.501],[1.411,32.541],[1.363,32.55],[1.301,32.555],
    [1.291,32.585],[1.29,32.867],[1.264,32.89],[.801,32.895],
    [.757,32.944],[.752,34.702],[.713,34.761],[0,34.761]])
  const drum=turn(base,'Guide · barrel and journals',finish,profile,0,false,96)
  for(const dir of [-1,1]){
    turn(base,'Guide · bearing',seat,[
      [.803,32.956],[1.169,32.956],[1.259,32.976],[1.321,33.01],
      [1.353,33.091],[1.357,33.351],[1.283,33.395],[1.112,33.421],
      [1.11,34.84],[1.04,34.907],[.803,34.908],[.797,34.887],
      [.797,32.983],[.803,32.956]],0,dir<0)
    turn(base,'Guide · end socket',sleeve,[
      [1.16,33.466],[1.41,33.466],[1.454,33.51],[1.482,33.571],
      [1.487,34.448],[1.626,34.507],[1.69,34.59],[1.693,35.57],
      [0,35.57],[0,34.987],[1.16,34.987],[1.16,33.466]],0,dir<0)
  }
  let initial=0
  return (gate,threaded)=>{
    if(!threaded){initial=drum.rotation.z;return}
    const start=top?feed.guide:-feed.guide
    const length=T.MathUtils.clamp(gate-start,0,roll.total)
    drum.rotation.z=initial-length/guideRadius
  }
}


// IMG_4502 / 4503 show the exposed serrated disc, journal and nut.
// Its swept position under the roll is a fitted contact model.
const trackZ=-10.698,gageX=-28.863,gageR=7.744
const idle=feed.centre+37.59
export function measuringWheel(parent,tools){
  const {group,ridge}=tools
  const carriage=group(parent,0,idle,trackZ)
  carriage.name='120 · measuring shaft'
  carriage.rotation.y=Math.PI/2
  const drum=group(carriage)
  const silver=metal(0xc2bfba,.318,.816,'grain')
  const nickel=metal(0xa9a49b,.29)
  const milled=metal(0xaaa69c,.265,.833,'grain')
  const dark=metal(0x4d4a46,.341,.703,'grain')
  turn(drum,'Measuring shaft · spindle',silver,[
    [0,-28.211],[1.791,-28.211],[1.799,-27.391],[1.76,-27.205],
    [1.685,-27.153],[1.66,-26.613],[1.405,-26.57],[1.37,-26.531],
    [1.361,-26.46],[1.361,28.127],[1.351,28.168],[1.28,28.274],
    [1.166,28.348],[1.052,28.382],[.739,28.417],[.681,28.491],
    [.681,35.32],[.613,35.393],[0,35.393]])
  const gear=ridge(drum,milled,0,0,gageX,gageR,1.304,71,.272)
  gear.name='Measuring shaft · serrated rim'
  const screwG=screwThread({major:.861,pitch:.365,depth:.121,outer:true,steps:24,from:-35.372,to:gageX-.652})
  tools.shape(drum,screwG,dark).name='Measuring shaft · threaded journal'
  for(const [sign,x] of [[-1,gageX-.652],[1,gageX+.652]]){
    turn(drum,'Measuring shaft · face ring',nickel,[
      [5.96,-.006],[6.158,.006],[6.211,.028],[6.246,.049],[6.318,.06],[6.43,.015],[6.47,-.006]
    ],x,sign<0,102)
  }
  for(const dir of [-1,1]){
    const inner=dir<0?.909:.726
    turn(carriage,'Measuring shaft · sliding bush',dark,[
      [inner,34.963],[1.22,34.963],[1.337,34.987],[1.463,35.061],
      [1.486,35.133],[1.486,35.542],[1.399,35.609],[0,35.609],
      [0,35.47],[inner,35.47],[inner,34.963]
    ],0,dir<0)
    for(const bank of [-1,1]){
      tools.box(parent,dark,dir*35.541,25.1,trackZ+bank*1.728,.167,14.88,.397,.041)
        .name='Meter · bearing track'
    }
  }
  const axis=new T.Vector3()
  let initial=0
  // The exterior of the winding drives the small wheel in the
  // opposite sense to the core. Relieve it when a flange passes.
  return (spindle,radius,web)=>{
    let h=idle
    if(Math.abs(spindle.position.y-feed.upper)<6&&spindle.position.z<7){
      axis.set(1,0,0).applyQuaternion(spindle.quaternion)
      const {x,y,z}=spindle.position
      function ride(at,r){
        const along=(at-x)/axis.x
        const dz=z+axis.z*along-trackZ
        h=Math.min(h,y+along*axis.y-Math.sqrt(Math.max(0,r*r-dz*dz)))
      }
      ride(gageX,gageR+radius+.092)
      if(x<-.91)ride(-spool.half+x,spool.flange+.946+.68*T.MathUtils.smoothstep(-x,.91,1.71))
      for(const sign of [-1,1]){
        ride(sign*spool.inside+x,spool.flange+.946)
        ride(sign*spool.half+x,spool.flange+.946)
      }
    }
    carriage.position.y=h
    if(!web){initial=drum.rotation.z;return}
    const d=Math.max(0,Math.min(roll.total,web.b.s)-feed.tip)
    drum.rotation.z=initial+(d+web.extra*web.b.r)/gageR
  }
}

// A stepped section in the upper wall and the two cheeks accommodates
// the return of the meter. Recesses are behind the uninterrupted 56 mm
// mask and are narrower on the plain end of the spindle.
export function slottedWall(parent,finish,x1,x2,y1,y2,z1,z2,left,right,root,r=.113){
  const s=new T.Shape()
  const pts=[[z1+r,y1+r],[z2-r,y1+r],[z2-r,y2-r],
    [right+r,y2-r],[right+r,root-r],[left-r,root-r],[left-r,y2-r],[z1+r,y2-r]]
  for(const [i,p] of pts.entries())s[i?'lineTo':'moveTo'](...p)
  s.closePath()
  const geo=new T.ExtrudeGeometry(s,{depth:x2-x1-2*r,bevelThickness:r,
    bevelSize:r,bevelSegments:3}).rotateY(-Math.PI/2)
  const wall=new T.Mesh(geo,finish)
  wall.position.x=x2-r
  wall.name='Well · shaft recess'
  parent.add(wall)
}
export function castWell(root,finish,box){
  const low=-28.71,high=-.57,half=28.1
  const opening=2.081
  const bite=trackZ-opening,lid=trackZ+opening
  const land=(x1,x2,y1,y2,z1,z2)=>{
    box(root,finish,(x1+x2)/2,(y1+y2)/2,(z1+z2)/2,x2-x1,y2-y1,z2-z1,.099)
      .name='Gate · light well'
  }
  land(-32.34,32.34,-30.24,-half,low,high)
  slottedWall(root,finish,half,32.34,-half,30.24,low,high,bite,lid,23.42)
  slottedWall(root,finish,-32.34,-29.735,-half,30.24,low,high,bite,lid,23.42)
  slottedWall(root,finish,-29.735,-half,-half,30.24,low,high,trackZ-8.067,trackZ+8.067,17.019)
  land(-half,half,half,30.24,low,bite)
  land(-half,half,half,30.24,lid,high)
}
