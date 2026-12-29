// The section in the Mamiya lens catalogue (printed p.31 in the C330S
// instructions) shows the 80 mm taking cell as 1 | 2 | stop | 2. Sag and
// spacing are fitted to that section and the barrel, not a lens prescription.
// Positive Z points towards the subject. Coordinates and thicknesses in mm.
import * as T from 'three'
import {polished} from './optical-solid.mjs'
export {polished}
import {opticalPitch} from '../camera/dimensions.mjs'
import {section,finderOffset} from './optical-profile.mjs'
import {glassPath,takingPaths} from './glass-path.mjs'
import {takingStops,viewingStops,rearStops,reverseStops} from './optical-stops.mjs'
import {lightLeaves} from '../render/leaf-light.mjs'
import {leafBank} from '../camera/lens/iris.mjs'
import {millFinish} from '../render/lighting.mjs'
const bluing=millFinish(new T.MeshStandardMaterial({color:0x37373a,metalness:.72,roughness:.283}),'turned')
const baffle=new T.MeshStandardMaterial({color:0x070708,metalness:.966,roughness:.81})
function sub(p,name,y=0){
  const o=new T.Group()
  o.name=name;o.position.y=y
  p.add(o)
  return o
}
function mount(g,section,name,material=bluing){
  let profile=section
  if(material===bluing){
    const [[r,z],end]=section,d=end[1]
    const small=Math.min(.113,(d-z)*.07)
    const surface=[[r-small,z],[r-small*.29,z+small*.24],[r,z+small]]
    // Small reliefs at both ends of the turned outer diameter. All
    // additional cuts are inside the original radial and axial envelope.
    for(const a of [z+.48,d-.64]){
      surface.push([r,a],[r-.069,a+.036],[r-.078,a+.08],[r-.056,a+.122],[r,a+.159])
    }
    surface.push([r,d-small],[r-small*.29,d-small*.24],[r-small,d])
    profile=[...surface,...section.slice(2)]
  }
  const path=[...profile,profile[0]].map(([r,z])=>new T.Vector2(r,z))
  const part=new T.Mesh(new T.LatheGeometry(path,128).rotateX(Math.PI/2),material)
  g.add(part);part.name=name
  return part
}
function glass(group,name,action,r,front,back,kind='crown'){
  const flint=kind==='flint'||kind>1.65,filter=kind==='filter'
  const ior=typeof kind==='number'?kind:filter?1.51:flint?1.62:1.526
  const mat=new T.MeshPhysicalMaterial({
    color:0xfffefa,metalness:0,roughness:filter?.045:.025,
    transmission:1,thickness:front[0]-back[0],ior,
    specularIntensity:filter?.32:.78,
    attenuationColor:filter?0xffffff:flint?0xf8eada:0xfff7e1,
    attenuationDistance:filter?55:36,
    iridescence:filter?.06:.26,iridescenceIOR:1.378,
    iridescenceThicknessRange:flint?[110,110]:[148,148]
  })
  mat.name=filter?'Coated flat optical glass':flint?'Optical flint':'Optical crown'
  const o=new T.Mesh(polished(r,front,back),mat)
  o.name=name
  o.userData={action,opticalGlass:true,clearRadius:r,surfaces:[front,back]}
  group.add(o)
  return o
}
function buildElements(cells,rows,view=false){
  const title=view?'Viewing':'Taking',dz=view?finderOffset:0
  let cell=-1,j=0
  for(const [i,[a,b,r,index]] of rows.entries()){
    if(index===1)continue
    const bonded=i&&rows[i-1][3]!==1
    if(!bonded)cell++
    // A thin bond line, not duplicate coplanar faces. glassPath treats
    // these matching curvatures as one glass-to-glass refraction.
    const gap=bonded?.004:0
    const [c,d]=rows[i+1]
    const name=i===0?title+' glass':i===rows.length-2?
      (view?'Viewing rear surface':'Rear optical surface'):title+' L'+(j+1)
    const lens=glass(cells[cell],name,view?'finder':'aperture',r,[a-gap+dz,b-gap+dz],[c+dz,d+dz],index)
    lens.userData.coating=[bonded?0:[89,98,90][cell],rows[i+1][3]===1?[94,89,87][cell]:0]
    j++
  }
}
function taking(root,mm){
  const group=sub(root,'Taking optical train '+mm,-16)
  group.userData.action='aperture'
  const short=mm===80,rows=section[mm]
  const front=sub(group,'Taking · front cell')
  const mid=sub(group,'Taking · centre cell')
  const rear=sub(group,'Taking · rear cell')
  buildElements([front,mid,rear],rows)
  if(short){
    mount(front,[[15.56,13.485],[15.56,19.07],[14.638,19.07],[14.638,16.58],
      [14.59,16.538],[14.345,16.534],[14.07,16.471],[13.839,15.92],[13.749,13.485]],'Front element bed')
    mount(mid,[[14.25,4.447],[14.25,13.46],[13.05,13.46],[13.184,12.526],
      [13.416,12.514],[13.416,4.578],[13.12,4.562],[12.44,4.488],[12.44,4.447]],'Middle doublet spacer')
  }else{
    mount(front,[[16.04,20.672],[16.04,26.54],[15.829,26.54],[15.829,21.334],
      [15.771,21.283],[14.86,21.283],[14.46,21.109],[14.34,20.672]],'Front element bed')
    mount(mid,[[15.93,7.53],[15.93,20.64],[13.67,20.64],[13.357,20.286],
      [13.417,20.273],[13.417,9.37],[13.36,9.33],[12.38,9.32],[12.33,7.53]],'Centre element seat')
  }
  const end=short?-9.522:-7.125
  const shoulder=short?[[12.45,.68],[12.45,.38],[13.072,.406]]:[[12.25,.68],[12.25,-.445],[13.072,-.606]]
  mount(rear,[[13.223,end],[13.223,.68],...shoulder,[13.072,end]],'Rear doublet spacer')
  const elements=g=>g.children.filter(o=>o.userData.opticalGlass)
  const subject=elements(front).concat(elements(mid)),film=elements(rear).reverse()
  const train=subject.map(lens=>[lens,...lens.userData.coating])
  const iris=leafBank(group,true,mm),shutter=leafBank(group,false,mm)
  const {fromFront,fromFilm,refresh}=takingPaths(train,film.map(lens=>[lens,...lens.userData.coating.slice().reverse()]),
    takingStops(mm),rearStops(mm),shutter,iris)
  lightLeaves(group,shutter,iris,fromFront,fromFilm)
  lightLeaves(group,iris,shutter,fromFront,fromFilm)
  return {group,front,mid,rear,iris,shutter,fromFront,fromFilm,refresh}
}
function viewing(root,mm){
  const v=sub(root,'Viewing optical train '+mm,opticalPitch-16)
  v.userData.action='finder'
  // The non-S lens barrels on the user's board are marked as a pair.
  // Their matched optical design is a reconstruction. No second shutter,
  // no moving iris, and an extra clear filter only on the 80 mm viewer.
  const short=mm===80
  if(short){
    const filter=glass(v,'46 mm clear filter glass','finder',21.23,[28.29,28.29],[27.47,27.47],'filter')
    filter.userData.coating=[96,93]
  }
  buildElements([v,v,v],section[mm],true)
  if(short){
    mount(v,[[16.782,13.425],[16.782,20.153],[14.785,20.153],[14.644,19.875],
      [14.644,16.456],[14.59,16.414],[14.344,16.41],[14.07,16.347],[13.839,15.788],
      [13.749,13.425]],'Viewing · front seat')
    mount(v,[[16.782,4.313],[16.782,13.403],[13.054,13.403],[13.169,12.402],
      [13.416,12.39],[13.416,4.454],[13.12,4.438],[12.44,4.364],[12.44,4.313]],'Viewing · middle seat')
  }else{
    mount(v,[[18.651,20.527],[18.651,29.611],[16.238,29.611],[15.636,26.645],
      [15.663,26.569],[15.829,26.553],[15.829,21.209],[15.771,21.159],
      [14.86,21.159],[14.46,20.983],[14.34,20.527]],'Viewing · front seat')
    mount(v,[[18.659,9.014],[18.659,20.498],[13.67,20.498],[13.357,20.162],
      [13.417,20.149],[13.417,9.242],[13.36,9.201],[12.38,9.187],[12.33,9.014]],'Viewing · middle seat')
  }
  // Fixed knife-edge vanes in the space occupied by the shutter and the
  // iris below. The last section shoulders the rear cemented cell.
  const z=short?4.285:8.971,start=short?.388:-.485,inner=short?11.329:11.921
  const profile=[[13.182,.519],[13.182,z],[inner,z]]
  const num=short?7:14,pitch=(z-start)/num
  for(let i=0;i<num;i++){
    profile.push([inner+.561,z-(i+.8)*pitch],[inner,z-(i+1)*pitch])
  }
  if(short)profile.push([13.069,.291],[13.069,-9.641])
  else profile.push([12.292,-.591],[13.069,-.71],[13.069,-7.242])
  profile.push([13.182,profile.at(-1)[1]])
  mount(v,profile,'Viewing · anti-flare baffles',baffle)
  const lip=short?-9.736:-7.322
  mount(v,[[13.172,-10.052],[13.172,lip+.016],[12.977,lip+.016],[12.811,lip-.049],
    [12.728,lip-.135],[12.738,-9.996],[12.945,-10.052]],'Viewing · rear retainer',baffle)
  const cells=v.children.filter(o=>o.userData.opticalGlass)
  const stack=cells.map(lens=>[lens,...lens.userData.coating])
  const stops=viewingStops(mm)
  const entry=glassPath(cells[0],stack,1,-13.5,stops)
  cells[0].userData.viewingPort=true
  cells[0].material.defines={...cells[0].material.defines,C3_VIEW_PATH:''}
  glassPath(cells.at(-1),stack.map(([o,a,b])=>[o,b,a]).reverse(),-1,short?28.4:33,reverseStops(stops,entry.count))
  return v
}
export function buildOptics(set,mm){
  const axes=taking(set,mm),finder=viewing(set,mm)
  return {...axes,finder,drive(aperture,shutter){
    axes.iris.drive(aperture)
    axes.shutter.drive(shutter)
    axes.refresh()
  }}
}
