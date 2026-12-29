// Geometry oracle shared by the Node and browser tests. Weld only the
// positional duplicates introduced for hard normal seams.
import * as T from 'three'
function check(condition,message){if(!condition)throw Error(message)}
export function closed(g,chi){
  const {position:p}=g.attributes,indices=g.index.array
  const halfEdges=new Set(),v=new Map(),weld=[]
  for(let i=0;i<p.count;i++){
    const id=[p.getX(i),p.getY(i),p.getZ(i)].map(x=>Math.round(x*1e5)).join('/')
    if(!v.has(id))v.set(id,v.size)
    weld[i]=v.get(id)
  }
  const n=v.size
  const a=new T.Vector3(),b=a.clone(),c=a.clone()
  let volume=0
  for(let i=0;i<indices.length;i+=3){
    a.fromBufferAttribute(p,indices[i])
    b.fromBufferAttribute(p,indices[i+1])
    c.fromBufferAttribute(p,indices[i+2])
    const cross=b.sub(a).cross(c.sub(a))
    check(cross.lengthSq()>1e-18,'sliver at '+i)
    volume+=cross.dot(a)/6
    for(let k=0;k<3;k++){
      const start=weld[indices[i+k]],end=weld[indices[i+(k+1)%3]],code=start*n+end
      check(start!==end&&!halfEdges.has(code),'invalid directed edge '+code)
      halfEdges.add(code)
    }
  }
  for(const k of halfEdges)check(halfEdges.has(k%n*n+Math.floor(k/n)),'broken edge')
  check(n+indices.length/3-halfEdges.size/2===chi,'unexpected number of openings')
  check(volume>0,'inverted shell')
  return volume
}

