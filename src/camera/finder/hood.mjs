import {embossHide,rolledHide} from '../../materials/hide-relief.mjs'
import {millFinish} from '../../render/lighting.mjs'
import {hoodZ,hoodDatum} from '../dimensions.mjs'
import {finderMount} from './finder-mount.mjs'
import {makeLoupe} from './loupe.mjs'
// C3 manual, pp. 4–5. Coordinates in mm; +Z points towards the subject.
export function buildHood(body,screen,tools){
  const {T,box,mat,shape,group,screw,plate,disk,ring,post,ridge,leather,black,enamel,chrome,silver,satin,nickel,dark,half,pi,tau}=tools
  const root=group(body,0,hoodDatum,hoodZ+8)
  const finish=millFinish(mat(0x232324,.22,.5),'wrinkle'), japanned=millFinish(mat(0x161619,.46,.29),'enamel')
  const clamp=t=>Math.min(1,Math.max(0,t))
  const path=(s,w,h,y,r)=>{
    const a=w/2,b=y-h/2,c=b+h
    s.moveTo(-a+r,b);s.lineTo(a-r,b)
    s.quadraticCurveTo(a,b,a,b+r);s.lineTo(a,c-r)
    s.quadraticCurveTo(a,c,a-r,c);s.lineTo(-a+r,c)
    s.quadraticCurveTo(-a,c,-a,c-r);s.lineTo(-a,b+r)
    s.quadraticCurveTo(-a,b,-a+r,b);s.closePath()
    return s
  }
  function frame(parent,m,w,h,y,depth,z,hole,b=.12,r=1,curveSegments=8){
    const plate=path(new T.Shape(),w,h,y,r)
    plate.holes.push(hole)
    return shape(parent,new T.ExtrudeGeometry(plate,{depth,curveSegments,bevelSize:b,bevelThickness:b,bevelSegments:2}),m,0,0,z-depth/2)
  }
  const hinge=(p,m,x,y,z,w,r)=>{
    const bar=disk(p,m,x,y,z,r,w,r,24)
    bar.rotation.y=half
    return bar
  }
  function deck(p,metal,w,h,d,y,z,opening,r){
    const seat=frame(p,metal,w-2*r,h-2*r,0,d-2*r,0,path(new T.Path(),opening+2*r,opening+2*r,0,2),r,1.62)
    seat.position.set(0,y-(d-2*r)*.5,z)
    seat.rotation.x=-half
    seat.userData.action='hood'
    return seat
  }
  const fixture=finderMount(body,root,deck,finish,japanned,tools)
  const {base,level}=fixture
  const diffuser=mat(0x565454,.015,.94)
  const ggShape=path(new T.Shape(),54,54,0,2.21)
  const ggBlank=new T.ExtrudeGeometry(ggShape,{depth:1.156,curveSegments:16,
    bevelSize:.055,bevelThickness:.042,bevelSegments:3})
  const frost=shape(base,ggBlank.rotateX(-half),diffuser,0,level-1.228,-8,'finder')
  frost.name='Frosted screen substrate'
  const gg=new T.CanvasTexture(screen)
  gg.colorSpace=T.SRGBColorSpace
  gg.anisotropy=4
  const image=new T.ShapeGeometry(ggShape,16)
  const {position:vertex,uv}=image.attributes
  for(let i=0;i<vertex.count;i++)uv.setXY(i,vertex.getX(i)/54+.5,vertex.getY(i)/54+.5)
  const glass=shape(base,image,new T.MeshBasicMaterial({map:gg,toneMapped:false}),0,level,-8,'finder')
  glass.name='Ground glass'
  glass.rotation.x=-half;glass.rotation.z=pi
  const front=group(root,0,78.1,26.4,'hood'),rear=group(root,0,72.256,-40.27,'hood')
  front.name='hood-front'
  rear.name='Hood - rear'
  box(root,black,0,72.69,25.39,61.49,3.55,4.41,.72,'hood')
  hinge(root,japanned,0,78.1,26.4,60,.462)
  // No. 7. The centre of the pressed cover stands proud of both ends
  // (IMG_4476/4477 in profile, IMG_4497/4498 with the hood folded).
  const crown=(x,y)=>5.74-1.62*((y-34)/34)**2-.21*(x/34)**2
  const paint=millFinish(mat(0x161618,.46,.262),'enamel')
  // The finder covering is narrower across the grain than the body skin.
  // IMG_4498 gives about 27 impressions across the 45 mm hinged centre.
  const hide=leather(65,66)
  function pressedCover(p,name,outline,height,y0,z0){
    const section=new T.ExtrudeGeometry(outline,{curveSegments:9,depth:.34,
      bevelSize:.083,bevelThickness:.078,bevelSegments:3})
    const g=embossHide(section,outline,.418,65,66,true,0,.681)
    const {position:q,normal:n}=g.attributes
    const v=new T.Vector3()
    for(let i=0;i<q.count;i++){
      const x=q.getX(i),y=q.getY(i)
      q.setXYZ(i,x,y-y0,crown(x,y)+height-.418+q.getZ(i)-z0)
      // Exact inverse-transpose for z += crown(x,y).
      const k=n.getZ(i)
      v.set(n.getX(i)+.42*x*k/1156,n.getY(i)+3.24*(y-34)*k/1156,k).normalize()
      n.setXYZ(i,v.x,v.y,v.z)
    }
    const m=shape(p,g,hide)
    m.name=name
    return m
  }
  // Continuous rolled sections. Each loop describes the half-width, lower
  // and upper ends, corner radius, then relief relative to the curved face.
  function sweep(p,material,name,sections,offsetY=0){
    const v=[],uv=[],indices=[],sides=24,round=7,stride=(sides+round)*4
    function point(x,y,z){
      v.push(x,y-offsetY,typeof z==='function'?z(x,y):crown(x,y)+z)
      uv.push(x/10.94,y/15.22)
    }
    for(const [w,lo,hi,r,z] of sections){
      const corners=[[w-r,lo+r],[w-r,hi-r],[-w+r,hi-r],[-w+r,lo+r]]
      for(let k=0;k<4;k++){
        const [x,y]=corners[k], [xx,yy]=corners[(k+1)%4]
        for(let j=0;j<round;j++){
          const a=half*(k-1+j/round)
          point(x+r*Math.cos(a),y+r*Math.sin(a),z)
        }
        for(let j=0;j<sides;j++){
          const a=half*k
          point(x+(xx-x)*j/sides+r*Math.cos(a),y+(yy-y)*j/sides+r*Math.sin(a),z)
        }
      }
    }
    for(let i=0;i<sections.length;i++)for(let j=0;j<stride;j++){
      const a=i*stride+j,b=i*stride+(j+1)%stride
      const c=(a+stride)%(v.length/3),d=(b+stride)%(v.length/3)
      indices.push(a,b,c,c,b,d)
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(v,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setIndex(indices);geo.computeVertexNormals()
    const part=shape(p,geo,material,0,0,0)
    part.name=name
    return part
  }
  const underside=(x,y)=>-2.29-2.327*clamp((Math.max(Math.abs(x)-31.64,y-65.65))/1.43)
  sweep(front,paint,'Bowed finder cover',[
    [34.16,-.61,68.52,2.1,underside],[34.33,-.78,68.69,2.27,(x,y)=>underside(x,y)+.23],
    [34.33,-.78,68.69,2.27,-2.71],[34.24,-.67,68.64,2.34,-1.92],
    [33.96,-.28,68.43,2.51,-1.2],[33.52,.32,68.06,2.62,-.64],
    [32.96,1.11,67.54,2.56,-.26],[32.34,2.06,66.85,2.23,-.09],
    [31.74,2.69,66.14,1.89,-.04],[26.97,5.56,56.91,3.16,-.04],
    [25.72,6.21,56.26,2.73,-.07],[24.69,6.65,55.79,2.18,-.35],
    [24.39,6.94,55.58,1.85,-.75],[24.39,6.94,55.58,1.85,()=>-2.11],
    [24.57,6.75,55.77,2.04,()=>-2.29],[31.55,1.25,65.64,2.15,()=>-2.29],
    [33.25,.3,67.61,2.13,underside]
  ])
  // A single U-shaped leatherette inlay wraps around the hinged inset.
  const surround=path(new T.Shape(),63.73,62.19,34.15,.97)
  surround.holes.push(path(new T.Path(),52.83,51.7,31.29,2.48))
  for(const s of [-1,1])surround.holes.push(new T.Path().absarc(s*28.31,36,1.37,0,Math.PI*2,true))
  pressedCover(front,'Outer finder covering',surround,.25,0,0)
  sweep(front,japanned,'Enamel window bead',[
    [26.84,5.03,57.39,3.31,-.24],[26.84,5.03,57.39,3.31,.18],
    [26.65,5.22,57.2,3.12,.52],[26.34,5.53,56.89,2.81,.78],
    [25.89,5.98,56.44,2.36,.89],[25.14,6.32,56.1,2.01,.89],
    [24.74,6.56,55.86,1.78,.77],[24.43,6.87,55.55,1.59,.54],
    [24.33,6.97,55.45,1.54,.23],[24.33,6.97,55.45,1.54,-.98]
  ])
  // No. 10. The two mask studs have flat thin mushroom heads, a narrow
  // exposed shank and a flared foot. The tips stand 3.5 mm above the trim.
  const studProfile=[[0,-.3],[1.98,-.3],[2.09,.08],[2.06,.27],[1.83,.4],
    [1.36,.45],[1.12,.56],[1.04,.73],[1.04,2.58],[1.12,2.72],
    [1.93,2.72],[2.03,2.82],[2.03,3.28],[1.96,3.41],[1.73,3.49],[0,3.51]]
  const pinGeo=new T.LatheGeometry(studProfile.map(v=>new T.Vector2(...v)),48).rotateX(half)
  for(const s of [-1,1]){
    const foot=crown(27.83,36)+.18
    const stud=shape(front,pinGeo,silver,27.83*s,36,foot)
    stud.name='Viewfinder mask stud '+(s>0?'L':'R')
    ring(front,nickel,s*27.83,36,foot+.34,1.83,.075)
    disk(front,satin,s*27.83,36,foot+3.513,1.72,.038)
  }
  // The leather at the lifting edge turns down behind the rear lip.
  function lip(p,m,x,w,profile,uvWidth){
    const points=[],uv=[],tri=[]
    let length=0
    profile.forEach(([y,z],i)=>{
      if(i)length+=Math.hypot(y-profile[i-1][0],z-profile[i-1][1])
      const n=2*i
      for(const side of [-1,1]){
        const u=x+side*w/2
        points.push(u,y,z);uv.push(u/uvWidth,length/15.22)
      }
      if(i)tri.push(n-2,n-1,n,n,n-1,n+1)
    })
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setIndex(tri);geo.computeVertexNormals()
    return shape(p,geo,m,0,0,0)
  }
  const rolled=[[55.52,5.72],[55.76,5.98],[56.12,6.11],[56.72,6.13],
    [60,5.94],[63,5.69],[65.84,5.45],[67.01,5.32],[67.84,5.05],[68.51,4.5],
    [68.95,3.76],[69.12,2.96],[69.12,-4.22],[69.04,-4.59],[68.77,-4.86],[68.39,-4.97]]
  lip(front,paint,0,53.34,rolled,16)
  // A continuous stamped strip bends over the radiused return. Its longitudinal
  // coordinate is edge length, including the short vertical tail.
  const returnEdge=rolled.slice(3,-1).map(([y,z],i)=>new T.Vector3(0,y+.17*clamp((i-5)/3),z+.16*clamp((8-i)/3)))
  const bend=new T.CatmullRomCurve3(returnEdge,false,'chordal')
  const curled=rolledHide(bend,44.37,.681,.152)
  shape(front,curled,hide).name='Folded finder covering' 
  for(const s of [-1,1])box(front,paint,s*25.72,61.83,.03,2.76,12.87,9.34,1.28)
  // No. 8. The inset follows the same crown as its surround. Its rim
  // and covering move together when the latch releases.
  const hingeY=8.52,hingeZ=3.118
  const lid=group(front,0,hingeY,hingeZ,'sports')
  lid.name='Frame viewfinder lid'
  const rim=sweep(lid,japanned,'Sports finder lid rim',[
    [24.01,7.26,54.897,1.47,()=>3.57],[24.06,7.21,54.948,1.56,.46],
    [23.95,7.32,54.806,1.47,.71],[23.62,7.65,54.621,1.18,.92],
    [23.01,8.26,54.2,1.01,.94],[22.5,8.77,53.69,.98,.85],
    [22.34,8.93,53.53,.86,.53],[22.34,8.93,53.53,.86,()=>3.57]
  ],hingeY)
  rim.position.z=-hingeZ
  pressedCover(lid,'Sports finder covering',path(new T.Shape(),45.21,45.21,31.23,.82),.82,hingeY,hingeZ)
  box(lid,finish,0,31.77-hingeY,3.526-hingeZ,46.84,45.45,.534,.227)
  for(const s of [-1,1])hinge(front,nickel,s*4.24,hingeY,hingeZ,3.63,.31)
  hinge(lid,chrome,0,0,0,4.618,.411)
  // No. 9. The loupe swings in the opposite direction to the lid.
  const mag=group(front,0,57.305,-3.533,'magnifier')
  mag.name='Finder loupe'
  const aperture=new T.Path()
  aperture.absarc(0,-26,14.513,0,tau,true)
  frame(mag,japanned,47.1,45.54,-22.96,1.17,0,aperture,.177,1.42,64).name='Magnifier · bored carrier'
  // The rolled lips turn in above and below the convex rim. The glass
  // is offset towards the lid, so the pressing is asymmetric. A coarse
  // faceted through-hole would clip it between the nominal radii.
  const bezel=[[14.143,-.21],[14.143,.997],[14.094,1.036],[13.964,1.064],
    [13.673,1.138],[13.592,1.183],[13.554,1.245],[13.611,1.295],[13.898,1.32],
    [14.227,1.298],[14.384,1.236],[15.137,1.237],[15.291,1.166],[15.421,.988],
    [15.423,.895],[15.292,.808],[14.294,.783],[14.273,.733],
    [14.273,-.693],[14.354,-.781],[15.473,-.781],[15.605,-.839],[15.708,-.981],
    [15.716,-1.132],[15.592,-1.239],[14.977,-1.266],[14.597,-1.254],
    [14.386,-1.155],[14.291,-.887],[13.807,-.795],[13.663,-.645],
    [13.638,-.482],[13.714,-.364],[13.931,-.291],[14.1,-.251],[14.143,-.21]]
  shape(mag,new T.LatheGeometry(bezel.reverse().map(v=>new T.Vector2(...v)),128).rotateX(half),enamel,
    0,-26,0,'magnifier').name='Magnifier · rolled retaining bezel'
  ring(mag,nickel,0,-26,1.25,14.62,.052)
  ring(mag,black,0,-26,-1.257,14.86,.071)
  makeLoupe(mag,glass)
  for(const s of [-1,1]){
    box(mag,satin,s*19.36,-3.41,.76,7.32,6.21,.52,.25)
    hinge(mag,nickel,19.36*s,-.85,0,7.58,1.14)
    disk(mag,nickel,19.36*s,-3.7,1.12,.92,.28,.92,18)
    box(mag,black,s*20.61,-14.23,.04,2.58,9.28,2.18,.97)
    // Pressed corner ribs are visible on both sides of the lifting frame.
    const points=[[21.24,-32.51],[21.24,-43.94],[10.35,-43.94],[14.24,-40.59],[17.97,-36.35]]
    plate(mag,enamel,0,0,-1.01,points.map(([x,y])=>[x*s,y]),1.98,.25)
    for(const y of [-3.67,-9.14,-24.6]){
      disk(mag,silver,s*19.81,y,-.83,1.3,.52,1.3,24)
      disk(mag,nickel,s*19.81,y,-1.13,.59,.16,.59,18)
    }
  }
  box(mag,enamel,0,-4.3,-.57,26.11,6.42,.75,.37)
  // The back sight has a pebbled black finish, unlike the smooth folded
  // sides. Its square opening looks through the frame (IMG_4492, 4493).
  const crackle=millFinish(mat(0x2b2928,.15,.445),'wrinkle')
  const rearHole=path(new T.Path(),12.08,12.08,32.47,.53)
  frame(rear,crackle,59.21,48.97,25.18,.602,0,rearHole,.092,.52).name='Back sight · aperture plate' 
  box(rear,enamel,0,.84,0,58.98,1.09,.773,.22)
  box(root,finish,0,70.61,-41.263,60.27,1.37,2.817,.318,'hood')
  hinge(root,enamel,0,72.256,-40.27,57.7,.293)
  const leaves=[]
  let crankLeaf
  for(const s of [-1,1]){
    // Two independent, rigid leaves. Their pivot heights differ by the
    // thickness of a folded flange, so they stack without scaling.
    const y=s<0?69.086:70.685
    const swivel=group(root,s*31.624,y,-8,'hood')
    swivel.name='Hood - '+(s>0?'left':'right')
    const leaf=s<0?group(swivel,0,0,0):swivel
    if(s<0)crankLeaf=leaf
    const h=122.06-y
    const foil=path(new T.Shape(),59.016,h-.957,h/2+.386,.35)
    const panel=shape(leaf,new T.ExtrudeGeometry(foil,{depth:.266,bevelSize:.086,bevelThickness:.083,
      bevelSegments:3,curveSegments:5}),japanned ,-.133,0,-.911)
    panel.rotation.y=half
    panel.name='Hood · side leaf'
    const hem=box(leaf,enamel,0,h-.197,-.911,.72,.72,59.16,.33)
    hem.name='Hood · rolled edge'
    box(leaf,japanned,-s*.416,h*.5+.366,-30.327,1.159,h-1.673,.422,.195).name='Hood · folded lip'
    box(leaf,japanned,-s*.409,h*.788,-30.151,1.125,h*.38,.251,.106)
    // Hollow knuckles alternate with fixed ones along the side rail.
    const journal=group(root,s*31.624,y,-8,'hood')
    journal.name='Side panel · hinge'
    disk(journal,nickel,0,0,0,.442,60.934,.442,32)
    for(let i=0;i<9;i++){
      const mobile=i%2===1,z=(i-4)*6.758
      const bushing=new T.Shape()
      bushing.absarc(0,0,.674,0,tau)
      bushing.holes.push(new T.Path().absarc(0,0,.526,0,tau,true))
      const g=new T.ExtrudeGeometry(bushing,{depth:6.489,bevelSize:.051,bevelThickness:.063,bevelSegments:2,curveSegments:12})
      shape(mobile?leaf:journal,g,mobile?japanned:black,0,0,z-3.245).name='Side panel · knuckle'
      if(!mobile)box(journal,enamel,s*1.34,-.343,z,1.97,.468,6.462,.139)
    }
    box(root,black,s*34.815,67.334,-9.796,4.03,6.692,60.213,.571,'hood')
    const lug=group(root,s*18.64,71.64,-42.62,'hood')
    lug.rotation.y=pi
    screw(lug,0,0,.084,1.05,satin)
    leaves.push(swivel)
  }
  function smooth(t){return clamp(t)**2*(3-2*clamp(t))}
  let lastSport=0,lastMag=0
  function updateFinder(open,sports=0,magLevel=0){
    // Reverse for closing: both sides first, hold down the back, then lid.
    front.rotation.x=-half*(1-smooth(open/.394))
    rear.rotation.x=half*(1-smooth((open-.281)/.32))
    leaves[1].rotation.z=half*(1-smooth((open-.548)/.272))
    leaves[0].rotation.z=-half*(1-smooth((open-.735)/.265))
    const ready=clamp((open-.855)/.13)
    // The two sheets clear each other in transit. They can rest in either
    // combination once latched, as shown in IMG_4489, 4490, 4494 and 4495.
    const clearLid=clamp(Math.min(sports*4,(1-sports)*6))
    const travel=clamp((sports-.25)/.58)
    const lightPress=magLevel>lastMag&&sports===0?Math.sin(pi*magLevel)*.029:0
    mag.rotation.x=half*ready*Math.max(magLevel,clearLid)
    lid.rotation.x=-Math.min(1.696*travel+lightPress,1.696*clamp((open-.83)/.16))
    // P. 4, Fig. 1. Squeeze the crank-side leaf inward to free the catch.
    crankLeaf.rotation.z=sports<lastSport?-.046*Math.sin(pi*clamp((1-sports)*2.28)):0
    crankLeaf.userData.action=sports>.83?'sports':'hood'
    lid.userData.action=open<.94?'hood':(sports>.2||magLevel>.55?'sports':'magnifier')
    lastSport=sports;lastMag=magLevel
  }
  updateFinder(0,0,0)
  return {gg,front,rear,leaves,mag,updateFinder,fixture}
}
