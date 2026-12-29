import {Dies,engravePlate} from '../materials/engraving.mjs'
import {railX,bedOverhang,parkedStandard} from './dimensions.mjs'
import {crinkle} from '../materials/crinkle.mjs'
import {buildBadge} from './badge.mjs'
// IMG_4470 / 4473–4475 / 4484. Millimetres estimated from both racks.
// Z = 0 at the front lip, negative towards the body in the sliding group.
// Keep all parts on the standard or the chassis so the same slide works at
// every focus setting, in both lens configurations and in the exported GLBs.
export function buildBed(body,panel,{T,group,box,disk,mat,plate,rolledPlate,
                                    millFinish,black,dark,nickel,satin,silver,half,pi,tau}){
  const bed=group(panel,0,-42.75,bedOverhang)
  bed.name='Sliding bed'
  const casting=millFinish(mat(0x39393b,.29,.5),'wrinkle')
  const hammer=millFinish(mat(0x515153,.22,.63),'wrinkle')
  const steel=millFinish(mat(0x858380,.87,.31),'grain')
  const blackOxide=mat(0x202024,.58,.35)
  const signs=[-1,1]
  function outline(w,a,b,r,Path=T.Shape,frontCut=null){
    const path=new Path()
    path.moveTo(-w+r,a)
    if(frontCut)frontCut(path,a)
    path.lineTo(w-r,a);path.quadraticCurveTo(w,a,w,a+r)
    path.lineTo(w,b-r);path.quadraticCurveTo(w,b,w-r,b)
    path.lineTo(-w+r,b);path.quadraticCurveTo(-w,b,-w,b-r)
    path.lineTo(-w,a+r);path.quadraticCurveTo(-w,a,-w+r,a)
    path.closePath()
    return path
  }
  function bore(path,x,y,r){
    const hole=new T.Path()
    hole.absarc(x,y,r,0,tau,true)
    path.holes.push(hole)
  }
  // Each head sits down inside an open bore. Two cut segments leave the
  // straight screwdriver slot recessed, including when viewed edge-on.
  function sunk(parent,x,y,r,angle,finish){
    const head=group(parent,x,y,0)
    head.rotation.z=angle
    head.name='Countersunk slotted screw'
    disk(head,dark,0,0,-.347,r*.979,.196,r*.979,48)
    // The slot is milled down to the oxidised shank, with a bright
    // chamfer on each edge and a shallow crown tapering to the seat.
    disk(head,blackOxide,0,0,-.252,r*.944,.061,r*.86,48)
    const start=Math.asin(.098),segments=[]
    for(const a of [0,pi]){
      const arc=new T.Shape()
      arc.absarc(0,0,r*.944,a+start,a+pi-start,false)
      arc.closePath()
      segments.push(arc)
    }
    const cut=rolledPlate(head,finish,segments,-.24,.137,.038)
    const {position,normal}=cut.geometry.attributes
    const n=new T.Vector3()
    const k=.04/(r*r)
    for(let j=0;j<position.count;j++){
      const x=position.getX(j),y=position.getY(j)
      position.setZ(j,position.getZ(j)-k*(x*x+y*y))
      n.fromBufferAttribute(normal,j)
      n.set(n.x+2*k*x*n.z,n.y+2*k*y*n.z,n.z).normalize()
      normal.setXYZ(j,n.x,n.y,n.z)
    }
    return head
  }
  // The bridge ends at the back of the two uprights. Only the middle
  // slide continues behind it, exposing the bellows on either side.
  const top=group(bed,0,0,0)
  top.rotation.x=-half
  // The engraved rail is a separate part, resting on a lower shoulder.
  // A full-height crossbar here would fill the incised lettering and the
  // bottoms of both counterbores.
  const lipX=23.38,lipY=2.22
  const bridge=outline(railX-4.05,4.49,bedOverhang+12.8,.34)
  const shoulder=outline(railX-4.05,1.137,4.289,.13)
  for(const i of signs)bore(shoulder,i*lipX,lipY,.805)
  rolledPlate(top,casting,shoulder,-3.29,2.297,.073).name='Bed rail · recessed shoulder'
  for(const i of signs)bore(bridge,i*21,5.85,.71)
  const japanned=millFinish(mat(0x656462,.202,.478,{vertexColors:true}),'enamel')
  const crossmember=rolledPlate(top,japanned,bridge,-3.29,3.34,.105)
  crossmember.name='Front crossmember'
  crossmember.geometry=crinkle(crossmember.geometry,3.445)
  for(const i of signs){
    disk(top,dark,21*i,5.85,-.32,.75,.24)
    disk(top,steel,21*i,5.85,-.19,.39,.13)
    // The narrow upstand bears against the inner cheek. A return at
    // deck height leaves the spring toe free to swing over this rail.
    const guide=new T.Shape()
    guide.moveTo(i*34.483,-2.874);guide.lineTo(i*36.176,-2.874)
    guide.lineTo(i*36.176,6.442);guide.lineTo(i*35.247,6.442)
    guide.lineTo(i*35.247,.568);guide.lineTo(i*34.863,.104)
    guide.lineTo(i*34.483,.104);guide.closePath()
    rolledPlate(bed,blackOxide,guide,-31.674,30.61,.143).name='Bed rail · inner guide'
    box(bed,casting,35.678*i,6.79,-15.96,1.181,.478,30.25,.176).name='Bed rail · crown'
    box(bed,black,(railX-2.01)*i,-.6,-16.6,.67,5.82,31.2,.21)
  }
  // Back of the lens seat returns onto the bed, above the screw line.
  box(bed,casting,0,3.44,-bedOverhang-4.45,2*railX-9.05,7.1,3.13,.51)
  const rim=outline(railX-2.98,.16,4.29,.19)
  for(const i of signs)bore(rim,i*lipX,lipY,1.73)
  const cutEdge=millFinish(mat(0xebe5d5,.52,.46),'etched')
  const origin=new Dies().word('MADE  IN  JAPAN',-12.8,2.18,1.29,cutEdge,{width:16.94,angle:pi,tracking:.225})
  const well=millFinish(mat(0x9b9891,.87,.378),'grain')
  engravePlate(top,rim,well,origin,.167,.92,.077,'Engraved lip',{depth:.061,recess:.021})
  for(const i of signs){
    const head=sunk(top,i*lipX,lipY,1.58,i<0?1.14:-.25,nickel)
    head.position.z=.17
    head.name='Bed rail · screw'
    disk(head,steel,0,0,-.766,1.329,.642,1.028).name='Bed rail · tapered seat'
    disk(head,blackOxide,0,0,-2.142,.697,2.11).name='Bed rail · screw shank'
  }
  const lip=millFinish(mat(0xc2c0ba,.69,.336),'cast')
  box(bed,lip,0,-2.707,-.539,2*railX-5.75,3.576,.989,.083).name='Silver bed lip'
  const under=group(bed,0,-4.98,0)
  under.rotation.x=half
  const tongue=outline(24.65,-74.4,-5.06,.39)
  for(const i of signs){
    disk(under,blackOxide,lipX*i,-2.69,-1.53,.73,.19)
    disk(under,steel,lipX*i,-2.69,-1.46,.43,.11)
    for(const z of [-7.65,-26.43]){
      bore(tongue,20.56*i,z,1.43)
      sunk(under,20.56*i,z,1.217,.23*z-.67*i,blackOxide)
    }
  }
  rolledPlate(under,hammer,tongue,-1.64,1.55,.09).name='Four-screw centre slide'
  for(const i of signs){
    const rack=group(bed,railX*i,0,0)
    rack.name=i>0?'Scale-side rack':'Crank-side rack'
    // Recess in the outside flank runs along the metal, above the teeth.
    const section=[[-1.16,-2.31],[-1.16,1.64],[1.31,1.64],[1.31,1.23],
      [.73,.79],[.73,-.88],[1.31,-1.31],[1.31,-2.31]]
    plate(rack,steel,0,0,-86.43,section.map(([x,y])=>[x*i,y]),85.98,.077)
    box(rack,nickel,.79*i,-.05,-43.82,.19,1.48,84.76,.07)
    const teeth=group(rack)
    teeth.rotation.y=half
    const path=[[.46,-2.13],[.46,-3.67],[10.51,-3.67],[10.8,-2.69]]
    for(let j=0;j<65;j++){
      const a=10.8+1.16*j
      path.push([a+.43,-3.71],[a+.65,-3.71],[a+1.08,-2.69],[a+1.16,-2.69])
    }
    path.push([86.2,-2.13])
    plate(teeth,satin,0,0,-1.08,path,2.16,.025)
  }
  // This casting stays under the slide on the camera body. A raked bezel
  // surrounds the inset plaque, then the casting falls back to the tripod plate.
  const fixed=group(body,0,-48.27,parkedStandard+bedOverhang-1.39)
  fixed.name='Fixed Professional badge'
  const slope=.212, h=14.18
  const outer=railX-2.09
  const face=group(fixed)
  face.rotation.x=slope
  const rimFace=new T.Shape()
  rimFace.moveTo(-outer,-.22); rimFace.lineTo(outer,-.22)
  for(const i of [1,-1]){
    const side=(x,y)=>rimFace.lineTo(i*(x+railX-35),y)
    const arc=(x,y,ex,ey)=>rimFace.quadraticCurveTo(i*(x+railX-35),y,i*(ex+railX-35),ey)
    if(i===1){
      side(32.91,-3.1);arc(32.91,-7.43,30.21,-12.93);arc(29.55,-h,28.61,-h)
    }else{
      side(28.61,-h);arc(29.55,-h,30.21,-12.93);arc(32.91,-7.43,32.91,-3.1)
    }
  }
  rimFace.closePath()
  rimFace.holes.push(outline(26.38,-12.75,-2.27,1.25,T.Path))
  rolledPlate(face,casting,rimFace,-1.53,1.28,.211).name='Sloped bezel'
  buildBadge(face,outline,{T,mat,rolledPlate})
  const cross=[[0,-1.42],[-3,-1.42],[-7.85,-1.42],[-13.95,-1.42]]
    .map(([y,z])=>[-y*Math.sin(slope)-z*Math.cos(slope),y*Math.cos(slope)-z*Math.sin(slope)-.42])
  const hw=railX-2.41
  const shell=plate(fixed,millFinish(mat(0x212123,.29,.55),'wrinkle'),-hw,0,0,[...cross,[3.33,-14.43],[3.57,-16.18],[4.09,-17.74],[7.92,-21.38],[19.15,-21.38],[19.15,-16.79],[34,-16.79],[34,-.08]],hw*2,.22)
  shell.rotation.y=half
  shell.name='Tapered lower casting'
  const pos=shell.geometry.attributes.position
  for(let j=0;j<pos.count;j++){
    const depth=Math.max(0,-pos.getY(j)-3)
    const narrow=Math.min(3.63,.031*depth*depth)
    pos.setZ(j,hw+(pos.getZ(j)-hw)*(1-narrow/hw))
  }
  shell.geometry.computeVertexNormals()
  // Fixed cheeks sit below the moving rack. The casting returns to the
  // existing two-screw flange at the front edge of the tripod plate.
  for(const i of signs){
    const cheek=group(fixed,(railX-35)*i)
    box(fixed,casting,i*(railX-2.08),-6.7,-12.35,1.35,11.61,21.23,.29)
    cheek.rotation.y=i*half
    plate(cheek,silver,0,0,33.34,[[.7,1.13],[22.75,1.13],[29,1.13],[29,-12.56],
      [11,-12.56],[5.18,-10.31],[.7,-2.83]].map(([x,y])=>[x*i,y]),2.21,.35)
    box(cheek,nickel,14.5*i,-1,33.18,25.7,4.22,1.02,.21)
  }
}
