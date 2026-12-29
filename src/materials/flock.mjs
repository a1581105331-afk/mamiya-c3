// Short matte pile on the lens-facing side of the hinged light shield.
// Real depth and a compressed edge. There is no picture/opacity card.
import * as T from 'three'
import {millFinish} from '../render/lighting.mjs'

export function shieldPad(parent){
  const half=22.68,tall=23.951,nx=161,ny=173
  const positions=[],index=[],albedo=[]
  let seed=20374
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const put=(x,y,z,c)=>{
    positions.push(x,y,z)
    albedo.push(c,c*.938,c*.889)
    return positions.length/3-1
  }
  const padMat=millFinish(new T.MeshPhysicalMaterial({color:0x3a3735,metalness:0,
     roughness:.936,sheen:.42,sheenRoughness:.863,sheenColor:0x413e38,
     specularIntensity:.164,vertexColors:true}),'frost')
  const rim=[],stride=nx+1
  for(let j=0;j<=ny;j++){
    const y=(j/ny*2-1)*tall,a=Math.max(0,Math.abs(y)-tall+1.38)
    const w=half-1.38+Math.sqrt(Math.max(0,1.38*1.38-a*a))
    for(let i=0;i<=nx;i++){
      const x=(i/nx*2-1)*w
      const d=Math.min(w-Math.abs(x),tall-Math.abs(y))
      const edge=T.MathUtils.smoothstep(d,0,1.34)
      const height=.114+.07*edge+(.012+.114*edge)*rand()
      const col=(.66+.34*edge)*(.59+.41*rand())
      const idx=put(x+.103*(rand()-.5)*edge,y+.119*(rand()-.5)*edge,height,col)
      if(i&&j){
        const a=idx-stride-1,b=idx-stride,c=idx-1
        if(rand()>.5)index.push(a,b,c,c,b,idx)
        else index.push(a,b,idx,a,idx,c)
      }
    }
  }
  for(let i=0;i<nx;i++)rim.push(i)
  for(let j=0;j<ny;j++)rim.push(j*stride+nx)
  for(let i=nx;i>0;i--)rim.push(ny*stride+i)
  for(let j=ny;j>0;j--)rim.push(j*stride)
  const centre=put(0,0,0,.51)
  const base=rim.map(i=>put(positions[3*i],positions[3*i+1],0,.44))
  for(let i=0;i<rim.length;i++){
    const j=(i+1)%rim.length
    index.push(base[i],base[j],rim[i],rim[i],base[j],rim[j],base[j],base[i],centre)
  }
  // Occasional higher fibres are rooted in the actual surface. Their
  // cross-section is three-sided, so they have no camera-facing axis.
  for(let j=0;j<5372;j++){
    const idx=2+Math.floor((nx-4)*rand())+stride*(2+Math.floor((ny-4)*rand()))
    const x=positions[3*idx],y=positions[3*idx+1],z=positions[3*idx+2]-.042
    const a=rand()*2*Math.PI,r=.012+rand()*.021,c=.53+.458*rand()
    const tip=put(x+.076*Math.cos(a),y+.076*Math.sin(a),z+.068+.116*rand(),c)
    for(let k=0;k<3;k++){
      const angle=a+k*Math.PI*2/3
      put(x+r*Math.cos(angle),y+r*Math.sin(angle),z,c*.79)
    }
    for(let k=0;k<3;k++)index.push(tip,tip+1+k,tip+1+(k+1)%3)
    index.push(tip+3,tip+2,tip+1)
  }
  const geometry=new T.BufferGeometry()
  geometry.setIndex(index)
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(albedo,3))
  geometry.computeVertexNormals()
  const pad=new T.Mesh(geometry,padMat)
  pad.name='Shield · flocked pressure face'
  pad.rotation.y=Math.PI;pad.position.set(0,25.14,-.321)
  parent.add(pad)
  return pad
}
