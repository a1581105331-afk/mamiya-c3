// The webs, locating cheeks and their screws remain on the moving
// standard when the common lens board comes off. Model units are mm.
// Reference: IMG_4485 (edge roll, screw slots and paint) and bare C3 face.
import * as T from 'three'
import {castFace} from '../materials/cast-surface.mjs'
import {millFinish} from '../render/lighting.mjs'
const pi=Math.PI,tau=2*pi
const cached=new Map()

// One turned blank with a through milled slot. The cutter exits on both
// sides. Keep the flat floor and flanks separate at the shading seams.
export function socketScrew(length=5.9){
  if(cached.has(length))return cached.get(length)
  const p=[],n=[],idx=[],N=64,r=1.475,floor=-.368
  const push=(x,y,z,a,b,c)=>{n.push(a,b,c);return p.push(x,y,z)/3-1}
  const copy=(i,x,y,z)=>push(p[3*i],p[3*i+1],p[3*i+2],x,y,z)
  const ring=(R,z,angle,theta=0,range=tau,steps=N)=>{
    const row=[]
    for(let i=0;i<=steps;i++){
      const t=theta+range*i/steps,s=Math.sin(t),c=Math.cos(t)
      row.push(push(R*c,R*s,z,c*Math.cos(angle),s*Math.cos(angle),Math.sin(angle)))
    }
    return row
  }
  function strip(a,b){
    for(let i=1;i<a.length;i++)idx.push(a[i-1],a[i],b[i-1],b[i-1],a[i],b[i])
  }
  function cap(outline,sign=1){
    const ids=outline.map(i=>copy(i,0,0,sign))
    for(let i=2;i<ids.length;i++)idx.push(ids[0],ids[i-1],ids[i])
  }
  const neck=-1.105
  let prev=ring(.758,-length,-.67)
  cap(prev.slice(0,N).reverse(),-1)
  for(const [R,z,angle] of [[.845,-length+.122,0],[.845,neck,0],[.87,neck+.055,-.66],
    [1.423,-.515,-.76],[1.466,-.458,-.34],[r,-.414,0],[r,floor,0]]){
    const row=ring(R,z,angle)
    strip(prev,row);prev=row
  }
  const H=r*Math.sin(tau/N)
  cap([63,0,1,31,32,33].map(i=>prev[i]))
  for(const side of [0,1]){
    let lower=prev.slice(1+side*N/2,N/2+side*N/2),sy=side?1:-1
    const wall=(q,a)=>[q.at(-1),q[0]].map(i=>copy(i,0,sy*Math.cos(a),Math.sin(a)))
    let last=wall(lower,0)
    for(const [R,z,angle,w,u] of [[r,-.116,0,H,0],[1.458,-.057,.45,H,0],
      [1.429,-.022,.947,H+.008,.5],[1.39,-.004,1.35,H+.025,.87],
      [1.345,0,pi/2,H+.049,pi/2]]){
      const t=Math.asin(w/R),q=ring(R,z,angle,pi*side+t,pi-2*t,N/2-2)
      const next=wall(q,u)
      strip(lower,q);strip(last,next)
      lower=q;last=next
    }
    cap(lower)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(n,3))
  g.setIndex(idx)
  cached.set(length,g)
  return g
}

function wing(i){
  const s=new T.Shape()
  // A deep concave return around the turned register blends into the
  // flange above the two screw heads. A relief on the right clears #23.
  s.moveTo(33.62*i,6.79)
  s.lineTo(24.76*i,6.79)
  s.bezierCurveTo(20.33*i,6.79,17.33*i,13.04,20.41*i,16.33)
  s.bezierCurveTo(27.72*i,24.4,28.82*i,37.61,23.67*i,46.94)
  s.lineTo(23.67*i,52.24)
  s.bezierCurveTo(23.67*i,55.41,15.76*i,54.97,12.13*i,58.64)
  s.lineTo(20.84*i,58.64)
  s.quadraticCurveTo(22.24*i,58.62,22.35*i,56.69)
  s.quadraticCurveTo(22.48*i,54.03,24.67*i,54.03)
  s.lineTo(26.55*i,54.03)
  s.lineTo(26.55*i,48.77)
  s.quadraticCurveTo(26.55*i,46.11,28.67*i,46.11)
  if(i>0){
    s.lineTo(31.29,46.11);s.lineTo(31.29,29.83)
    s.quadraticCurveTo(31.29,28.37,33.62,28.37)
  }else s.lineTo(33.62*i,46.11)
  s.closePath()
  return s
}

export function socketDetails(upper,s,japanned,{group,box,rolledPlate,turned,shape,mat,enamel}){
  const blued=millFinish(mat(0x45413c,.653,.347),'turned')
  const bore=millFinish(mat(0x23201d,.56,.39),'turned')
  function seat(plate,x,y,z,angle,length=5.9,side=1){
    plate.holes.push(new T.Path().absarc(x,y,1.825,0,tau,false))
    const anchor=group(upper,x*side,y,z-.032)
    anchor.name='Socket · recessed fixing'
    const head=shape(anchor,socketScrew(length),blued)
    head.rotation.z=angle
    head.name='Socket · slotted screw'
    // Shank, 90 degree conical bearing, then the exposed counterbore.
    turned(anchor,bore,[[1.626,-.052],[1.558,-.124],[1.554,-.476],
      [.939,-1.113],[.939,-length],[1.688,-length],[1.69,-.103],
      [1.658,-.056],[1.626,-.052]]).name='Socket · countersink'
  }
  for(const i of [-1,1]){
    for(const [x,y,a] of [[24.74,56.73,-.55],[24.67,-35.83,-.38],[24.91,3.92,-1.14],[31.23,3.93,-1.674]])
      seat(s,i*x,y,-2.01,i>0?a:a+1.297)
    // A narrow folded side return lands alongside the plate. The right
    // hand member stops below the moving interlock.
    const top=i<0?60.12:30.93,base=-44.55
    box(upper,enamel,i*35.262,(top+base)/2,-4.76,2.368,top-base,5.38,.169).name='Socket · outer return'
    castFace(rolledPlate(upper,japanned,wing(i),-1.908,.299,.081),-1.528,.169,'wing'+i).name='Socket · raised shoulder'
    // A handed copy of one die avoids reversing the bore winding or
    // changing the triangulation at the tangent of the curved return.
    const corner=new T.Shape()
    corner.moveTo(16.53,-51.37);corner.lineTo(16.53,-44.68)
    corner.quadraticCurveTo(16.53,-43.416,17.238,-42.96)
    corner.bezierCurveTo(23.32,-40.48,30.7,-38.36,33.21,-28.9)
    corner.lineTo(33.4,-51.37);corner.closePath()
    seat(corner,25.37,-47.27,.391,i*.51,1.558,i)
    const foot=castFace(rolledPlate(upper,japanned,corner,-1.246,1.553,.084),.391,.182,'foot'+i,undefined,i*19)
    foot.name='Socket · lower locating cheek'
    foot.scale.x=i
  }
  const exposed=(x,y)=>4*(Math.hypot(x,y-(y>9?34:-16))-24.27)
  castFace(rolledPlate(upper,japanned,s,-8.08,5.97,.1),-2.01,.213,'socket',exposed).name='Fixed lens socket'
  const sill=new T.Shape()
  sill.moveTo(-33.85,-44.52);sill.lineTo(33.85,-44.52)
  sill.lineTo(33.85,-51.391);sill.lineTo(-33.85,-51.391);sill.closePath()
  castFace(rolledPlate(upper,japanned,sill,-2.69,1.25,.08),-1.36,.213,'sill').name='Fixed lens socket · sill'
  const peg=group(upper,0,-45.14,-1.347)
  peg.name='Lower tongue · stop'
  const stop=new T.Shape().absarc(0,0,2.532,0,tau,false)
  for(const i of [-1,1])stop.holes.push(new T.Path().absarc(.353*i,1.429*i,.397,0,tau,false))
  rolledPlate(peg,blued,stop,.031,.044,.031).name='Socket · lower stop'
}

