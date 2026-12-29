import * as T from 'three'
import {millFinish} from '../render/lighting.mjs'
import {embossHide} from '../materials/hide-relief.mjs'
import {cheekZ,crankZ} from './dimensions.mjs'

const tau=2*Math.PI
export const swingAxis=9.48

// Cut the side covering back under the skirt, and carry the spindle
// through the rigid cheek. +X is toward the lenses, +Z out of the body.
export function crankSeat(outline,leather){
  outline.holes.push(new T.Path().absarc(crankZ-cheekZ,3,leather?15.3:4.49,0,tau,true))
}

function circular(p,m,name,points,n=128){
  const g=new T.LatheGeometry(points.map(a=>new T.Vector2(...a)),n).rotateX(Math.PI/2)
  // At a closed end each pair of meridians shares a pole. Keep the
  // fan only, never the other zero-area triangle of that quadrilateral.
  if(points.some(([r])=>!r)){
    const pole=i=>Number(points[i%points.length][0]===0)
    const src=g.index.array,out=[]
    for(let i=0;i<src.length;i+=3){
      const a=src[i],b=src[i+1],c=src[i+2]
      if(pole(a)+pole(b)+pole(c)<2)
        out.push(a,b,c)
    }
    g.setIndex(out)
  }
  const part=new T.Mesh(g,m)
  part.name=name
  p.add(part)
  return part
}
function stock(color,metalness,roughness,mode){
  return millFinish(new T.MeshStandardMaterial({color,metalness,roughness}),mode)
}
const burnished=stock(0xc7c4bc,.92,.249,'turned')
const bright=stock(0xcfcac1,.851,.295,'grain')
const rim=stock(0x323234,.72,.306,'enamel')
const black=stock(0x181819,.468,.371,'enamel')
const pin=stock(0x85807a,.908,.292,'turned')

// IMG_4482 shows the flank sweeping inward. In IMG_4501 the outer
// shoulder, outer lip and leather edge have radii about 303, 257 and
// 240 image pixels respectively. Allow for the proud face in perspective.
export function crankHousing(k,skin){
  k.name='Crank · bearing housing'
  circular(k,rim,'Crank · foot',[
    [14.814,-.867],[14.865,-.817],[14.865,.143],[15.775,.143],
    [15.908,.152],[15.997,.227],[16.015,.32],[16.015,.429],[15.968,.502],
    [15.878,.539],[4.554,.539],[4.525,.531],[4.525,-.865],[14.814,-.867]
  ])
  circular(k,stock(0xb0afa9,.919,.302,'grain'),'Crank · tapered skirt',[
    [15.723,.551],[15.775,.594],[15.79,.68],[15.757,.801],
    [13.441,6.077],[13.356,6.214],[13.284,6.293],[12.486,6.293],
    [12.453,6.18],[12.453,5.856],[12.403,5.818],
    [4.544,5.818],[4.521,5.763],[4.521,.551],[15.723,.551]
  ])
  circular(k,burnished,'Crank · machined flat rim',[
    [13.286,6.299],[13.296,6.316],[13.241,6.372],[13.189,6.398],
    [13.153,6.4],[12.504,6.4],[12.446,6.392],[12.416,6.366],
    [12.412,6.342],[12.442,6.299],[13.286,6.299]
  ])
  circular(k,pin,'Crank · bearing bush',[
    [4.074,-2.335],[4.078,-2.267],[4.078,.431],[4.394,.446],[4.431,.474],[4.431,5.791],
    [4.414,5.809],[2.12,5.809],[2.056,5.738],[2.056,5.266],
    [3.353,5.266],[3.353,-2.242],[3.434,-2.335],[4.074,-2.335]
  ])
  const edge=new T.Shape()
  edge.absarc(0,0,12.307,0,tau)
  const x=5.11,y=7.731
  edge.holes.push(new T.Path().absarc(x,y,2.178,0,tau,true))
  edge.holes.push(new T.Path().absarc(0,0,2.244,0,tau,true))
  const g=new T.ExtrudeGeometry(edge,{depth:.313,bevelThickness:.038,bevelSize:.043,bevelSegments:3,curveSegments:48})
  const inlay=new T.Mesh(embossHide(g,edge,.351,25,25,true),skin)
  inlay.position.z=5.864;inlay.name='Crank hub hide';k.add(inlay)
  const plug=new T.Group()
  plug.name='Crank · inset'
  plug.position.set(x,y,0);k.add(plug)
  circular(plug,rim,'Crank · rolled inset rim',[
    [2.101,5.835],[2.101,6.196],[2.076,6.268],[2.009,6.35],
    [1.954,6.39],[1.899,6.387],[1.835,6.336],[1.781,6.194],
    [1.781,5.835],[2.101,5.835]
  ],64)
  circular(plug,black,'Crank · inset centre',[
    [0,5.836],[1.735,5.836],[1.735,6.136],[1.657,6.161],[0,6.175]
  ],64)
}

// A transverse pin through both pierced lugs and the central tongue.
// Use the same centre for the bore and the transformation of the fork.
const transverse=new T.Matrix4().makeBasis(
  new T.Vector3(0,1,0),new T.Vector3(0,0,1),new T.Vector3(1,0,0))
function drilled(p,m,name,path,offset,width,bevel){
  path.holes.push(new T.Path().absarc(0,0,.835+bevel,0,tau,true))
  const g=new T.ExtrudeGeometry(path,{depth:width-2*bevel,bevelThickness:bevel,bevelSize:bevel,
    curveSegments:28,bevelSegments:4,steps:1}).applyMatrix4(transverse)
  const part=new T.Mesh(g,m)
  part.name=name;part.position.x=offset+bevel
  p.add(part)
}
export function crankHinge(axle){
  const lower=-swingAxis
  circular(axle,rim,'Crank · rotating spindle',[
    [0,lower-2.272],[3.185,lower-2.272],[3.273,lower-2.216],[3.273,lower+5.146],
    [3.166,lower+5.205],[2.009,lower+5.205],[1.924,lower+5.256],
    [1.924,lower+6.724],[1.856,lower+6.785],[0,lower+6.785]
  ])
  const saddle=new T.Shape()
  saddle.moveTo(-2.062,-2.559)
  saddle.lineTo(1.362,-2.559)
  saddle.lineTo(1.362,.891)
  saddle.quadraticCurveTo(1.362,1.26,.955,1.26)
  saddle.lineTo(-2.565,1.26)
  saddle.lineTo(-2.565,-.359)
  saddle.lineTo(-2.062,-1.737)
  saddle.closePath()
  drilled(axle,bright,'Crank · pierced tongue',saddle,-3.526,7.052,.118)
  const joint=new T.Group()
  joint.name='Machined hinge tongue';joint.position.y=-.655
  axle.add(joint)
  const frame=new T.Shape()
  frame.moveTo(-3.348,-1.91);frame.lineTo(3.348,-1.91)
  frame.lineTo(3.348,1.91);frame.lineTo(-3.348,1.91);frame.closePath()
  frame.holes.push(new T.Path().absarc(0,0,1.886,0,tau,true))
  const top=new T.ExtrudeGeometry(frame,{depth:.18,bevelThickness:.055,bevelSize:.055,bevelSegments:4,curveSegments:40})
  const seat=new T.Mesh(top,bright)
  seat.name='Crank · tongue crown';seat.position.z=1.446
  joint.add(seat)
  const cuts=[[0,1.399],[1.799,1.399],[1.804,1.608],[1.753,1.665]]
  for(let j=0;j<9;j++){
    const r=1.736-.168*j
    cuts.push([r,1.674],[r-.049,1.661],[r-.079,1.634],[r-.137,1.653])
  }
  cuts.push([.222,1.677],[.157,1.684],[0,1.684])
  circular(joint,burnished,'Crank · concentric tool cuts',cuts,96)
  const spindle=new T.Group()
  spindle.name='Crank · pivot';spindle.rotation.y=Math.PI/2
  axle.add(spindle)
  circular(spindle,pin,'Crank · cross pin',[
    [0,-7.142],[.531,-7.142],[.592,-7.164],[.632,-7.231],[.708,-7.219],
    [.765,-7.156],[.765,7.156],[.708,7.219],[.632,7.231],[.592,7.164],[.531,7.142],[0,7.142]
  ],56)
}


// Pierce the tapered strap where the return has reached its flat. Keep
// the small linear change of thickness across the hole on both cheeks.
export function drillStrap(pts,uv,tri,start,end,distance){
  const count=80
  const at=i=>new T.Vector2(pts[i*3],pts[i*3+1])
  function loop(side,r,cut){
    const ids=[]
    for(let j=0;j<count;j++){
      const a=tau*j/count,x=r*Math.cos(a),y=r*Math.sin(a)-distance
      ids.push(pts.length/3)
      pts.push(x,y,-4.03+side*(1.735+.004*y-cut))
      uv.push(x/15+.5,-y/55)
    }
    return ids
  }
  function face(side,first,last){
    const outline=[start+first,start+last,end+last,end+first]
    const hole=loop(side,1.349,0)
    const ids=[...outline,...hole]
    for(const [a,b,c] of T.ShapeUtils.triangulateShape(outline.map(at),[hole.map(at)])){
      if(side>0)tri.push(ids[a],ids[b],ids[c])
      else tri.push(ids[a],ids[c],ids[b])
    }
  }
  face(1,5,6);face(-1,18,17)
  const walls=[loop(1,1.349,0),loop(1,1.236,.113),loop(-1,1.236,.113),loop(-1,1.349,0)]
  for(let i=1;i<walls.length;i++)for(let j=0;j<count;j++){
    const k=(j+1)%count,a=walls[i-1],b=walls[i]
    tri.push(a[j],a[k],b[k],a[j],b[k],b[j])
  }
}

export function crankRoller(grip){
  // Riveted shoulder pin, undercut collar, retaining flange and end cup.
  // Leave air between those surfaces and the inside of the free roller.
  circular(grip,pin,'Crank · grip spindle',[
    [0,-8.976],[.338,-8.99],[1.971,-8.99],[2.335,-8.945],[2.445,-8.867],
    [2.481,-8.773],[2.481,-8.348],[2.364,-8.304],[1.354,-8.304],[1.296,-8.245],
    [1.296,-3.504],[1.351,-3.443],[3.247,-3.443],[3.371,-3.405],[3.411,-3.322],
    [3.411,-3.182],[3.357,-3.048],[2.714,-2.996],[2.627,-2.906],[2.627,-1.721],
    [2.546,-1.641],[1.204,-1.641],[1.149,-1.607],[1.149,1.641],
    [1.674,1.654],[1.704,1.699],[1.668,1.731],[1.467,1.812],
    [.97,1.858],[.475,1.868],[.218,1.857],[.111,1.79],[0,1.78]
  ],96)
  circular(grip,burnished,'Crank · eyelet',[
    [2.108,1.588],[2.179,1.633],[2.18,1.685],[2.121,1.771],[2.037,1.808],
    [1.899,1.808],[1.831,1.774],[1.781,1.717],[1.74,1.599],[1.246,1.599],
    [1.197,1.586],[2.108,1.588]
  ],96)
  const profile=[
    [3.936,-8.983],[4.06,-8.965],[4.172,-8.903],[4.234,-8.827],
    [4.266,-8.732],[4.271,-8.63],[4.277,-8.587],[4.417,-8.481],
    [4.513,-8.343],[4.513,-3.951],[4.484,-3.882],[4.367,-3.748],
    [4.24,-3.639],[4.136,-3.574],[3.902,-3.522],[1.546,-3.522],
    [1.403,-3.612],[1.403,-8.117],[1.514,-8.196],[2.622,-8.196],
    [2.622,-8.898],[2.713,-8.983],[3.936,-8.983]
  ]
  const pitch=46
  const roller=circular(grip,bright,'Crank · free roller',profile,pitch*6)
  const g=roller.geometry,p=g.attributes.position
  // LatheGeometry keeps the profile in the inner index. Terminate
  // each flute on the two chamfers, keeping both rims uninterrupted.
  for(let i=0;i<p.count;i++){
    const row=i%profile.length,j=Math.floor(i/profile.length)%6
    const depth=[0,.14,.894,1,.32,.023][j]
    const amount=row===7?.174:row===10?.267:row===11?.137:row===8||row===9?.298:0
    const k=1-amount*depth/profile[row][0]
    p.setXYZ(i,p.getX(i)*k,p.getY(i)*k,p.getZ(i))
  }
  g.computeVertexNormals()
  return roller
}


// Continue the strap's rolled edges into one fork. The root has no
// transverse cap except across the small central slot. Both rounded ends
// are pierced for the SAME pin; there is no overlap at the transition.
export function continuousFork(pts,uv,tri,count){
  const s=-pts[1],w=pts[0],h=pts[5*3+2],outer=.49,inner=.153,throat=3.638
  const ref=i=>new T.Vector2(pts[3*i+1],pts[3*i+2])
  function point(x,y,z){
    const i=pts.length/3
    pts.push(x,y,z);uv.push(.5+x/15,-y/55)
    return i
  }
  function bridge(a,b,reverse,wrap=false){
    for(let j=0;j<a.length-(wrap?0:1);j++){
      const k=(j+1)%a.length
      if(reverse)tri.push(a[j],b[k],a[k], a[j],b[j],b[k])
      else tri.push(a[j],a[k],b[k], a[j],b[k],b[j])
    }
  }
  const slot=[],top=[],bottom=[]
  for(const sign of [-1,1]){
    const sections=[]
    // Each row gives the X position and the amount removed from the
    // journal's radius. Match all six vertices of the strap's outer fillet.
    for(let j=0;j<=4;j++){
      const a=Math.PI/2*j/4
      sections.push([throat+inner*(1-Math.cos(a)),inner*(1-Math.sin(a))])
    }
    for(let j=5;j>=0;j--){
      const a=Math.PI/2*j/5
      sections.push([w-outer*(1-Math.cos(a)),outer*(1-Math.sin(a))])
    }
    const rows=sections.map(([x,d],row)=>{
      const r=h-d,curve=[]
      const edge=row-5
      const low=edge<0?point(sign*x,-s,-r):sign>0?18+edge:17-edge
      const high=edge<0?point(sign*x,-s,r):sign>0?5-edge:6+edge
      curve.push(low)
      for(let j=0;j<=36;j++){
        const a=(j/36-.5)*Math.PI
        curve.push(point(sign*x,r*Math.cos(a),r*Math.sin(a)))
      }
      curve.push(high)
      return curve
    })
    for(let j=1;j<rows.length;j++)bridge(rows[j-1],rows[j],sign<0)
    const lip=rows.slice(0,5)
    const lo=lip.map(q=>q[0]),hi=lip.map(q=>q.at(-1))
    top.push(hi.at(-1));bottom.push(lo.at(-1))
    slot.push(...(sign<0?[...lo.reverse(),...hi]:[...hi.reverse(),...lo]))
    const circle=(x,r)=>Array.from({length:48},(_,i)=>point(sign*x,r*Math.cos(tau*i/48),r*Math.sin(tau*i/48)))
    const bore=[circle(throat,.89),circle(throat+.055,.835),circle(w-.084,.835),circle(w,.919)]
    for(let j=1;j<bore.length;j++)bridge(bore[j-1],bore[j],sign>0,true)
    for(const [row,cut,direction]of [[rows[0],bore[0],-sign],[rows.at(-1),bore.at(-1),sign]]){
      const loop=[...row,...cut]
      for(const [a,b,c]of T.ShapeUtils.triangulateShape(row.map(ref),[cut.map(ref)])){
        if(direction>0)tri.push(loop[a],loop[b],loop[c])
        else tri.push(loop[a],loop[c],loop[b])
      }
    }
  }
  const cap=slot.map(i=>point(pts[3*i],-s,pts[3*i+2]))
  for(const [a,b,c]of T.ShapeUtils.triangulateShape(cap.map(i=>new T.Vector2(pts[3*i],pts[3*i+2])),[]))
    tri.push(cap[a],cap[c],cap[b])
  for(const [a,b,c,d]of [[5,top[1],top[0],6],[17,bottom[0],bottom[1],18]]){
    tri.push(a,b,a+count,b,c,a+count,c,d+count,a+count,c,d,d+count)
  }
}


// One drawn seat with a turned floor. Only the back and lip are visible
// behind the roller from the outside. The relief follows the crank-side
// slide right through its travel.
export function gripSocket(pocket,floor){
  const wall=stock(0xbfbdb7,.852,.324,'turned')
  const path=[[0,floor-.142],[5.415,floor-.142],[5.503,floor-.128],
    [5.539,floor-.062],[5.574,floor+.057],[5.579,floor+.24],
    [5.605,2.97],[5.635,3.135],[5.721,3.167],[6.043,3.167],[6.138,3.208],
    [6.184,3.269],[6.165,3.336],[6.116,3.391],[6.025,3.417],
    [5.843,3.417],[5.735,3.365],[5.625,3.259],[5.535,3.088],
    [5.436,2.847],[5.266,1.289],[5.218,floor+.396],[5.181,floor+.274],
    [5.117,floor+.209],[5.071,floor+.179],[4.935,floor+.122],
    [4.463,floor+.086],[3.418,floor+.043],[1.64,floor+.011],[0,floor]]
  circular(pocket,wall,'Recess floor',path,96)
}


// The upper corner of the lower casting is cropped by the socket bore.
// Construct the two meeting circular arcs from the mounting datums.
export function lowerBoss(side,metal,x,y,px,py,clear){
  const r=15.84,dx=px-x,dy=py-y,d=Math.hypot(dx,dy),a=Math.atan2(dy,dx)
  const half=Math.acos((d*d+r*r-clear*clear)/(2*d*r))
  const cut=Math.acos((d*d+clear*clear-r*r)/(2*d*clear))
  const profile=new T.Shape()
  profile.absarc(0,0,r,a+half,a+tau-half)
  profile.absarc(dx,dy,clear,a+Math.PI+cut,a+Math.PI-cut,true)
  profile.closePath()
  const g=new T.ExtrudeGeometry(profile,{depth:5.338,bevelThickness:.051,bevelSize:.043,curveSegments:64,bevelSegments:2})
  const base=new T.Mesh(g,metal)
  base.position.set(x,y,-5.969)
  base.name='Crank · socket clearance'
  side.add(base)
}

