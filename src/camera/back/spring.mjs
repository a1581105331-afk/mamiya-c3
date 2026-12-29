// The upper spring is held under two screws. Its free tip slides on the
// core or on the wound stock. This is a quasi-static bending fit, with
// no assumed spring constant or claim to predict the insertion force.
import * as T from 'three'
import {takeupRoof} from '../dimensions.mjs'
import {millFinish} from '../../render/lighting.mjs'

const rows=36,clamp=3,N=rows-clamp
const buffer=(n=N)=>new Float64Array(n)
const dot=(a,b)=>{
  let sum=0
  for(let i=0;i<N;i++)sum+=a[i]*b[i]
  return sum
}
function advance(a,k,v){
  for(let i=0;i<N;i++)a[i]+=k*v[i]
}

// Limited memory BFGS for a few dozen bend angles. A new fold always
// starts from the stress-free section, independent of playback direction.
function minimise(){
  const depth=7,diff=Array.from({length:depth},()=>({s:buffer(),y:buffer(),alpha:0,rho:0}))
  const grad=buffer(),delta=buffer(),candidate=buffer(),newGrad=buffer()
  return (q,cost,passes)=>{
    let value=cost(q,grad),size=0,head=0,gamma=.031
    for(let k=0;k<passes;k++){
      if(dot(grad,grad)<2e-10||value<2e-12)break
      delta.set(grad)
      for(let i=0;i<size;i++){
        const d=diff[(head+depth-1-i)%depth]
        d.alpha=d.rho*dot(d.s,delta)
        advance(delta,-d.alpha,d.y)
      }
      for(let i=0;i<N;i++)delta[i]*=gamma
      for(let i=size;i-->0;){
        const d=diff[(head+depth-1-i)%depth]
        advance(delta,d.alpha-d.rho*dot(d.y,delta),d.s)
      }
      const down=dot(delta,grad)
      let step=1,next
      do{
        candidate.set(q)
        advance(candidate,-step,delta)
        next=cost(candidate,newGrad)
        if(next<=value-.0001*step*down)break
        step*=.5
      }while(step>1e-10)
      if(step<=1e-10||value-next<1e-10)break
      const change=diff[head]
      for(let i=0;i<N;i++){
        change.y[i]=newGrad[i]-grad[i]
        change.s[i]=candidate[i]-q[i]
      }
      const curvature=dot(change.y,change.s)
      if(curvature>1e-14){
        change.rho=1/curvature
        gamma=curvature/dot(change.y,change.y)
        head=(head+1)%depth;size=Math.min(size+1,depth)
      }else size=0
      q.set(candidate);grad.set(newGrad);value=next
    }
  }
}

const rest=[[17.65,11.7],[15.6,11.67],[14.1,11.56],[13.15,10.4],[12.75,8.63],
  [12.4,4.81],[11.04,1.23],[9.17,-1.58],[6.17,-2.42],[3.42,-2.08],
  [.38,-.25],[-2.32,1.66],[-4.42,2.36],[-6.92,2.55],[-7.71,2.17],[-7.92,1.19]]
// IMG_4502 and an unloaded lower chamber. The root is tucked beneath
// the roller support. No factory spring profiles were available.
const below=[[13.69,3.76],[13.58,1.81],[13.33,.18],[12.62,-1.32],[11.31,-2.32],
  [8.61,-2.53],[5.66,-1.82],[2.2,-.44],[-1.18,.63],[-4.21,.92],
  [-5.85,.66],[-6.69,.02],[-7.02,-1.04]]
function section(control,halfWidth){
  const profile=new T.CatmullRomCurve3(control.map(([y,z])=>new T.Vector3(0,y,z)))
  const curve=profile.getSpacedPoints(rows)
  if(control===rest)for(let i=0;i<clamp;i++){
    curve[i].y=T.MathUtils.lerp(16.59,curve[clamp].y,i/clamp)
    curve[i].z=curve[clamp].z
  }
  // Each link is fixed in length, including the final curl.
  const links=curve.slice(1).map((p,i)=>p.distanceTo(curve[i]))
  const angles=curve.slice(1).map((p,i)=>Math.atan2(p.z-curve[i].z,curve[i].y-p.y))
  const restBend=buffer()
  for(let i=0;i<N;i++)restBend[i]=angles[clamp+i]-angles[clamp+i-1]
  return {curve,links,angles,restBend,length:links.reduce((a,b)=>a+b),halfWidth}
}
const top=section(rest,16.91),bottom=section(below,6.6685)
export const springLength=top.length,lowerLength=bottom.length

export function springSection(supply=false){
  const {curve,links,angles,restBend,halfWidth}=supply?bottom:top
  const Y=buffer(rows+1),Z=buffer(rows+1),derY=buffer(),derZ=buffer(),forceY=buffer(),forceZ=buffer()
  for(const [i,p] of curve.entries()){Y[i]=p.y;Z[i]=p.z}
  const q=buffer(),result=buffer(),solve=minimise()
  let tension,cy,cz,r,ay,az,ax,minX,maxX,slope
  function energy(a,g){
    let total=0
    for(let j=0;j<N;j++){
      const k=clamp+j,l=links[k]
      const dy=derZ[j]=l*Math.cos(a[j]),dz=derY[j]=l*Math.sin(a[j])
      const y=Y[k+1]=Y[k]-dy,z=Z[k+1]=Z[k]+dz
      const b=a[j]-(j?a[j-1]:angles[clamp-1])-restBend[j]
      const u=a[j]-angles[k]
      total+=b*b+.006*u*u
      if(j)g[j-1]-=b
      g[j]=b+.006*u
      // One-sided constraints at the cylinder, rear of the mirror
      // casting, and the lower, back and upper walls of the well.
      // Project every transverse line of the strip onto the tilted
      // cylinder. Its nearest point can change sides as the key clears.
      const vy=y-cy,vz=z-cz
      const dot=ay*vy+az*vz
      const nearest=Math.min(maxX,Math.max(minX,dot*slope))
      const s=nearest*ax+dot
      const dx=nearest-ax*s,x=vy-ay*s,h=vz-az*s
      const dist=Math.sqrt(dx*dx+x*x+h*h+1e-9),roll=Math.min(0,dist-r)
      const upper=Math.min(0,(supply?13.68:15.29)-y),lower=Math.min(0,y+11.66)
      const wall=Math.min(0,z+12.52),lip=Math.min(0,12.43-z)
      const bevel=supply?0:Math.min(0,(z-y+takeupRoof-.457)*.7071)
      forceY[j]=roll*x/dist-upper+lower-.7071*bevel
      forceZ[j]=roll*h/dist+wall-lip+.7071*bevel
      total+=tension*(roll*roll+upper*upper+lower*lower+wall*wall+lip*lip+bevel*bevel)
    }
    // Accumulate the moment of every downstream contact at each joint.
    let fy=0,fz=0
    for(let j=N;j-->0;){
      fy+=forceY[j];fz+=forceZ[j]
      g[j]+=tension*(derY[j]*fy+derZ[j]*fz)
    }
    return .5*total
  }
  return (radius,height=0,depth=0,axisY=0,axisZ=0,slide=0)=>{
    r=radius;cy=height;cz=depth
    ay=axisY;az=axisZ
    const tilt=ay*ay+az*az
    ax=Math.sqrt(1-tilt)
    slope=tilt>1e-12?ax/tilt:0
    minX=-halfWidth-slide;maxX=halfWidth-slide
    // Find the last contacting link of the unconstrained strip. At
    // full diameter the bent shoulder can remain loaded after the
    // free end has cleared the spool, especially while lifting it.
    let limit=0
    if(r>0)for(let j=clamp+1;j<=rows;j++){
      const d=(r+(halfWidth+Math.abs(slide))*Math.sqrt(tilt))**2-(curve[j].y-cy)**2
      if(d>0)limit=Math.max(limit,curve[j].z+Math.sqrt(d))
    }
    const entering=r>0?Math.min(1,Math.max(0,limit-depth)/r):0
    for(let j=0;j<N;j++){
      const t=j/N
      const sweep=Math.min(1,.75*t+Math.max(0,t-.55)*2.2)
      q[j]=angles[clamp+j]-entering*sweep
    }
    if(entering>0){
      tension=.005;solve(q,energy,68)
      tension=.095;solve(q,energy,67)
      tension=8;solve(q,energy,110)
    }
    energy(q,result)
    return {Y,Z}
  }
}

// Sweep a thin, tapered strip with rolled edges around its neutral line.
// The x-axis is parallel to the film axle, +Z points out of the back.
export const springHalfGauge=.074
export function pressureTongue(parent,supply=false){
  const solve=springSection(supply),edges=[],index=[]
  const gauge=springHalfGauge
  for(const sign of [1,-1])for(let j=0;j<=6;j++){
    const a=Math.PI*((sign>0?.5:-.5)-j/6)
    edges.push([sign,Math.cos(a),Math.sin(a)])
  }
  const start=supply?0:clamp-1
  const stride=edges.length,necks=(rows+1-start)*stride
  const geo=new T.BufferGeometry()
  const boreSteps=48,size=necks+2*stride+(supply?0:8*boreSteps)
  const position=new T.BufferAttribute(new Float32Array(size*3),3).setUsage(T.DynamicDrawUsage)
  const normal=new T.BufferAttribute(new Float32Array(position.array.length),3).setUsage(T.DynamicDrawUsage)
  for(let i=0;i<rows-start;i++)for(let j=0;j<stride;j++){
    if(!supply&&i===0&&(j===6||j===13))continue
    const a=i*stride+j,b=i*stride+(j+1)%stride
    index.push(a,b,a+stride,b,b+stride,a+stride)
  }
  for(let j=1;j<stride-1;j++){
    const end=necks+stride
    index.push(necks,necks+j+1,necks+j,end,end+j,end+j+1)
  }
  if(!supply)mountSpring(parent,position,normal,index,necks+2*stride,stride,boreSteps)
  geo.setIndex(index)
  geo.setAttribute('position',position)
  geo.setAttribute('normal',normal)
  const polish=millFinish(new T.MeshStandardMaterial({color:0xbcb8b3,metalness:.913,roughness:supply?.298:.215}),'grain')
  const tongue=new T.Mesh(geo,polish)
  tongue.name=supply?'Lower spring':'Polished spring tongue'
  parent.add(tongue)
  let oldR=-1,oldY,oldZ,oldA,oldB,oldSlide
  function fit(radius,y,z,ay=0,az=0,slide=0){
    if(oldR===radius&&oldY===y&&oldZ===z&&ay===oldA&&az===oldB&&slide===oldSlide)return
    oldR=radius;oldY=y;oldZ=z;oldA=ay;oldB=az;oldSlide=slide
    const {Y,Z}=solve(radius,y,z,ay,az,slide)
    for(let i=start;i<=rows;i++){
      const row=i===start?0:i
      const u=row/rows,b=Math.min(row+1,rows),a=Math.max(0,row-1)
      const w=supply?bottom.halfWidth-.64*T.MathUtils.smoothstep(u,.959,1):
        top.halfWidth-4.63*u-1.59*T.MathUtils.smoothstep(u,.91,1)
      const dy=Y[b]-Y[a],dz=Z[b]-Z[a],length=Math.hypot(dy,dz)
      const fixed=!supply&&i<=clamp
      const ny=fixed?0:-dz/length,nz=fixed?-1:dy/length
      for(let j=0;j<stride;j++){
        const [sign,nx,v]=edges[j],k=(i-start)*stride+j
        const X=sign*(w-gauge)+nx*gauge,H=Y[row]+ny*v*gauge,D=Z[row]+nz*v*gauge
        position.setXYZ(k,X,H,D)
        normal.setXYZ(k,nx,ny*v,nz*v)
        if(i===start||i===rows){
          const n=necks+(i===rows?stride:0)+j,f=i===rows?1:-1
          position.setXYZ(n,X,H,D)
          normal.setXYZ(n,0,nz*f,-ny*f)
        }
      }
    }
    position.needsUpdate=normal.needsUpdate=true
    geo.computeBoundingBox()
    geo.computeBoundingSphere()
  }
  fit(0,0,0)
  const axle=new T.Vector3()
  return (object,radius)=>{
    if(!object)return fit(0,0,0)
    const y=object.position.y-parent.position.y,z=object.position.z-parent.position.z
    if(Math.abs(y)>8||z>18)return fit(0,0,0)
    // The near edge of an obliquely presented core touches first.
    axle.set(1,0,0).applyQuaternion(object.quaternion)
    fit(radius+.146,y,z,axle.y,axle.z,object.position.x)
  }
}

// Fixed continuation of the same gauge. The two rivet shanks fit through
// pierced holes, the rounded heads are surfaces of revolution.
function mountSpring(parent,position,normal,index,offset,stride,n){
  const base=top.curve[clamp],h=top.curve[0].y,half=top.halfWidth-springHalfGauge
  const toe=half-4.63*clamp/rows
  const boundary=[[-toe,base.y],[toe,base.y],[half,h],[-half,h]].map(x=>new T.Vector2(...x))
  const bottomFace=[stride+13,stride,0,13],topFace=[stride+7,stride+6,6,7]
  const holes=[]
  for(const x of [-13.1,13.1]){
    const path=[]
    for(let j=0;j<n;j++){
      const c=Math.cos(Math.PI*2*j/n),s=Math.sin(Math.PI*2*j/n)
      const X=x+c*.62,Y=15.411+s*.62,k=offset+4*j
      path.push(new T.Vector2(X,Y))
      bottomFace.push(k);topFace.push(k+1)
      for(let l=0;l<4;l++){
        const sign=l%2?1:-1
        position.setXYZ(k+l,X,Y,base.z+sign*springHalfGauge)
        if(l<2)normal.setXYZ(k+l,0,0,sign)
        else normal.setXYZ(k+l,-c,-s,0)
      }
      const a=k+2,b=offset+4*((j+1)%n)+2
      index.push(a,a+1,b,b,a+1,b+1)
    }
    holes.push(path)
    offset+=4*n
  }
  for(const [a,b,c] of T.ShapeUtils.triangulateShape(boundary,holes)){
    index.push(topFace[a],topFace[b],topFace[c],bottomFace[a],bottomFace[c],bottomFace[b])
  }
  const form=[[0,-.147],[.583,-.147],[.583,.006],[1.198,.006],[1.246,.023],[1.269,.049],
    [1.277,.128],[1.266,.179],[1.241,.218],[1.181,.263],[1.06,.321],[.83,.384],
    [.58,.43],[.38,.447],[.14,.456],[0,.457]]
  const lathe=new T.LatheGeometry(form.map(v=>new T.Vector2(...v)),72).rotateX(Math.PI*.5)
  const steel=millFinish(new T.MeshStandardMaterial({color:0xaaa8a5,metalness:.891,roughness:.259}),'turned')
  for(const x of [-13.1,13.1]){
    const head=new T.Mesh(lathe,steel)
    head.name='Spring · peened head'
    head.position.set(x,15.411,base.z+springHalfGauge)
    parent.add(head)
  }
}
