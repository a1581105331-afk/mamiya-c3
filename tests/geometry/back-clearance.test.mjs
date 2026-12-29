// The hinge has no second display model. Sweep the meshes used in the viewer,
// including the bent hide and the moving, spring-loaded pressure plate.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
const source=`
import * as T from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {buildModel} from '../../src/camera/model.mjs'
import {backAxis} from '../../src/camera/back/back-mount.mjs'
import {CameraC3} from '../../src/camera/mechanics.mjs'
window.test=(dense)=>{
 const m=buildModel(document.createElement('canvas')),root=m.body,state=new CameraC3()
 const {fixed,hinge,pose,reset}=m.backMount
 const rod=fixed.children.filter(o=>o.name.endsWith('sliding pin'))
 const eyes=hinge.children.filter(o=>o.name==='31 · Outer eye')
 const tube=fixed.getObjectByName('31 · Slotted centre sleeve')
 const coil=fixed.getObjectByName('31 · Return spring')
 const boards=new Map(),rel=new T.Matrix4(),ray=new T.Vector3()
 const active=o=>o.visible&&(!o.parent||active(o.parent))
 let pairs=0,swings=0,samples=0
 function group(o,...skip){
   const parts=[]
   function add(p){
     if(skip.includes(p))return
     if(p.isMesh){
       const g=p.geometry
       if(!g.boundingBox)g.computeBoundingBox()
       const q={p,g,box:new T.Box3()}
       parts.push(q)
       boards.set(p,q)
     }
     p.children.forEach(add)
   }
   add(o)
   return parts
 }
 function sync(array,changed=false){
   for(const {p,g,box} of array){
     if(!active(p)){box.makeEmpty();continue}
     if(changed||p===coil){g.computeBoundingBox();g.boundsTree?.refit()}
     box.copy(g.boundingBox).applyMatrix4(p.matrixWorld)
   }
 }
 function tree(g){return g.boundsTree??(g.boundsTree=new MeshBVH(g,{indirect:true}))}
 function test(A,B,n){
   for(const a of A)if(!a.box.isEmpty())for(const b of B){
     if(a===b||b.box.isEmpty()||!a.box.intersectsBox(b.box))continue
     rel.copy(a.p.matrixWorld).invert().multiply(b.p.matrixWorld)
     pairs++
     tree(b.g)
     if(tree(a.g).intersectsGeometry(b.g,rel))
       throw Error(n+' '+(a.p.name||a.p.parent.name)+' vs '+(b.p.name||b.p.parent.name))
   }
 }
 const lid=group(hinge),base=group(root,hinge,fixed),carrier=group(fixed)
 const bearings=eyes.map(p=>boards.get(p)),sleeve=[boards.get(tube)],spring=[boards.get(coil)]
 const pins=rod.map(r=>r.children.map(o=>boards.get(o))),studs=pins.flat()
 const web=carrier.filter(a=>!studs.includes(a)&&a.p!==coil&&a.p!==tube)
 function check(ok,msg){if(!ok)throw Error(msg)}
 function set(step){
   Object.assign(state,{loaded:step===4,doorOpen:true,latchUnlocked:true,filmStep:step})
   m.update(state,40000,4);root.updateMatrixWorld(true)
   sync(lid,true);sync(base,true);sync(carrier,true)
   check(Math.abs(hinge.rotation.x-backAxis.max)<1e-7,'Wrong open stop')
 }
 const n=dense?712:178,s=dense?400:80
 for(const step of [-1,4,0]){
   set(step)
   for(let i=0;i<=n;i++){
     const a=backAxis.max*(step===4?n-i:i)/n
     hinge.rotation.x=a
     hinge.updateMatrixWorld(true)
     sync(lid)
     test(lid,base,step+' door vs body '+a)
     test(lid,carrier,step+' door vs pivot '+a)
     swings++
   }
 }
 check(rod.length===2&&eyes.length===2,'Missing pin or eye')
 const home=hinge.position.clone(),lock=rod.map(r=>r.position.x)
 for(const sign of [1,-1]){
   for(let j=0;j<=s;j++){
     const t=sign===1?j/s:1-j/s
     pose(t)
     hinge.updateMatrixWorld(true);fixed.updateMatrixWorld(true)
     sync(lid);sync(carrier)
     test(lid,base,'lid '+t)
     test(lid,carrier,'eyes '+t)
     test(studs,base,'stud vs casting '+t)
     test(studs,sleeve,'slot '+t)
     test(studs,web,'web '+t)
     test(spring,studs,'spring '+t)
     test(spring,sleeve,'spring bore '+t)
     test(pins[0],pins[1],'pin ends '+t)
     check(Math.abs(rod[0].position.x+rod[1].position.x)<1e-8,'Asymmetric release')
     const loose=t>.512
     check(loose===(home.distanceTo(hinge.position)>1e-9),'Out of order '+t)
     for(let k=0;k<2;k++){
       const r=rod[k],drive=pins[k].find(o=>o.p.name.endsWith('journal'))
       const side=Math.sign(drive.box.getCenter(ray).x)
       const overlap=side>0?drive.box.max.x-bearings[k].box.min.x:bearings[k].box.max.x-drive.box.min.x
       if(t===0)check(overlap>2.4&&Math.abs(lock[k]-r.position.x)<1e-8,'Not latched')
       if(t>=.252)check(overlap<-.55,'Moving with pin still engaged')
       if(loose)check(Math.abs(r.rotation.x)<.08,'Detent not seated')
     }
     samples++
   }
 }
 reset()
 check(hinge.position.distanceTo(home)<1e-8&&hinge.rotation.x===0,'Incorrect re-seat')
 return {swings,samples,pairs}
}
`
const {outputFiles}=await build({stdin:{contents:source,resolveDir:import.meta.dirname},bundle:true,write:false})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'})
try{
 const page=await browser.newPage()
 await page.addScriptTag({content:outputFiles[0].text})
 console.log(await page.evaluate(dense=>window.test(dense),!!process.env.C3_DENSE))
}finally{await browser.close()}
