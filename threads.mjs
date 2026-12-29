import * as T from 'three'

// Positive Z faces the operator. A right-hand screw advances along Z by
// pitch * angle / 2π. Roots and crests are truncated and blend into lead-ins.
// Shoulder, thread length and runout are fitted to this model, in mm.
export const tripodThread={major:3.175,pitch:25.4/20,depth:.522,from:-4.51,to:.466,steps:76}
export const silverFilterThread={major:20.25,pitch:.5,depth:.24,from:31.57,to:33.04,steps:192}
export const filterThread={major:23,pitch:.75,depth:.361,from:27.02,to:28.28,steps:224}
export const cableThread={major:1.754,pitch:.5,depth:.235,taper:Math.tan(Math.PI*7/180),from:-3.932,to:-.309,steps:60}
export const ferruleThread={...cableThread,major:1.69,from:-3.657,to:.18,outer:true}

const turn=2*Math.PI
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
export function threadRadius(s,z,azimuth){
  const t=z/s.pitch-azimuth/turn
  const x=Math.abs(t-Math.round(t))
  const line=Math.min(1,Math.max(0,(x-.087)/.325))
  const rounded=Math.max(0,Math.min(1,(x-.062)/.375))
  const cut=.76*line+.24*smooth(rounded)
  const lead=smooth(Math.min(z-s.from,s.to-z)/(.335*s.pitch))
  const peak=s.major+(s.taper||0)*z
  return peak-s.depth*(s.outer?1-(1-cut)*lead:cut*lead)
}
export function screwThread(s){
  const m=s.steps,n=Math.ceil((s.to-s.from)*23/s.pitch)
  const p=[],norm=[],uv=[],ids=[],sign=s.outer?1:-1
  const ring=(j,i)=>j*m+i%m
  for(let j=0;j<=n;j++){
    const z=s.from+(s.to-s.from)*j/n
    for(let i=0;i<m;i++){
      const a=i*turn/m,c=Math.cos(a),b=Math.sin(a)
      const r=threadRadius(s,z,a)
      p.push(r*c,r*b,z)
      const d=.002
      const dz=(threadRadius(s,z+d,a)-threadRadius(s,z-d,a))/(2*d)
      const du=(threadRadius(s,z,a+d)-threadRadius(s,z,a-d))/(2*d*r)
      const v=sign/Math.hypot(1,dz,du)
      norm.push(v*(c+b*du),v*(b-c*du),-v*dz)
      uv.push(.5+.5*c,.5+.5*b)
      if(j){
        const u=ring(j-1,i),v=ring(j-1,i+1),w=ring(j,i),x=ring(j,i+1)
        if(s.outer)ids.push(u,v,w,w,v,x)
        else ids.push(u,w,v,w,x,v)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(ids)
  return g
}
