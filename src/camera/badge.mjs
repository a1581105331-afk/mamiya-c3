import {Dies,printRelief} from '../materials/engraving.mjs'
// IMG_4484 / IMG_4485. Coordinates on the rectified plaque, 25 units per mm.
// The counters are islands in the black metal and holes in the enamel.
function lettering(T,plate){
  const letters=[],islands=[]
  function trace(x,draw,parent){
    const s=new T.Shape()
    const X=u=>(x+u-650)/25, Y=v=>-2.655-v/25
    draw({
      m:(a,b)=>s.moveTo(X(a),Y(b)),
      l:(a,b)=>s.lineTo(X(a),Y(b)),
      c:(a,b,d,e,f,g)=>s.bezierCurveTo(X(a),Y(b),X(d),Y(e),X(f),Y(g))
    })
    s.closePath()
    if(parent){parent.holes.push(s);islands.push(s)}
    else{plate.holes.push(s);letters.push(s)}
    return s
  }
  function polygon(x,points,parent){
    return trace(x,({m,l})=>{
      m(...points[0])
      for(let j=1;j<points.length;j++)l(...points[j])
    },parent)
  }
  function bowl(x,leg){
    const p=trace(x,({m,l,c})=>{
      m(0,111);l(0,41)
      c(19,42,32,50,32,66)
      if(leg){
        c(32,76,26,84,17,88)
        l(34,111);l(23,111);l(9,91)
      }else c(32,79,23,88,9,91)
      l(9,111)
    })
    trace(x,({m,c})=>{
      m(9,51);c(18,53,23,58,23,66);c(23,74,18,79,9,82)
    },p)
  }
  function round(x){
    const oval=(a,b,parent)=>trace(x,({m,c})=>{
      const u=.55228475*a,v=.55228475*b
      m(a,76)
      c(a,76-v,u,76-b,0,76-b);c(-u,76-b,-a,76-v,-a,76)
      c(-a,76+v,-u,76+b,0,76+b);c(u,76+b,a,76+v,a,76)
    },parent)
    oval(28.7,26.5,oval(37.7,35.5))
  }
  function serpentine(x){
    trace(x,({m,l,c})=>{
      m(24,40);l(27,48)
      c(17,50,9,53,9,60);c(9,72,29,75,29,92)
      c(29,104,19,111,2,112);l(0,103)
      c(12,102,20,99,20,92);c(20,80,0,77,0,60)
      c(0,49,9,43,24,40)
    })
  }
  bowl(141,false);bowl(225,true);round(340)
  polygon(422,[[0,111],[0,41],[29,41],[29,50],[9,50],[9,72],[24,72],[24,81],[9,81],[9,111]])
  polygon(504,[[0,111],[0,41],[29,41],[29,50],[9,50],[9,72],[24,72],[24,81],[9,81],[9,102],[29,102],[29,111]])
  serpentine(585);serpentine(678)
  polygon(760,[[0,41],[9,41],[9,111],[0,111]])
  round(858)
  polygon(945,[[0,111],[0,41],[8,41],[27,88],[27,41],[36,41],[36,111],[28,111],[9,64],[9,111]])
  const a=polygon(1030,[[0,111],[17,41],[24,41],[42,111],[32,111],[29,100],[12,100],[9,111]])
  polygon(1030,[[13.6,91],[20.5,62],[27.4,91]],a)
  polygon(1119,[[0,41],[9,41],[9,102],[31,102],[31,111],[0,111]])
  return {letters,islands}
}

// Baked fine stipple. The unwrapped front uses millimetres for its UVs.
// Mipmaps filter it away when the whole camera is in view.
function lacquer(T,mat){
  const tile=document.createElement('canvas')
  tile.width=tile.height=256
  const ctx=tile.getContext('2d'), px=ctx.createImageData(256,256)
  let seed=4484
  for(let i=0;i<px.data.length;i+=4){
    seed=seed*16807%2147483647
    const g=187+68*seed/2147483647
    px.data[i]=px.data[i+1]=px.data[i+2]=g
    px.data[i+3]=255
  }
  ctx.putImageData(px,0,0)
  const grain=new T.CanvasTexture(tile)
  grain.wrapS=grain.wrapT=T.RepeatWrapping
  grain.repeat.set(.13,.13)
  return mat(0xffffff,.46,.4,{vertexColors:true,map:grain,bumpMap:grain,bumpScale:.018})
}

// The much smaller maker's line is printed. Keep the broad M, pointed A
// and close punctuation of the original die even on systems without Arial.
function makerLine(face){
  const title='MAMIYACAMERACO.,LTD.'
  const centres=[206,252,297,342,381,422,539,588,640,690,738,784,879,916,936,948,990,1029,1072,1092]
  const d=new Dies()
  for(const [i,ch] of [...title].entries()){
    const width={M:1.16,A:.94,I:.16,Y:.695,C:1.01,E:.588,R:.622,O:1.086,'.':.164,',':.184,L:.55,T:.677,D:.837}[ch]
    d.word(ch,(centres[i]-650)/25,-10.095,1.024,0xeeeadd,{width,weight:1.69})
  }
  printRelief(face,d,-.344,'MAMIYA CAMERA CO., LTD.',.023)
}

export function buildBadge(face,outline,{T,mat,rolledPlate}){
  // Same 52.092 x 9.912 mm envelope and -0.344 face datum as the old plate.
  // A continuous backing closes every pocket, even in grazing-angle views.
  const back=outline(25.94,-12.36,-2.66,1.04)
  rolledPlate(face,mat(0x19191b,.52,.39),back,-1.52,.832,.106).name='Badge backing'
  const front=outline(26.013,-12.433,-2.587,1.113)
  const {letters,islands}=lettering(T,front)
  const blank=new T.ExtrudeGeometry([front,...islands],{
    depth:.19,bevelSize:.033,bevelThickness:.04,bevelSegments:3,curveSegments:10
  })
  // Only the narrow, exposed chamfers catch the light of the bare metal.
  const vertices=blank.attributes.position, color=new Float32Array(3*vertices.count)
  const black=new T.Color(0x29292a), steel=new T.Color(0x87837c), shade=new T.Color(0x141315)
  for(let i=0;i<vertices.count;i++){
    const z=vertices.getZ(i)
    const rim=z>.188&&z<.2299
    const tint=rim?steel:z<.188?shade:black
    tint.toArray(color,3*i)
  }
  blank.setAttribute('color',new T.BufferAttribute(color,3))
  function fit(geometry,material,z,name){
    const piece=new T.Mesh(geometry,material)
    piece.position.z=z;piece.name=name
    face.add(piece)
  }
  fit(blank,lacquer(T,mat),-.574,'PROFESSIONAL · cut lettering')
  // At the walls the enamel meets the metal at the same 0.033 mm offset.
  // The slight roll at the edge of the fill stays below the black surface.
  const fill=new T.ExtrudeGeometry(letters,{
    depth:.18,bevelOffset:-.042,bevelSize:.009,bevelThickness:.012,bevelSegments:1,curveSegments:10
  })
  fit(fill,mat(0xfff7e5,.12,.42),-.599,'PROFESSIONAL · ivory enamel')
  makerLine(face)
}
