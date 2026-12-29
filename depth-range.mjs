import * as T from 'three'

// Depth precision matters even at the full-camera distance. At 1.5 m,
// 20..4000 mm maps neighbouring surfaces less than .0067 mm apart to
// the same 24-bit value. Fit the clip planes to this pose, including the
// folded door, housing openings, cable, hood and detached assemblies.
const bounds=new WeakMap()
function liveBounds(g){
  const p=g.attributes.position
  const previous=bounds.get(g)
  if(previous?.p===p&&previous.version===p.version)return previous
  g.computeBoundingBox()
  const {min:a,max:b}=g.boundingBox
  const data={p,version:p.version,x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2,
    sx:(b.x-a.x)/2,sy:(b.y-a.y)/2,sz:(b.z-a.z)/2}
  bounds.set(g,data)
  return data
}
const eyeMatrix=new T.Matrix4()
export function fitDepth(camera,stage){
  if(!camera.isPerspectiveCamera)return
  let front=Infinity,back=0
  const m=camera.projectionMatrix.elements
  const width=(1+Math.abs(m[8]))/m[0],height=(1+Math.abs(m[9]))/m[5]
  stage.traverseVisible(o=>{
    if(!o.isMesh)return
    const {x,y,z,sx,sy,sz}=liveBounds(o.geometry)
    const e=eyeMatrix.multiplyMatrices(camera.matrixWorldInverse,o.matrixWorld).elements
    const distance=-(x*e[2]+y*e[6]+z*e[10]+e[14])
    const radius=sx*Math.abs(e[2])+sy*Math.abs(e[6])+sz*Math.abs(e[10])
    const end=distance+radius
    if(end<0)return
    // A long control along an optical axis may be entirely off screen
    // near the observer. Bound the nearest *visible* depth of its box.
    const xmin=Math.abs(x*e[0]+y*e[4]+z*e[8]+e[12])-sx*Math.abs(e[0])-sy*Math.abs(e[4])-sz*Math.abs(e[8])
    const ymin=Math.abs(x*e[1]+y*e[5]+z*e[9]+e[13])-sx*Math.abs(e[1])-sy*Math.abs(e[5])-sz*Math.abs(e[9])
    let nearest=Math.max(distance-radius,xmin/width,ymin/height)
    if(o===stage.userData.contactShadow){
      // A flat ground plane reaches well beyond the model. Intersect the
      // cone with the plane, so a corner outside the view costs no bits.
      const heightAbove=-(e[12]*e[8]+e[13]*e[9]+e[14]*e[10])
      const rate=e[10]+width*Math.abs(e[8])+height*Math.abs(e[9])
      if(heightAbove<0||rate<=0)return
      nearest=Math.max(nearest,heightAbove/rate)
    }
    if(nearest>end+.01)return
    front=Math.min(front,nearest)
    back=Math.max(back,end)
  })
  if(!Number.isFinite(front)||back<=0)return
  const lo=Math.max(.8,Math.floor(front-1.6)),hi=Math.ceil(back+2)
  if(lo===camera.near&&hi===camera.far)return
  camera.near=lo;camera.far=hi
  camera.updateProjectionMatrix()
}
