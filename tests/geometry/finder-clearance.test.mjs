// Full-scale folding and finder change. Compare actual triangle surfaces
// across articulated subassemblies, including hidden sheets and the glass.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
const entry=`
import * as T from 'three'
import {CameraC3} from '../../src/camera/mechanics.mjs'
import {buildModel} from '../../src/camera/model.mjs'
import {MeshBVH} from 'three-mesh-bvh'
import {glassHeight,hoodZ} from '../../src/camera/dimensions.mjs'
window.verify=()=>{
 const state=new CameraC3(),model=buildModel(document.createElement('canvas'))
 const {body,fixture}=model,find=name=>body.getObjectByName(name)
 const front=find('hood-front'),rear=find('Hood - rear'),left=find('Hood - left'),right=find('Hood - right')
 const mag=find('Finder loupe'),lid=find('Frame viewfinder lid'),screen=find('Ground glass')
 const hood=find('Folding hood assembly')
 const slot=hood.getObjectByName('Hood · clamp slot')
 const pin=fixture.base.getObjectByName('Finder · locating pin')
 if(!pin||!slot||!fixture.base.getObjectById(screen.id))throw Error('Finder datums')
 const rel=new T.Matrix4(),pos=new T.Vector3()
 const tree=g=>g.boundsTree??(g.boundsTree=new MeshBVH(g,{indirect:true}))
 function parts(root,...exclude){
   const meshes=[]
   function read(o){
     if(exclude.includes(o))return
     if(o.isMesh){
       const g=o.geometry
       if(!g.boundingBox)g.computeBoundingBox()
       meshes.push({o,g,box:new T.Box3()})
     }
     for(const child of o.children)read(child)
   }
   read(root)
   return meshes
 }
 function update(...groups){
   body.updateMatrixWorld(true)
   for(const group of groups)for(const {o,g,box} of group)
     box.copy(g.boundingBox).applyMatrix4(o.matrixWorld)
   if(screen.getWorldPosition(pos).distanceTo(new T.Vector3(0,glassHeight,hoodZ))>.00001)
     throw Error('Ground glass moved')
 }
 function check(a,b,t){
   for(const x of a)for(const y of b){
     if(!x.box.intersectsBox(y.box))continue
     rel.copy(x.o.matrixWorld).invert().multiply(y.o.matrixWorld)
     tree(y.g)
     if(tree(x.g).intersectsGeometry(y.g,rel))
       throw Error('At '+t+' '+(x.o.name||x.o.parent.name)+' struck '+(y.o.name||y.o.parent.name))
   }
 }
 // A clean folding animation alone cannot detect a static intersection
 // between the 45° glass and the take-up recess or the focusing screen.
 const bed=['Viewing mirror and spring carrier','Ground glass','Frosted screen substrate',
    'Screen · retainer','Ground glass well','Screen · bright edge','Finder · seat shim',
    'Finder · lower flange','Take-up · folded well'].map(find)
 if(bed.some(o=>!o))throw Error('Incomplete finder bed')
 const units=bed.map(o=>parts(o)),neighbours=parts(body,...bed)
 for(const travel of [0,.5,1]){
   state.focus=travel
   model.update(state,0,4)
   update(...units,neighbours)
   for(const [i,list] of units.entries()){
     check(list,neighbours,'bed vs casting '+travel)
     for(const other of units.slice(i+1))check(list,other,'bed vs bed '+travel)
   }
 }
 state.focus=0
 model.update(state,0,4)
 const lens=find('Waist-level focusing magnifier'),rim=find('Magnifier · rolled retaining bezel')
 const holder=find('Magnifier · bored carrier')
 const glass=parts(lens),retainer=parts(rim),carrier=parts(holder),rest=parts(mag,lens)
 update(glass,rest,retainer,carrier)
 check(glass,rest,'glass seat')
 check(retainer,carrier,'bezel bore')
 const groups=[parts(front,mag,lid),parts(rear),parts(right),parts(left),parts(mag),parts(lid),
   parts(hood,front,rear,left,right),parts(fixture.base)]
 state.hood=true
 for(let i=0;i<=684;i++){
   if(i===103)state.magnified=true
   if(i===144)state.sport=true
   if(i===191)state.magnified=false
   if(i===247)state.sport=false
   if(i===320){state.sport=true;state.magnified=true}
   if(i===410){state.sport=false;state.magnified=false;state.hood=false}
   model.update(state,0,i===0?0:.00714)
   if(left.scale.y!==1||right.scale.y!==1||!mag.visible)throw Error('Non-rigid folding')
   update(...groups)
   for(let a=0;a<6;a++)for(let b=a+1;b<8;b++)check(groups[a],groups[b],i)
 }
 const moving=parts(hood),seat=parts(fixture.base),outside=parts(body,hood,fixture.base)
 model.update(state,0,4)
 update(outside)
 // Only the top of the standard, lugs and back can enter this swept volume.
 const top=outside.filter(({box})=>box.max.y>67&&box.min.z<35&&box.max.z>-63)
 const start=hood.matrixWorld.clone()
 for(let i=0;i<=160;i++){
   fixture.pose(i/160)
   update(moving,seat)
   check(moving,seat,i)
   check(moving,top,i)
   if(i<=48&&hood.position.y>start.elements[13]+1e-6)throw Error('Hood lifted before release')
 }
 if(fixture.lock.rotation.z<7.999*Math.PI||hood.position.y<start.elements[13]+42)
   throw Error('Thumbscrew or hood travel too short')
 fixture.pose(0)
 update(moving,seat)
 if(hood.matrixWorld.elements.some((v,i)=>Math.abs(v-start.elements[i])>1e-6))
   throw Error('Hood did not reseat')
 return '685 folding poses and 161 mount poses passed. Screen remained on the body. Mirror, screen and take-up well clear.'
}
`
const {outputFiles}=await build({stdin:{contents:entry,resolveDir:import.meta.dirname},bundle:true,write:false})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'})
try{
  const page=await browser.newPage()
  await page.addScriptTag({content:outputFiles[0].text})
  console.log(await page.evaluate(()=>window.verify()))
}finally{await browser.close()}
