// Eight fold pairs, two pressed seams. See owner photographs IMG_4469,
// 4473 and 4475. All dimensions of the section are fitted estimates.
// The rear hem rests just ahead of the light trap. The moving hem stops
// behind the register, including at infinity focus.
import * as T from 'three'
import {parkedStandard,maxDraw} from './dimensions.mjs'
export const rearHem=parkedStandard-10.69
export const frontRelief=8.215
export const foldedSpan=parkedStandard-rearHem-frontRelief
export const flank=5.315
export const thickness=.086
export const pleats=8
const folds=2*pleats,half=thickness/2
const section=8,rows=folds*section+1
const pi=Math.PI,sin=Math.sin,cos=Math.cos

// Neutral line of a half-fold. Two circular bends and a straight section
// have the same total developed length for every focus setting. The
// centre-to-centre distance changes, not the length of the fabric.
export function foldSection(draw,visit){
  const pitch=(draw+foldedSpan)/folds
  const radius=.063+.29*(draw/maxDraw[80])**.724
  let lo=0,hi=pi*.5
  for(let i=0;i<26;i++){
    const a=(lo+hi)/2
    if((flank-2*radius*a)*cos(a)+2*radius*sin(a)>pitch)lo=a
    else hi=a
  }
  const angle=(hi+lo)/2,straight=flank-2*radius*angle
  const height=straight*sin(angle)+2*radius*(1-cos(angle))
  for(let j=0;j<=folds*section;j++){
    const f=Math.min(folds-1,Math.floor(j/section)),k=j-f*section
    const first=k<4,bend=Math.min(k,section-k)*angle/3
    let z=radius*sin(bend),v=radius*(1-cos(bend)),s=radius*bend
    if(k===4){z=pitch/2;v=height/2;s=flank/2}
    else if(!first){z=pitch-z;v=height-v;s=flank-s}
    const dir=f%2?-1:1
    visit(j,f*pitch+z,dir===1?v:height-v,dir*Math.min(angle,bend),f*flank+s,height)
  }
  return {pitch,radius,angle,height,straight}
}

// The seam pair follows the fold around the crests. Cut the two grooves
// and the crown in between into the section instead of painting stripes.
const lip=[[0,.012,1],[.035,.022,.98],[.054,-.058,.77],[.072,-.082,.72],
           [.103,.026,.97],[.16,.047,1],[.5,.024,.96]]
function line(){
  const row=[]
  const add=(face,t,h=0,tone=1)=>{
    const phase=face*1.51+3.3*t
    row.push({face,t,h,tone,freeEdge:Math.max(0,1-Math.min(t,1-t)*6),
      dent:.038*cos(phase)+.017*cos(t*14.7+face*2.357),a:sin(t*pi),
      b:cos(t*7.266),c:sin(t*13.65+face),d:cos(t*31.23+.1*face)})
  }
  for(let f=0;f<4;f++){
    const seam=f%2?.207:.271,w=f%2?.044:.066
    const strip=[[0],[.009],[.031],[.082],[.142]]
    if(f%2===0)strip.push([.199])
    for(const [u,h,tone] of lip)strip.push([seam-w/2+w*u,h,tone])
    for(const [u,h,tone] of lip.slice(0,-1).reverse())strip.push([seam+w/2-w*u,h,tone])
    strip.push([seam+.057],[.37],[.435])
    for(const e of strip)add(f,...e)
    add(f,.5)
    for(const [u,h,tone] of strip.slice(1).reverse())add(f,1-u,h,tone)
  }
  return row
}

const reduced=new WeakMap()
export const farBellows=g=>reduced.get(g)
export function bellowsMesh(){
  const g=new T.BufferGeometry(),edge=line(),cols=edge.length,wall=rows*cols
  const p=new T.BufferAttribute(new Float32Array(wall*6),3).setUsage(T.DynamicDrawUsage)
  const support=new T.Vector2()
  const web=new T.BufferAttribute(new Float32Array(wall*8),4).setUsage(T.DynamicDrawUsage)
  const rgb=new T.BufferAttribute(new Float32Array(wall*6),3)
  const uv=new T.BufferAttribute(new Float32Array(wall*4),2).setUsage(T.DynamicDrawUsage)
  const indices=[]
  // March CCW around a section looking into the lens. Keep the lining
  // and outer shell joined at both hems, with a continuous inner wall.
  function bridge(a,b,reverse){
    for(let i=0;i<cols;i++){
      const j=(i+1)%cols
      if(reverse)indices.push(a+i,b+i,a+j,a+j,b+i,b+j)
      else indices.push(a+i,a+j,b+i,a+j,b+j,b+i)
    }
  }
  for(let k=0;k<rows;k++){
    if(k){
      bridge((k-1)*cols,k*cols,false)
      bridge(wall+(k-1)*cols,wall+k*cols,true)
    }
    for(let j=0;j<cols;j++){
      const i=k*cols+j
      const tone=edge[j].tone*(.986+.014*cos(.72*k))
      rgb.setXYZ(i,tone,tone,tone)
      rgb.setXYZ(wall+i,.241,.232,.233)
    }
  }
  bridge(0,wall,true)
  bridge(wall-cols,2*wall-cols,false)
  g.setAttribute('position',p)
  g.setAttribute('c3Web',web)
  g.setAttribute('color',rgb)
  g.setAttribute('uv',uv)
  g.setIndex(indices)
  g.userData.flex=true
  let last=-1
  function extend(draw){
    if(last===draw)return
    last=draw
    const release=draw/maxDraw[80]
    const params=foldSection(draw,(k,z,r,angle,s,height)=>{
      const nz=-half*sin(angle),nr=half*cos(angle)
      const t=s/(flank*folds)
      const free=sin(pi*t),pressed=.354+.646*release
      const lean=free*(.042*cos(t*17.8)+.061*sin(t*13.84))
      const ripple=free*cos(t*25.23),bias=free*sin(t*34.43)
      const along=free*(.01+.067*release)*cos(17.62*t)
      for(let j=0;j<cols;j++){
        const {face,t:u,h,freeEdge,dent,a,b,c,d}=edge[j]
        const rise=pressed*(h+free*dent+.049*ripple*b+.028*bias*c+.011*ripple*d)
        const forward=z+along*a
        // Common corners on adjacent panels. The upper right wall steps
        // around the interlock and its body-mounted plunger.
        for(let layer=0;layer<2;layer++){
          const sign=layer?-1:1,q=r+nr*sign+rise,w=27.892+q
          const low=-26.573-q,high=63.795+q
          let x,y
          if(face%2){
            x=face===1?w:-w
            const height=95+(high-low-95)*freeEdge
            y=.5*(high+low)+(face===1?u-.5:.5-u)*height
          }else{
            x=(30.5+(w-30.5)*freeEdge)*(face===0?2*u-1:1-2*u)
            y=face===0?low:high
          }
          const heel=Math.min(1,Math.max(0,(y-18)/15))
          x+=lean-2.37*heel*heel*(3-2*heel)*Math.max(0,x-18)/14.8
          const i=layer*wall+k*cols+j
          p.setXYZ(i,x,y,forward+sign*nz)
          uv.setXY(i,face*85+u*(face%2?95:61),s)
          web.setXYZW(i,face===1?1:face===3?-1:0,face===0?-1:face===2?1:0,
            height+half-(r+sign*nr),z+sign*nz)
        }
      }
    })
    support.set(params.pitch,params.radius+half)
    web.needsUpdate=true
    g.computeVertexNormals()
    p.needsUpdate=uv.needsUpdate=true
    g.computeBoundingBox()
    g.computeBoundingSphere()
  }
  extend(0)
  // Keep both lips of every seam at product size. All positions and
  // normals are shared with the inspection mesh during the entire draw.
  const fast=new T.BufferGeometry(),lod=[],picks=[]
  for(let j=0;j<cols;j++){
    const e=edge[j]
    const seam=e.face%2?.207:.271
    const t=Math.min(e.t,1-e.t)
    if(t===0||t===.009||t===.5||Math.abs(t-.142)<1e-6||
       Math.abs(t-.37)<1e-6||Math.abs(seam-t)<1e-6||
       e.h===-.082||Math.abs(t-seam-.057)<1e-6||e.h===.012)picks.push(j)
  }
  function hem(a,b,reverse){
    for(let j=0;j<picks.length;j++){
      const i=picks[j],k=picks[(j+1)%picks.length]
      if(reverse)lod.push(a+i,b+i,a+k,a+k,b+i,b+k)
      else lod.push(a+i,a+k,b+i,a+k,b+k,b+i)
    }
  }
  let lastRow=0
  for(let k=1;k<rows;k++)if([0,3,4,5].includes(k%section)){
    hem(lastRow*cols,k*cols,false)
    hem(wall+lastRow*cols,wall+k*cols,true)
    lastRow=k
  }
  hem(0,wall,true);hem(wall-cols,2*wall-cols,false)
  for(const key of Object.keys(g.attributes))fast.setAttribute(key,g.attributes[key])
  fast.setIndex(lod)
  fast.boundingSphere=g.boundingSphere
  fast.boundingBox=g.boundingBox
  reduced.set(g,fast)
  g.attributes.normal.setUsage(T.DynamicDrawUsage)
  return {geometry:g,extend,support}
}
