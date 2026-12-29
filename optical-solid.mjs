import * as T from 'three'
const tau=2*Math.PI

// A cap is specified by the Z of its vertex and the Z of its perimeter.
// Both faces, their normals and the ground cylindrical edge belong to a
// single solid. Keep only one vertex per pole to avoid degenerate triangles.
export function polished(r,front,back,entry=0){
  const position=[],normal=[],index=[],uv=[]
  const n=128
  const grind=Math.min(.076,.18*(front[1]-back[1]))
  function vertex(radius,z,u,nr,nz){
    const x=Math.cos(u),y=Math.sin(u)
    position.push(radius*x,radius*y,z)
    normal.push(nr*x,nr*y,nz)
    uv.push(.5+.5*radius*x/r,.5+.5*radius*y/r)
  }
  function face([z0,edge],side){
    const height=edge-z0, sign=Math.sign(height)
    const R=height===0?Infinity:(r*r+height*height)/(2*Math.abs(height))
    const tri=side>0?(a,b,c)=>index.push(a,b,c):(a,b,c)=>index.push(a,c,b)
    const pole=position.length/3
    if(height===0){
      // A planar face needs no centre fan. Split the 128-gon in balanced
      // arcs, keeping the same rim and exact thickness. This avoids 128
      // almost parallel slivers running across the optical centre.
      const t=r-grind
      for(let j=0;j<n;j++)vertex(t,z0,j*tau/n,0,side)
      function split(a,b){
        if(b-a<2)return
        const m=(a+b)>>1
        tri(pole+a,pole+m,pole+b)
        split(a,m);split(m,b)
      }
      split(0,n-1)
      return [t,z0]
    }
    const working=entry===side
    const rows=working?Math.max(4,Math.ceil(Math.sqrt(Math.abs(height)*15))):Math.max(10,Math.ceil(Math.abs(height)*7))
    vertex(0,z0,0,0,side)
    let ring=pole,inner=1
    for(let i=1;i<=rows;i++){
      const t=i*(r-grind)/rows, sin=t/R, cos=Math.sqrt(1-sin*sin)
      const z=z0+sign*t*sin/(1+cos)
      const row=position.length/3
      const outer=i===rows?n:working?Math.min(n,8*i):n
      for(let j=0;j<outer;j++)vertex(t,z,j*tau/outer,-side*sign*sin,side*cos)
      if(i===1){
        for(let j=0;j<outer;j++)tri(pole,row+j,row+(j+1)%outer)
      }else{
        // Advance the arc whose next edge midpoint is closest. Both
        // circumferences close with no T-junction or duplicated pole.
        let a=0,b=0
        while(a<inner||b<outer){
          const k=ring+a%inner,l=row+b%outer
          if((2*b+1)*inner<=(2*a+1)*outer)tri(k,l,row+(++b)%outer)
          else tri(k,l,ring+(++a)%inner)
        }
      }
      ring=row;inner=outer
      if(i===rows)return [t,z]
    }
  }
  const top=face(front,1),bottom=face(back,-1)
  // A fine chamfer on each face of the ground edge, kept separate from
  // the polished normals. The cemented faces still share their curvature.
  const strip=[bottom,[r,bottom[1]+grind],[r,top[1]-grind],top]
  for(let i=1;i<strip.length;i++){
    const low=strip[i-1],high=strip[i]
    const dz=high[1]-low[1],dr=high[0]-low[0],length=Math.hypot(dz,dr)
    const edge=position.length/3
    for(const [radius,z] of [low,high])for(let j=0;j<n;j++)vertex(radius,z,j*tau/n,dz/length,-dr/length)
    for(let j=0;j<n;j++){
      const a=edge+j,b=edge+(j+1)%n
      index.push(a,b,b+n,a,b+n,a+n)
    }
  }
  const g=new T.BufferGeometry()
  for(const [k,src,dim] of [['position',position,3],['normal',normal,3],['uv',uv,2]])
    g.setAttribute(k,new T.Float32BufferAttribute(src,dim))
  g.setIndex(index)
  g.userData.polishedRadius=r-grind
  return g
}
