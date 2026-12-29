import {Dies,engravePlate} from '../materials/engraving.mjs'
import {railX,parkedStandard} from './dimensions.mjs'
// IMG_4500 (home), IMG_4472–73 (extended), IMG_4477, 4486.
// Coordinates in the right cheek: U increases toward the camera back.
// The index is attached to the housing. The three plates pass behind it.
const indexU=10.02, start=.56, top=4.38, extWidth=71.95
const metric=[['∞',2.56],['10',5.14],['5',7.91],['3',11.28],['2',15.48],
              ['1.5',20.16],['1.2',24.44],['1',28.86]]
// Two slightly domed halves with a real screwdriver slot. The crown
// picks up the same studio reflection as the adjacent nickel fittings.
export function slottedHead(parent,x,y,z,r,angle,{T,group,shape,disk,dark,mat,pi}){
  const head=group(parent,x,y,z)
  head.rotation.z=angle
  disk(head,dark,0,0,.016,r*.98,.077,r*1.036,32)
  const metal=mat(0xc8c7bf,.82,.325)
  const gap=.077
  for(const sign of [-1,1]){
    const coords=[],indices=[],n=28
    // Chords across the crown from the slot to the rolled edge.
    for(let i=0;i<=n;i++){
      const a=-pi/2+pi*(i+.1)/(n+.2),u=Math.sin(a)*.94
      const v=Math.sqrt(.96**2-u*u)
      for(let j=0;j<=9;j++){
        const t=j/9,vy=gap+(v-gap)*t
        const h=.067+.209*(1-(u*u+vy*vy)*.97)
        coords.push(r*sign*u,r*sign*vy,h*r)
        if(j&&i){
          const k=10*i+j
          indices.push(k-11,k-1,k,k-11,k,k-10)
        }
      }
    }
    // The outside lip and the walls of the driver slot descend to the
    // base disk. Keep their normals separate from the curved face.
    const wall=(a,b)=>{
      const k=coords.length/3
      for(const j of [a,b])coords.push(coords[j*3],coords[j*3+1],coords[j*3+2])
      for(const j of [a,b])coords.push(coords[j*3],coords[j*3+1],.033)
      indices.push(k,k+2,k+1,k+1,k+2,k+3)
    }
    for(let i=0;i<n;i++){
      wall(i*10,i*10+10);wall(i*10+19,i*10+9)
    }
    for(let j=0;j<9;j++){
      wall(j+1,j);wall(10*n+j,10*n+j+1)
    }
    const geom=new T.BufferGeometry()
    geom.setAttribute('position',new T.Float32BufferAttribute(coords,3))
    geom.setIndex(indices);geom.computeVertexNormals()
    shape(head,geom,metal)
  }
}

export function buildScales(body,rail,tools){
  const {T,box,group,mat,silver,satin,dark,half,millFinish}=tools
  const ink='#1a1918',red='#a52c20',blue='#172647'
  const metal=millFinish(mat(0xd3d1c9,.48,.42),'etched')
  const hairline=millFinish(mat(0xceccc6,.57,.389),'etched')

  function outline(w,h,r){
    const s=new T.Shape()
    s.moveTo(0,-r);s.quadraticCurveTo(0,0,r,0);s.lineTo(w-r,0)
    s.quadraticCurveTo(w,0,w,-r);s.lineTo(w,r-h)
    s.quadraticCurveTo(w,-h,w-r,-h);s.lineTo(r,-h)
    s.quadraticCurveTo(0,-h,0,r-h);s.closePath()
    return s
  }
  function fastener(parent,x,y,r,angle){
    slottedHead(parent,x,y,.012,r,angle,tools)
  }
  // Original measurements use the upper left as the origin of each
  // strip. Transfer the strokes onto the actual metal face in millimetres.
  function print(d,txt,x,y,h,color=ink,aspect=.72){
    d.word(txt,x,-y,h*.742,color,{aspect,tracking:h*.114,weight:1.84})
  }
  function line(d,color,width,x1,y1,x2,y2){
    d.stroke([[x1,-y1],[x2,-y2]],width,color)
  }
  function sweep(d,start,control,end,color,width){
    const pts=[]
    for(let i=0;i<=32;i++){
      const t=i/32,u=1-t
      const at=j=>u*u*start[j]+2*t*u*control[j]+t*t*end[j]
      pts.push([at(0),-at(1)])
    }
    d.stroke(pts,width,color)
  }
  const plates=group(rail,0,0,0)
  plates.name='25–26 · Sliding scales'
  // Flat backing plate alongside the casting, below the engraved sheets.
  box(plates,satin,41.29,-18.31,.125,62.35,45.02,2.83,.19)
  const width=extWidth, height=30.64
  function sheet(x,y,profile,material,name){
    const p=group(plates,x,y,2.386)
    p.name=name
    p.finish=d=>engravePlate(p,profile,material,d,-.01,.503,.082,name,{depth:.064,recess:.016})
    return p
  }
  const main=sheet(start,top,outline(width,height,1.47),metal,'25 · Focusing curves')
  const zero=indexU-start
  {
    const c=new Dies()
    // On the short pair the common origin is hidden at infinity. Match
    // the curve intersections to the fixed m scale using extension from
    // the film-plane subject distance, as in the focus readout.
    function shortCurve(f,color){
      const line=[]
      for(const [i,[m,y]] of metric.entries()){
        const a=Number(m)*1000-2*f
        const x=zero+(i?2*f*f/(a+Math.sqrt(a*a-4*f*f)):0)
        if(i===0)line.push([x+.1,-.65])
        line.push([x,-y])
      }
      line.push([zero+(f===65?5.08:8.09),.53-height])
      c.stroke(line,.432,color)
    }
    shortCurve(65,red);shortCurve(80,ink)
    sweep(c,[24.65,.68],[40.87,16.02],[66.41,24.35],red,.51)
    sweep(c,[34.8,.68],[39.5,16.51],[49.32,30.05],ink,.49)
    print(c,'80 mm',5.16,3.12,2.91,ink,.613)
    print(c,'65 mm',5.06,15.93,2.91,red,.613)
    line(c,red,.245,2,17.45,11.99,17.45)
    print(c,'180 mm',20.32,3.12,2.85,red,.65)
    print(c,'105 mm',31.2,15.81,2.85,ink,.65)
    line(c,ink,.245,27.61,17.32,41.35,17.32)
    main.finish(c)
  }
  fastener(main,3.97,-7.94,1.93,1.65)
  fastener(main,3.97,-23.09,1.93,.46)
  for(const y of [-7.61,-21.72])fastener(main,70.8,y,1.26,.4)

  // The blue 135 mm rule has an oblong adjustment hole. The blue index
  // belongs on the stationary scale, not on this sliding strip.
  const w=width,h=6.64
  const slot=outline(w,h,.39),hole=new T.Path()
  hole.moveTo(2.28,-2.24);hole.lineTo(5.73,-2.24)
  hole.absarc(5.73,-3.3,1.06,half,-half,true)
  hole.lineTo(2.28,-4.36);hole.absarc(2.28,-3.3,1.06,-half,half,true);hole.closePath()
  slot.holes.push(hole)
  const blueRule=sheet(start,top-31.05,slot,hairline,'25 · 135 mm distance strip')
  box(blueRule,dark,4.1,-3.3,-.43,6.6,2.6,.18,.075)
  fastener(blueRule,3.96,-3.3,2.02,.5)
  fastener(blueRule,69.84,-3.3,1.57,.6)
  {
    const c=new Dies()
    print(c,'m',14.94,3.34,2.7,blue)
    print(c,'135 mm',25.38,3.34,2.66,blue,.68)
    line(c,blue,.216,31.36,3.3,57.87,3.3)
    const ticks=[['∞',32.8],['10',34.69],['5',36.91],['3',40.11],['2',44.26],['1.5',48.52],['1.2',53.32],['1',57.87]]
    for(const [j,[txt,x]] of ticks.entries()){
      const d=j%2?1:-1
      line(c,blue,.246,x,3.3,x-.85,3.3+d*1.48)
      print(c,txt,x-2.05,3.3+d*1.86,1.65,blue,.82)
    }
    blueRule.finish(c)
  }
  const widthE=76.41,heightE=5.94
  const strip=sheet(-9.02,-34.37,outline(widthE,heightE,2.87),hairline,'26 · Exposure factors')
  fastener(strip,2.79,-2.97,1.84,-.52)
  {
    const c=new Dies()
    const origin=indexU+9.02
    for(const [i,f] of [80,65].entries()){
      const y=3.22+1.55*i
      print(c,f+' mm',9.89,y,1.01,ink,1.32)
      print(c,'×',14.99,y,1.21,ink,1)
      line(c,ink,.113,13.83,y-.74,widthE-1,y-.74)
      for(const factor of [1,1.1,1.2,1.3,1.4,1.5,1.75,2,2.25,2.5,2.75,3,3.5]){
        const x=origin+f*(Math.sqrt(factor)-1)
        if(x>widthE-1)continue
        line(c,ink,.126,x,y-.78,x,y-.14)
        if([1,1.2,1.5,2,2.5,3,3.5].includes(factor))print(c,''+factor,x-1.24,y,.98,ink,.98)
      }
    }
    strip.finish(c)
  }

  const sideIndex=railX+4.58
  const bezel=group(body,sideIndex,top,parkedStandard-1-indexU)
  bezel.rotation.y=half
  bezel.name='25 · Fixed m and ft index'
  // Return the edge onto the recessed plate without hiding the moving numerals.
  box(bezel,silver,9.63,-19.7,.41,.93,40.2,2.58,.33)
  box(bezel,silver,4.71,-40.05,.41,10.04,1.01,2.58,.32)
  box(bezel,silver,5.11,.08,.41,9.1,.79,2.58,.27)
  const edge=new T.Shape()
  edge.moveTo(0,-.07);edge.lineTo(8.01,-.53);edge.quadraticCurveTo(9.26,-.59,9.26,-1.84)
  edge.lineTo(9.26,-38.64);edge.quadraticCurveTo(9.26,-39.63,8.26,-39.63)
  edge.lineTo(.17,-38.84);edge.lineTo(0,-38.69);edge.closePath()
  // Relieve the underside of the bezel for the moving screw heads.
  box(bezel,silver,9.87,-20.31,-.54,1.03,40.2,.98,.3)
  box(bezel,silver,5.28,-40.09,-.54,10.31,.99,.98,.29)
  box(bezel,silver,.66,-43.14,-.54,1.17,6.24,.96,.26)
  {
    const c=new Dies()
    for(const [i,[value,y]] of metric.entries()){
      line(c,ink,.225,.14,y,1.94,y)
      print(c,value,i?3.76:4.61,y,i?2.77:3.05,ink,i?.72:1)
    }
    for(const [txt,y] of [['30',6.11],['15',9.04],['10',12.01],['7',15.76],['6',17.96],['5',20.32],['4',24.86],['3.5',27.99],['ft',31.36]]){
      print(c,txt,7.59,y,txt==='3.5'?2.27:2.48,red,.696)
    }
    print(c,'m',2.57,30.89,3.03,ink,.81)
    c.polygon([[.056,-34.05],[1.68,-33.45],[1.68,-36.89],[.056,-36.28]],blue)
    engravePlate(bezel,edge,metal,c,-.051,.876,.098,'Fixed metric and foot scales',{depth:.071,recess:.022})
  }
  fastener(bezel,7.57,-2.03,1.24,.03)
  fastener(bezel,7.55,-37.64,1.24,-.82)
}
