import {millFinish} from '../render/lighting.mjs'
import {railX} from './dimensions.mjs'
// The lettering on this C3 uses a rounded V in the M, a high crossbar
// in the A, and a shallow double arc in the 3. Units are millimetres.
function inscription(T,face){
  const islands=[]
  const polygon=(x,vertices,r=.25,island=false)=>{
    const path=island?new T.Shape():new T.Path()
    const points=vertices.map(([u,v,d=r])=>[u+x,v,d])
    points.forEach(([u,v,d],i)=>{
      const along=step=>{
        const [a,b]=points[(i+step+points.length)%points.length]
        const k=Math.min(.498,d/Math.hypot(a-u,b-v))
        return [u+(a-u)*k,v+(b-v)*k]
      }
      const [a,b]=along(-1)
      if(i===0)path.moveTo(a,b)
      else path.lineTo(a,b)
      path.quadraticCurveTo(u,v,...along(1))
    })
    path.closePath()
    if(island)islands.push(path)
    else face.holes.push(path)
  }
  const M=x=>polygon(x,[
    [-2.51,-1.83],[-2,1.86],[-1.51,1.86],[0,-.96,.09],[1.51,1.86],[2,1.86],
    [2.51,-1.83],[1.86,-1.83],[1.51,.57,.08],[.24,-1.83],[-.24,-1.83],
    [-1.51,.57,.08],[-1.86,-1.83]
  ],.32)
  function A(x){
    polygon(x,[[-2.57,-1.66],[-.22,1.84],[.22,1.84],[2.57,-1.66],[2,-1.97],
      [1.23,-.78,.09],[-1.23,-.78,.09],[-2,-1.97]],.32)
    polygon(x,[[-.82,-.16],[0,1.06],[.82,-.16]],.085,true)
  }
  M(-24.02);A(-16.52);M(-9.03)
  polygon(-2.96,[[-.325,-1.85],[-.325,1.85],[.325,1.85],[.325,-1.85]],.36)
  polygon(2.7,[[-2.44,1.49],[-2.04,2],[0,.08,.1],[2.04,2],[2.44,1.49],[.325,-.5,.12],
    [.325,-1.86],[-.325,-1.86],[-.325,-.5,.12]],.31)
  A(9.08)
  const curved=(x,trace)=>{
    const p=new T.Path()
    const pen={
      move:(u,v)=>p.moveTo(x+u,v),
      line:(u,v)=>p.lineTo(x+u,v),
      arc:(a,b,c,d,e,f)=>p.bezierCurveTo(x+a,b,x+c,d,x+e,f)
    }
    trace(pen)
    p.closePath()
    const fine=new T.Path(p.getPoints(14))
    fine.closePath()
    face.holes.push(fine)
  }
  curved(17.54,({move,arc})=>{
    move(2.12,1.43)
    arc(1.14,2.08,-2.21,2.35,-2.21,0)
    arc(-2.21,-2.35,1.14,-2.08,2.12,-1.43)
    arc(2.47,-1.14,2.15,-.65,1.78,-.88)
    arc(.74,-1.38,-1.55,-1.54,-1.55,0)
    arc(-1.55,1.54,.74,1.38,1.78,.88)
    arc(2.15,.65,2.47,1.14,2.12,1.43)
  })
  curved(24,({move,line,arc})=>{
    move(-1.94,1.58)
    arc(-.92,1.99,2.17,2.15,2.17,.85)
    arc(2.17,.43,2.12,.23,1.96,0)
    arc(2.12,-.23,2.17,-.43,2.17,-.85)
    arc(2.17,-2.15,-.92,-1.99,-1.94,-1.58)
    arc(-2.37,-1.41,-2.21,-.82,-1.75,-.96)
    arc(-.94,-1.25,1.52,-1.38,1.52,-.81)
    arc(1.52,-.43,1.44,-.33,1.08,-.33)
    line(-1.24,-.33);arc(-1.68,-.33,-1.68,.33,-1.24,.33)
    line(1.08,.33);arc(1.44,.33,1.52,.43,1.52,.81)
    arc(1.52,1.38,-.94,1.25,-1.75,.96)
    arc(-2.21,.82,-2.37,1.41,-1.94,1.58)
  })
  return [face,...islands]
}

export function buildNameplate(upper,tools){
  const {T,mat,group,shape,half,ink}=tools
  const root=group(upper,0,0,0)
  // Keep the rear return fixed and seat the front fold on the raked uprights.
  root.scale.z=.852;root.position.z=-11.16*(1-root.scale.z)
  root.name='MAMIYA C3 · engraved front standard'
  // Side profile in (forward, up), traced against the two cast cheeks.
  // The early and late ends of the inclined face meet short return flanges.
  function section(name,material,width,points,edge=.09){
    const s=new T.Shape(points.map(([z,y])=>new T.Vector2(-z,y)))
    const g=new T.ExtrudeGeometry(s,{depth:width,bevelSegments:3,bevelSize:edge,bevelThickness:edge})
    const mesh=shape(root,g,material,-width/2,0,0)
    mesh.rotation.y=half
    mesh.name=name
    return mesh
  }
  const cast=millFinish(mat(0xb7b6b1,.83,.385),'cast')
  section('Top bridge',cast,2*railX-3.15,[[-10.96,60.46],[-10.96,68.51],[-9.54,68.6],
    [.17,61.92],[.86,60.46]],.12)
  const cap=millFinish(mat(0xd5d2c9,.78,.315),'grain')
  section('Folded aluminium edge',cap,2*railX+3.27,[
    [-11.16,68.41],[-11.16,69.16],[-11.07,69.39],[-10.86,69.47],[-9.82,69.47],
    [-9.37,69.46],[-9.08,69.4],[-8.71,68.93],[.27,62.74],[.82,62.58],[1.04,62.32],
    [1.18,62.04],[1.23,61.68],[1.23,60.72],
    [1.11,60.57],[.68,60.59],[.47,60.82],[.25,61.76],[-9.62,68.58],[-10.58,68.63]
  ],.073)
  // The bevel is cut through the letter outlines so that a moving light
  // catches both walls of each groove, including the islands in the A's.
  const incline=group(root,0,66.165,-4.074)
  incline.rotation.x=-Math.atan2(9.77,6.73)
  const w=railX+1.565
  const face=new T.Shape()
  face.moveTo(-w,-5.932);face.lineTo(w,-5.932)
  face.lineTo(w,5.932);face.lineTo(-w,5.932);face.closePath()
  const relief=inscription(T,face)
  const geo=new T.ExtrudeGeometry(relief,{
    depth:.074,bevelEnabled:true,bevelSize:.089,bevelThickness:.122,bevelSegments:3,curveSegments:5
  })
  const pos=geo.attributes.position, uv=geo.attributes.uv
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)-.196
    pos.setZ(i,z)
    uv.setXY(i,x/13,y/13)
  }
  const grain=ink(320,320,(c,w,h)=>{
    const image=c.createImageData(w,h)
    let seed=80
    for(let i=0;i<image.data.length;i+=4){
      seed=seed*16807%2147483647
      const a=219+36*(2*seed/2147483647-1)
      image.data.set([a,a,a,255],i)
    }
    c.putImageData(image,0,0)
  })
  grain.wrapS=grain.wrapT=T.RepeatWrapping
  const faceMetal=millFinish(mat(0xeeeae4,.72,.42,{map:grain,bumpMap:grain,bumpScale:.023}),'etched')
  shape(incline,geo,faceMetal,0,0,0).name='MAMIYA C3 · milled lettering'
  // Inlay occupies only the milled cavities. Both A counters are islands
  // of the plate; the bottoms and edges of the black fill are closed too.
  const glyphs=face.holes.map(path=>new T.Shape(path.getPoints(5)))
  glyphs[1].holes.push(relief[1]);glyphs[5].holes.push(relief[2])
  const fill=new T.ExtrudeGeometry(glyphs,{depth:.193,bevelEnabled:false,curveSegments:5})
  shape(incline,fill,mat(0x1b1816,.23,.41),0,0,-.31).name='Recessed ink'
  return root
}
