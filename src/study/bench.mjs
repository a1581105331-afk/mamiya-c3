// Temporary transforms for the very same parts that form the taking lens.
// The twin-lens board never detaches and the exposure state is preserved.
import {freedElement} from '../optics/glass-volume.mjs'
import * as T from 'three'

const smooth=x=>x*x*(3-2*x)
const mix=(a,b,u)=>a+(b-a)*u
const glide=(x,to,d)=>x+Math.sign(to-x)*Math.min(Math.abs(x-to),d)
const bracket=[81,46,-83],retainers=[64,29,-58]
const benchMaterials=new WeakMap()
function separateGlass(o){
  if(benchMaterials.has(o))return benchMaterials.get(o)
  const mat=o.material.clone()
  // A ray entering a separated cell cannot encounter the next element
  // at its old position. Use the volume shader for each individual lens.
  mat.userData={}
  mat.defines={STANDARD:'',PHYSICAL:''}
  mat.transmission=1
  mat.transparent=false
  mat.depthWrite=true
  mat.iridescence=.31
  mat.specularIntensity=.96
  mat.roughness=.034
  mat.needsUpdate=true
  const record={mat,configure:freedElement(o,mat)}
  benchMaterials.set(o,record)
  return record
}
export function opticBench(model,stage){
  let amount=0,stroke=0,pupil=.5,unfold=0
  const undo=[]
  function set(o,key,value){
    const old=o[key]
    if(old===value)return
    undo.push(()=>o[key]=old)
    o[key]=value
  }
  function pose(mm,{mode='all',open=false,aperture=5.6,split=false,cover=false},dt){
    const train=model.optics(mm),{group,iris,shutter}=train
    const goal=(mm===80?2.8:3.5)/aperture
    unfold=glide(unfold,1,dt*.966)
    amount=glide(amount,+split,dt*1.52)
    stroke=glide(stroke,+open,dt*1.41)
    pupil=glide(pupil,goal,dt*1.66)
    const changing=amount!==+split||stroke!==+open||pupil!==goal||unfold!==1
    const oldIris=iris.fraction,oldShutter=shutter.fraction
    undo.push(()=>train.drive(oldIris,oldShutter))
    train.drive(pupil,smooth(stroke))
    set(stage.userData,'opticalBench',true)
    // Keep the light rig centred even with a fully extended standard.
    const matrix=group.matrix.clone()
    group.parent.updateWorldMatrix(true,false)
    set(group,'matrixAutoUpdate',false)
    group.matrix.copy(group.parent.matrixWorld).invert()
    group.matrixWorldNeedsUpdate=true
    undo.push(()=>{group.matrix.copy(matrix);group.matrixWorldNeedsUpdate=true})
    let node=group
    while(node!==stage){
      set(node,'visible',true)
      for(const o of node.parent.children)if(o!==node&&o.visible&&!o.isLight)set(o,'visible',false)
      node=node.parent
    }
    const all=mode==='all',cells=mode==='glass'
    set(shutter.ring,'visible',all||mode==='shutter')
    set(iris.ring,'visible',all||mode==='iris')
    set(iris.cover,'visible',cover&&!all)
    set(shutter.cover,'visible',cover&&!all)
    const deployment=smooth(unfold)
    set(iris.ring.position,'z',all?mix(iris.ring.position.z,-30,deployment):0)
    set(shutter.ring.position,'z',all?mix(shutter.ring.position.z,2,deployment):0)
    let i=0
    for(const [k,g] of [train.front,train.mid,train.rear].entries()){
      set(g,'visible',all||cells)
      if(!g.visible)continue
      const pieces=g.children.filter(o=>o.userData.opticalGlass)
      const centre=(pieces[0].userData.surfaces[0][0]+pieces.at(-1).userData.surfaces[1][0])*.5
      const target=all?bracket[k]:[33,0,-33][k]
      for(const o of g.children){
        if(o.userData.opticalGlass){
          const [front,back]=o.userData.surfaces
          set(o.layers,'mask',1)
          const {mat,configure}=separateGlass(o)
          if(!cells||amount<.001)configure(pieces[0],pieces.at(-1))
          else configure()
          set(o,'material',mat)
          const spread=((mm===80?2:1.5)-i)*24-(front[0]+back[0])*.5
          set(o.position,'z',mix(target-centre,spread,cells?smooth(amount):0)*(all?deployment:1))
          i++
        }else{
          set(o,'visible',all)
          if(all){
            if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
            set(o.position,'z',(retainers[k]-o.geometry.boundingBox.getCenter(new T.Vector3()).z)*deployment)
          }
        }
      }
    }
    return changing
  }
  function reset(){
    while(undo.length)undo.pop()()
  }
  return {pose,reset,restart(f){unfold=0;amount=0;stroke=0;pupil=f}}
}
