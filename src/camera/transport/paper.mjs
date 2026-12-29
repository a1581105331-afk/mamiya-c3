// Paper, not a billboard. A sealed strip has two faces and four edges.
// Its ink and its stock share the same arc-length coordinate and local
// tangent, including the sections which wrap around the two 120 rolls.
import * as T from 'three'
import {roll,rows120,tailOrigin} from './stock.mjs'
import {millFinish} from '../../render/lighting.mjs'
import {Dies,printRelief} from '../../materials/engraving.mjs'
const black=0x242223,red=0x932f24,half=Math.PI/2
export function leaders(mark){
  const d=new Dies(),arrows=new Dies(),label=new Dies()
  for(const side of [-1,1]){
    const angle=-side*half
    d.word('120   16 · 4.5 × 6   12 · 6 × 6   8 · 6 × 9',side*20,-47,2.54,black,{angle,width:59,tracking:.216,weight:1.72})
    d.word('START',side*24.81,-47-side*23.8,3.07,black,{angle,width:13.24,weight:1.85})
    arrows.polygon([[13.04*side,-mark-1.44],[18.09*side,-mark-1.44],[18.09*side,-mark-3.64],
      [25.14*side,-mark],[18.09*side,-mark+3.64],[18.09*side,-mark+1.44],[13.04*side,-mark+1.44]],black)
  }
  d.stroke([[-7,-18.6],[7,-18.6],[7,-67.6],[-7,-67.6]],.39,black,true)
  d.word('120',0,-26.2,5.14,black,{weight:1.95,width:10.87})
  d.word('FILM',0,-32.7,3.21,black,{width:9})
  label.word('START',0,84.6-mark,6.62,black,{angle:Math.PI,width:25.46,weight:2.12})
  arrows.polygon([[-11.7,-mark-1.44],[11.7,-mark-1.44],[11.7,-mark+1.44],[-11.7,-mark+1.44]],black)
  return [d,label,arrows]
}
export function tailPrint(){
  const d=new Dies()
  for(const y of [-3,-11.52])d.polygon([[-17.7,y],[17.7,y],[17.7,y-.35],[-17.7,y-.35]],red)
  return d.word('EXPOSED',0,-7.55,5.56,red,{width:32.28,weight:2.12})
    .word('120',-22.94,-7.5,3.7,black,{weight:1.94})
    .word('6 × 6',23,-7.5,2.34,black,{width:9.1})
}
// Clip the enamel triangles against planes perpendicular to the direction
// of travel. The long straight rules can then follow the spool curvature.
function across(surface){
  const swap=s=>{for(let i=0;i<s.p.length;i+=3)[s.p[i],s.p[i+1]]=[s.p[i+1],s.p[i]]}
  swap(surface)
  const cuts=surface.sliced(.38)
  swap(cuts)
  return cuts.geometry()
}
function meshData(mesh){
  const g=mesh.geometry,{position,normal}=g.attributes
  position.setUsage(T.DynamicDrawUsage)
  normal.setUsage(T.DynamicDrawUsage)
  return {mesh,g,position,normal,p:position.array.slice(),n:normal.array.slice()}
}
export function ribbonStock(parent,name,rows,paper,die=null,reverse=0x282424,thickness=.09,loaded=false,printOrigin=0){
  const g=new T.BoxGeometry(1,1,thickness,1,rows,1)
  g.translate(0,0,-thickness/2)
  const shade=[],dark=new T.Color(reverse),white=new T.Color(paper)
  const edge=white.clone().multiplyScalar(.62)
  for(let i=0;i<g.attributes.normal.count;i++){
    const face=g.attributes.normal.getZ(i)
    const tint=face>0?white:face<0?dark:edge
    shade.push(tint.r,tint.g,tint.b)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(shade,3))
  g.attributes.uv.setUsage(T.DynamicDrawUsage)
  const ribbon=new T.Mesh(g,millFinish(new T.MeshStandardMaterial({vertexColors:true,metalness:0,roughness:.744}),'paper'))
  ribbon.name=name
  parent.add(ribbon)
  const base=meshData(ribbon)
  const ink=[],films=[]
  function lettering(d,start,title){
    for(const mesh of printRelief(ribbon,d,.001,title,.012,across)){
      const v=meshData(mesh)
      mesh.geometry.computeBoundingBox()
      const {min,max}=mesh.geometry.boundingBox
      ink.push({...v,start,lo:start-max.y,hi:start-min.y})
    }
  }
  if(die)for(const marks of Array.isArray(die)?die:[die])lettering(marks,printOrigin,name+' · printed ink')
  if(loaded){
    // The 6×6 series lies on the centreline of the paper. The opening
    // in the C3 back is a film check, not the transport counter.
    for(const {format,x,first,pitch,count} of rows120){
      for(let frame=1;frame<=count;frame++){
        const marks=new Dies()
        marks.word(String(frame),x,0,2.849,black,{width:frame>=10?3.405:1.919,weight:1.81})
        for(let j=0;j<3;j++)marks.dot(x,7.7+j*5.8,.91-j*.21,black)
        lettering(marks,first+(frame-1)*pitch,format+' · '+frame)
      }
    }
    lettering(tailPrint(),tailOrigin,'120 · exposed tail marking')
    function layer(title,start,end,w,z,thick,metal,segments,joint=false){
      const strip=new T.BoxGeometry(w,1,thick,1,segments,1).translate(0,0,z)
      strip.attributes.uv.setUsage(T.DynamicDrawUsage)
      const mesh=new T.Mesh(strip,metal)
      mesh.name=title
      ribbon.add(mesh)
      films.push({...meshData(mesh),lo:start,hi:end,joint})
    }
    const gum=millFinish(new T.MeshStandardMaterial({color:0xb99d71,metalness:.02,roughness:.624}),'paper')
    layer('120 · seal base',roll.total-6.31,roll.total-.41,11.79,.028,.052,gum,36)
    layer('120 · folded tab',roll.total-6.67,roll.total-.41,11.79,.105,.052,gum,36)
    const emulsion=millFinish(new T.MeshStandardMaterial({color:0x302521,roughness:.483,metalness:.03}),'emulsion')
    const tape=millFinish(new T.MeshStandardMaterial({color:0x85745c,roughness:.647,metalness:0}),'paper')
    layer('120 · unexposed film',roll.attach,roll.attach+roll.lightSensitive,roll.filmWidth,
       -thickness-roll.film*.5,roll.film,emulsion,rows)
    layer('120 · film joint',roll.attach-9,roll.attach+11,59.59,
       -thickness-roll.paster*.5,roll.paster,tape,80,true)
  }
  // Row frame: centre position, tangent, half-width. Store in mm.
  const paths=[]
  function bend(first,last,skew,offset,lift,axis,feed){
    const s=Math.sin(skew),c=Math.cos(skew),span=last-first
    // Keep the whole intersecting line of print curved into the winding.
    // Clamping hidden characters to the cut produces degenerate triangles.
    let lo=first,hi=last
    for(const item of ink){
      item.mesh.visible=item.hi>first&&item.lo<last
      if(item.mesh.visible){lo=Math.min(lo,item.lo);hi=Math.max(hi,item.hi)}
    }
    const lead=Math.ceil((first-lo)*rows/span),end=lead+rows+Math.ceil((hi-last)*rows/span)
    for(let i=0;i<=end;i++){
      const p=paths[i]??(paths[i]={x:0,y:0,z:0,h:0,ty:0,tz:1})
      feed(p,first+span*(i-lead)/rows,(i-lead)/rows)
      const reach=p.z-axis
      p.x=offset+reach*s
      p.z=axis+reach*c+lift
    }
    for(let i=0;i<=end;i++){
      const a=paths[Math.max(0,i-1)],b=paths[Math.min(end,i+1)]
      const dy=a.y-b.y,dz=(a.z-b.z)*c+(a.x-b.x)*s
      const inv=1/(Math.hypot(dy,dz)||1)
      paths[i].ty=dy*inv
      paths[i].tz=dz*inv
    }
    function move({position,normal,p,n,g,start=0,joint=false},stock,film=false,low=0,high=0){
      for(let i=0,j=0;i<position.count;i++,j+=3){
        const mm=film?low+(high-low)*(.5-p[j+1]):start-p[j+1]
        const t=stock?.5-p[j+1]:(mm-first)/span
        const a=Math.min(end,Math.max(0,t*rows+lead)),k=Math.min(end-1,Math.floor(a))
        const v=a-k,u=1-v,A=paths[k],B=paths[k+1]
        const ty=A.ty*u+B.ty*v,tz=A.tz*u+B.tz*v
        const q=1/(Math.hypot(ty,tz)||1)
        const y=ty*q,z=tz*q
        const x=stock?Math.sign(p[j])*(A.h*u+B.h*v):p[j]
        if(stock||film)g.attributes.uv.setXY(i,x,stock?first+span*t:mm)
        const dip=joint?roll.film*Math.max(0,Math.min(1,(mm-roll.attach+.67)/.55)):0
        const depth=p[j+2]-dip
        position.setXYZ(i,A.x*u+B.x*v+c*x+s*y*depth,A.y*u+B.y*v-z*depth,A.z*u+B.z*v-s*x+c*y*depth)
        const dz=z*n[j+1]+y*n[j+2]
        normal.setXYZ(i,c*n[j]+s*dz,y*n[j+1]-z*n[j+2],-s*n[j]+c*dz)
      }
      if(stock||film)g.attributes.uv.needsUpdate=true
      position.needsUpdate=normal.needsUpdate=true
      if(g.boundingBox)g.computeBoundingBox()
      g.computeBoundingSphere()
    }
    move(base,true)
    for(const item of ink)if(item.mesh.visible)move(item,false)
    for(const f of films){
      const lo=Math.max(first,f.lo),hi=Math.min(f.hi,last)
      f.mesh.visible=hi-lo>.002
      if(f.mesh.visible)move(f,false,true,lo,hi)
    }
  }
  return {ribbon,bend}
}
