// The engraved collars and their moving parts use a common angle measured
// clockwise from twelve, seen from the front of the lens board. In the
// photographs IMG_4473, 4485 and 4500 M is level with 125 at the red mark.
import * as T from 'three'
import {millFinish} from '../../render/lighting.mjs'
import {slottedHead} from '../scale.mjs'

export const indexAngle=1.23, speedPitch=.203, irisPitch=.182
export const syncAngle={M:indexAngle,X:indexAngle+speedPitch}
// The silver front-reading dial has a fixed iris scale and a moving
// pointer. Its first interval goes from 3.5 to 4, a short interval.
export const silverDial=Object.freeze({
  index:1.025,speed:.1394,rest:.286,stroke:.791,irisStart:-2.227,first:.087,pitch:.157,
  sync:Object.freeze({M:.826,X:1.013})
})
export function irisPosition(i){
  const {irisStart,first,pitch}=silverDial
  return irisStart+first*Math.min(i,1)+pitch*Math.max(0,i-1)
}
export function irisIndex(angle){
  const {irisStart,first,pitch}=silverDial
  const offset=angle-irisStart
  return offset<=first?offset/first:1+(offset-first)/pitch
}
export const speedBand={z:6.89,height:3.759,r:25.87}
export const irisBand={z:11.666,height:4.272,r:25.86}
export const syncBand={z:1.349,height:2.698,r:26.07}

const pi=Math.PI
export function syncPaddle(bottom,enamel,{group,shape,rolledPlate,disk,dark,mat}){
  const handle=group(bottom,0,0,.357,'mx')
  handle.name='M-X switch'
  handle.rotation.z=-syncAngle.X
  // A curved, cranked tongue. The filed grip is above the small nose,
  // clear of both letters. The tongue rides just behind the numbered drum.
  const arc=(x,r)=>new T.Vector2(r*Math.sin(x/26.4),r*Math.cos(x/26.4))
  const profile=[[-8.383,26.294],[-8.334,27.49],[-8.19,27.781]]
  for(let k=0;k<6;k++){
    const x=-8.05+k*.72
    profile.push([x,27.82],[x+.218,28.053],[x+.458,28.053],[x+.637,27.82])
  }
  profile.push([-3.704,27.779],[-3.531,27.58],[-3.51,27.213],[-1.762,27.213],[-1.66,27.64],
    [-1.314,27.92],[.856,27.92],[1.196,27.651],[1.196,26.29],[1.03,26.2])
  for(let x=.93;x>-8.14;x-=.51)profile.push([x,26.2])
  profile.push([-8.18,26.2])
  const path=new T.Shape(profile.map(([x,y])=>arc(x,y)))
  path.closePath()
  rolledPlate(handle,enamel,path,-.155,.476,.074).name='M-X · serrated slide'
  const nose=group(handle,0,27.354,0)
  nose.rotation.x=-pi/2
  const nib=new T.Shape([[1.05,-.314],[.87,-.454],[.156,-.664],[-.191,-.664],[-1.08,-.501],
    [-1.24,-.34],[-1.25,.169],[1.046,.169]].map(v=>new T.Vector2(...v)))
  nib.closePath()
  rolledPlate(nose,enamel,nib,.063,.41,.07).name='M-X · index shoulder'
  const finish=millFinish(mat(0x777471,.9,.29),'turned')
  slottedHead(nose,0,-.249,.563,.369,-.556,{T,group,shape,disk,dark,pi,mat:()=>finish})
  return handle
}

export function cockingRing(cock,{rolledPlate,ridge,turned,satin,chrome,silver},mm){
  // Arm and annulus cut as one continuous piece. The operating roller
  // must clear the fluted speed sectors, even with the dial between stops.
  const black=mm===80
  const base=black?4.243:4.041,high=black?4.945:5.091
  const outer=black?25.922:26.57,inner=black?25.57:25.642
  const centre=black?28.31:29.48,r=black?2.082:2.459
  const a=Math.asin(1.879/outer)
  const outline=new T.Shape()
  outline.absarc(0,0,outer,a,2*pi-a,false)
  outline.lineTo(centre+.293,-1.879)
  outline.quadraticCurveTo(centre+1.064,-1.754,centre+1.58,-1.293)
  outline.lineTo(centre+1.78,-.81)
  outline.lineTo(centre+1.78,.995)
  outline.quadraticCurveTo(centre+1.54,1.808,centre+.593,1.982)
  outline.lineTo(outer*Math.cos(a),1.879)
  outline.closePath()
  outline.holes.push(new T.Path().absarc(0,0,inner,0,2*pi,true))
  const part=rolledPlate(cock,black?millFinish(new T.MeshStandardMaterial({color:0x242427,roughness:.329,metalness:.65}),'turned'):satin,outline,base+.062,high-base-.124,.062)
  part.name='Cocking carrier · pressed arm'
  const end=black?12.31:11.318
  const baseZ=high+.062
  const sleeve=ridge(cock,chrome,centre,0,(baseZ+end)/2,r,end-baseZ,black?30:38,.203)
  sleeve.name='Cocking carrier · fluted roller'
  const ends=turned(cock,silver,[[0,high+.003],[r-.6,high+.003],[r-.39,baseZ-.018],[r-.393,baseZ],
    [r-.412,end],[r-.25,end+.009],[r-.133,end+.05],[r-.111,end+.106],[r-.14,end+.166],
    [r-.203,end+.197],[r-.291,end+.218],[r-.347,end+.19],[r-.441,end+.221],[.843,end+.249],[0,end+.257]])
  ends.position.x=centre
  ends.name='Cocking carrier · axle and crown'
  return ends
}

// IMG_4474/4483/4501. A pair of countersunk fasteners holds a curved
// saddle. The black thumb piece bends back over the separate speed drum.
export function irisHandle(aperture,paint,{group,shape,rolledPlate,disk,dark,mat}){
  const mount=group(aperture)
  mount.name='Iris · thumb lever'
  mount.rotation.z=.498
  const finish=millFinish(mat(0xa7a295,.89,.287),'grain')
  const end=.196
  const saddle=new T.Shape()
  saddle.absarc(0,0,26.407,pi-end,pi+end)
  saddle.absarc(0,0,25.992,pi+end,pi-end,true)
  saddle.closePath()
  rolledPlate(mount,finish,saddle,10.442,2.405,.101).name='Iris · curved saddle'
  for(const hand of [-1,1]){
    const screw=group(mount)
    screw.rotation.z=.15*hand
    const bed=group(screw,-26.537,0,irisBand.z)
    bed.rotation.y=-pi/2
    slottedHead(bed,0,0,0,.945,hand>0?.494:-.672,{T,group,shape,disk,dark,pi,mat:()=>finish})
  }
  const flap=new T.Shape()
  flap.moveTo(26.687,10.684)
  flap.lineTo(26.687,12.608)
  flap.lineTo(30.831,12.589)
  flap.quadraticCurveTo(31.248,12.589,31.248,12.199)
  flap.lineTo(31.248,5.152)
  flap.quadraticCurveTo(31.245,4.59,30.554,4.536)
  flap.lineTo(27.825,4.515)
  flap.lineTo(27.825,9.462)
  flap.quadraticCurveTo(27.825,10.574,26.687,10.684)
  flap.closePath()
  const part=rolledPlate(mount,paint,flap,0,3.611,.13)
  part.name='Iris · folded paddle'
  // The side walls taper towards the finger end. Keep the axial return
  // integral with the front lip so the rear view also has a closed edge.
  const attr=part.geometry.attributes.position
  for(let i=0;i<attr.count;i++){
    const r=attr.getX(i),z=attr.getY(i),side=attr.getZ(i)-1.8055
    const width=1.048-.433*Math.pow(Math.max(0,(r-27.73)/3.68),1.53)
    attr.setXYZ(i,-r,side*width,z)
  }
  attr.needsUpdate=true
  part.geometry.computeVertexNormals()
}
