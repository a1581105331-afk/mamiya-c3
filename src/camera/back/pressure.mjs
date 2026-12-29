import {windowY} from './ruby.mjs'
import {slottedHead} from '../scale.mjs'

// Inside of the hinged back, IMG_4502 and IMG_4503. +Y runs from the
// hinge towards the catch. When fully open, +X appears on the left.
export function buildPressure(inner,tools){
  const {T,mat,box,shape,group,disk,ink,tau,half,black,dark}=tools
  const sides=[-1,1]
  const center=-6.28
  const tray=group(inner,0,center,0)
  tray.name='120 film pressure plate'
  const lacquer=mat(0x242324,.46,.32,{envMapIntensity:1.2})
  const polished=mat(0x282729,.47,.29,{envMapIntensity:1.35})
  const flanges=mat(0x121214,.51,.29)
  const oxide=mat(0x202023,.21,.55)
  // Dense black flock is visible both above and below the plate and in
  // the square cut-out. Its scale is continuous through all three areas.
  const pile=ink(512,512,(ctx,w,h)=>{
    let seed=4502
    const rnd=()=>((seed=seed*16807%2147483647)/2147483647)
    const field=new Float32Array(w*h)
    const tex=ctx.createImageData(w,h)
    for(let i=0;i<field.length;i++)field[i]=rnd()-.5
    const sample=(x,y)=>field[(x&511)+((y&511)<<9)]
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const index=4*(y*w+x)
      const k=151+135*sample(x,y)+51*sample(x-1,y)+47*sample(x,y-1)+
        44*sample(x+1,y+1)+56*sample(x>>1,y>>1)+29*sample(x>>2,y>>2)
      tex.data[index]=k
      tex.data[index+1]=k
      tex.data[index+2]=k
      tex.data[index+3]=255
    }
    ctx.putImageData(tex,0,0)
  })
  pile.wrapS=pile.wrapT=T.RepeatWrapping
  const flock=mat(0x433f3d,.025,.84,{map:pile,bumpMap:pile,bumpScale:.104})
  const panel=rounded(new T.Shape(),62.626,120.626,.28)
  const pocket=rounded(new T.Path(),58.973,60.85,.59)
  const opening=new T.Path()
  opening.setFromPoints(pocket.getPoints(16).map(v=>new T.Vector2(v.x,v.y+center+1.8)))
  panel.holes.push(opening)
  // Clearance under the spring-mounted plate. The flock in the little
  // square around the window stays fixed to the door as the plate yields.
  const square=rounded(new T.Shape(),11.318,11.363,.831)
  square.holes.push(new T.Path().absarc(0,windowY-center,2.024,0,tau,true))
  const pad=sheet(inner,square,flock,.014,.196,.077)
  pad.name='Flocked check window'
  pad.position.y=center
  const lining=sheet(inner,panel,flock,.014,.196,.077)
  lining.position.y=-1.8
  lining.name='Flocked back lining'
  const {position,uv}=lining.geometry.attributes
  for(let i=0;i<uv.count;i++)uv.setXY(i,position.getX(i)/30,position.getY(i)/30)
  for(const s of sides)box(inner,flanges,s*31.21,-1.73,.227,.66,120.62,.53,.21)
  box(inner,flanges,0,-61.34,.34,62.52,1.34,.73,.3)
  box(inner,flanges,0,58.48,.24,62.45,.91,.59,.24)

  function rounded(contour,w,h,r){
    const a=w*.5,b=h*.5
    contour.moveTo(a-r,-b)
    contour.quadraticCurveTo(a,-b,a,-b+r)
    contour.lineTo(a,b-r)
    contour.quadraticCurveTo(a,b,a-r,b)
    contour.lineTo(-a+r,b)
    contour.quadraticCurveTo(-a,b,-a,b-r)
    contour.lineTo(-a,-b+r)
    contour.quadraticCurveTo(-a,-b,-a+r,-b)
    contour.closePath()
    return contour
  }
  function sheet(p,outline,m,z,depth,bevel){
    const g=new T.ExtrudeGeometry(outline,{depth,bevelSize:bevel,
      bevelThickness:bevel,bevelSegments:3,curveSegments:20})
    const {position,uv}=g.attributes
    for(let i=0;i<uv.count;i++)uv.setXY(i,position.getX(i)/23,position.getY(i)/23)
    return shape(p,g,m,0,0,z)
  }
  const base=rounded(new T.Shape(),57.94,59.86,.51)
  base.holes.push(rounded(new T.Path(),11.89,11.97,1.04))
  for(const s of sides){
    const bore=new T.Path()
    bore.absarc(21*s,0,2.54,0,tau,true)
    base.holes.push(bore)
  }
  sheet(tray,base,lacquer,.467,.188,.166).name='Pierced black steel plate'
  // Eight stamped ribs on a 6 mm pitch. The two middle ribs stop at the
  // ruby window and both outside ribs stop at the recessed fasteners.
  const verts=[],triangles=[]
  function rib(x,lo,hi,r0,r1){
    const start=verts.length/3,n=6,stride=4*(n+1)
    const profile=[[0,.779],[.072,.811],[.14,.913],[.216,1.062],[.312,1.14],[.48,1.154]]
    for(let k=0;k<profile.length;k++){
      const [inset,z]=profile[k]
      for(let q=0;q<4;q++){
        const r=q===0||q===3?r0:r1
        const dx=(q<2?1:-1)*(1.341-r)
        const y=q===0||q===3?lo+r:hi-r
        for(let j=0;j<=n;j++){
          const angle=half*(q-1+j/n)
          verts.push(x+dx+(r-inset)*Math.cos(angle),y+(r-inset)*Math.sin(angle),z)
        }
      }
      if(k)for(let i=0;i<stride;i++){
        const j=start+(k-1)*stride
        const a=j+i,b=j+(i+1)%stride
        triangles.push(a,b,a+stride,b,b+stride,a+stride)
      }
    }
    const mid=verts.length/3
    verts.push(x,(lo+hi)/2,1.154)
    for(let i=0;i<stride;i++)triangles.push(mid,mid-stride+i,mid-stride+(i+1)%stride)
  }
  for(const s of sides){
    for(const x of [9,15])rib(s*x,-29.932,29.932,.61,.61)
    for(const [x,gap] of [[3,7.71],[21,4.04]]){
      rib(s*x,-29.932,-gap,.61,1.3)
      rib(s*x,gap,29.932,1.3,.61)
    }
  }
  const ribs=new T.BufferGeometry()
  ribs.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  ribs.setIndex(triangles)
  ribs.computeVertexNormals()
  shape(tray,ribs,polished,0,0,0).name='Eight formed ribs'

  function turned(parent,m,x,z,section){
    const profile=section.map(([r,d])=>new T.Vector2(r,d))
    return shape(parent,new T.LatheGeometry(profile,48).rotateX(half),m,x,0,z)
  }
  for(const s of sides){
    turned(tray,flanges,s*21,0,[[2.51,.703],[2.42,.681],[2.23,.504],[2.04,.38],[1.75,.356],[0,.355]])
    slottedHead(tray,s*21,0,.357,1.795,s===1?-1.015:-1.06,tools)
  }
  const ruby=group(inner,0,windowY,0,'redWindow')
  ruby.name='Ruby window inside the pressure plate'
  // This retaining lip is hollow. From the inside the same red filter
  // can be seen through it, even with the external slide shut.
  turned(ruby,flanges,0,0,[[1.89,.01],[1.9,.256],[1.883,.302],[1.819,.327],[1.707,.332],
    [1.645,.303],[1.62,.261],[1.62,.01],[1.89,.01]])
    .name='Check window · inner retaining ferrule'

  // Shallow folded latch housing with a slot, two short hooks and the
  // central stepped recess. The outer catch knob is on the other face.
  const latch=group(inner,0,48.32,0,'latch')
  latch.name='Inside back catch'
  const steel=mat(0xbbb6af,.58,.395)
  const cover=rounded(new T.Shape(),50.69,8.08,.53)
  const slot=rounded(new T.Path(),5.17,2.76,1.31)
  cover.holes.push(slot)
  box(latch,dark,0,.05,.453,50.65,8.19,.48,.23)
  box(latch,oxide,0,-4.84,.479,50.23,2.49,.46,.19)
  box(latch,flanges,0,-6.14,.571,15.18,3.41,.57,.24)
  box(latch,oxide,0,-5.64,.866,12.88,2.88,.52,.23)
  for(const s of sides){
    box(latch,flanges,s*16.47,-4.2,.761,17.67,.97,.77,.36)
    disk(latch,black,s*19.08,-5.37,.773,.598,.295,.724,24)
    const tab=group(latch,s*19.23,4.36,.41)
    box(tab,flanges,0,0,.207,4.27,2.81,.51,.25)
    box(tab,steel,0,.37,.47,2.79,2.11,.622,.308)
    box(tab,steel,0,.87,.323,2.78,1.34,.492,.24)
  }
  const wrinkle=mat(0x373534,.23,.53,{map:pile,bumpMap:pile,bumpScale:.066})
  sheet(latch,cover,wrinkle,.886,.278,.193)
  const pin=group(latch,0,0,0)
  box(pin,steel,0,0,.856,4.85,2.46,.349,.16)
  disk(pin,steel,.945,0,1.054,1.09,.241,1.19,32)
  return travel=>{tray.position.z=-travel}
}
