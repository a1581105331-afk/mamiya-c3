// The same stamp and pivot as the moving leaf. Tabulate one sector
// of the clear opening for reflection paths from the far lens group.
// Only the moving silhouette is tabulated. Visible blade faces, bevels,
// slots and rivets are still the actual meshes rendered by WebGL.
export const samples=160
const turn=Math.PI*2,sector=turn/5
const x=Float64Array.from({length:5*samples},(_,i)=>Math.cos(i*sector/samples))
const y=Float64Array.from({length:5*samples},(_,i)=>Math.sin(i*sector/samples))

export function pupilSection(bank,profile=null,offset=0){
  const pivot=bank.pivots[0]
  const contour=pivot.children[0].geometry.parameters.shapes.getPoints(12)
  const pin=pivot.position.y
  const xx=new Float64Array(contour.length),yy=new Float64Array(contour.length)
  const values=new Float32Array(samples)
  const owner=new Int8Array(samples),gradient=new Float32Array(samples)
  const gauge=bank.pivots.map(p=>p.children[0].userData.gauge)
  let last,clock,open
  return ()=>{
    const rotation=pivot.rotation.z
    if(rotation===last&&bank.ring.rotation.z===clock&&open===bank.radius)return values
    last=rotation;clock=bank.ring.rotation.z;open=bank.radius
    if(!open){
      values.fill(0)
      profile?.fill(0,offset,offset+20*samples)
      return values
    }
    owner.fill(-1)
    // Transform the five copies of a single blade by rotating the radial
    // queries instead. Hole contours are outside the clear optical port.
    const c=Math.cos(rotation+clock),s=Math.sin(rotation+clock)
    const ox=-pin*Math.sin(clock),oy=pin*Math.cos(clock)
    for(let j=0;j<contour.length;j++){
      const a=contour[j]
      xx[j]=ox+c*a.x-s*(a.y-pin)
      yy[j]=oy+s*a.x+c*(a.y-pin)
    }
    values.fill(13.25)
    for(let j=1;j<contour.length;j++){
      const a=xx[j-1],b=yy[j-1],dx=xx[j]-a,dy=yy[j]-b
      const side=a*dy-b*dx
      if(Math.min(a,xx[j])>13.3||Math.max(a,xx[j])< -13.3||
         Math.min(b,yy[j])>13.3||Math.max(b,yy[j])< -13.3)continue
      for(let i=0;i<x.length;i++){
        const cross=x[i]*dy-y[i]*dx
        if(side*cross<=0)continue
        const u=(a*y[i]-b*x[i])/cross
        if(u< -1e-6||u>1.000001)continue
        // 9 µm rolled lip of the stamp, projected along the sampling ray.
        const radius=(side-Math.sign(side)*.009*Math.hypot(dx,dy))/cross
        const k=i%samples
        if(radius<values[k]){
          values[k]=Math.max(0,radius)
          owner[k]=Math.floor(i/samples)
          // Angular derivative of log r. At oblique incidence this
          // converts a change in z into the true edge-normal shift.
          gradient[k]=(y[i]*dy+x[i]*dx)/cross
        }
      }
    }
    if(profile)for(let j=0;j<5;j++)for(let i=0;i<samples;i++){
      const p=(5+j-owner[i])%5,k=offset+4*(i+samples*j)
      profile[k]=values[i]
      profile[k+1]=owner[i]===-1?0:gradient[i]
      profile[k+2]=bank.pivots[p].position.z
      // The parallel land ends where the 5 µm axial bevel begins.
      profile[k+3]=gauge[p]*.5-.005
    }
    return values
  }
}

export function movingPupils(shutter,iris){
  const profile=new Float32Array(40*samples)
  const fore=pupilSection(shutter,profile),aft=pupilSection(iris,profile,20*samples)
  const table=new Float32Array(samples*2)
  let previousS,previousI
  return {table,profile,update(){
    if(previousS===shutter.fraction&&previousI===iris.fraction)return false
    previousS=shutter.fraction;previousI=iris.fraction
    const s=fore(),i=aft()
    for(let k=0;k<samples;k++){
      table[k*2]=s[k]
      table[k*2+1]=i[k]
    }
    return true
  }}
}
