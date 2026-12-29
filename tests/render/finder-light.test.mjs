// Independent integration under a uniform sky. Each cosine-weighted ray
// is intersected with the real folding assembly, including the pivots,
// spring tabs, rolled lips and loupe rim.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const source=`
import * as T from 'three'
import {MeshBVH,StaticGeometryGenerator} from 'three-mesh-bvh'
import {buildModel} from '../../src/camera/model.mjs'
import {CameraC3} from '../../src/camera/mechanics.mjs'
import {screenLighting} from '../../src/render/finder-light.mjs'

window.test=count=>{
 const state=new CameraC3(),model=buildModel(document.createElement('canvas'))
 const root=model.body,find=n=>root.getObjectByName(n)
 const hood=find('Folding hood assembly'),glass=find('Ground glass')
 const mag=find('Waist-level focusing magnifier')
 const r=new T.WebGLRenderer(),s=new T.Scene()
 s.add(root)
 const w=384,h=512
 s.environment=new T.DataTexture(new Uint8Array(w*h*4).fill(255),w,h,T.RGBAFormat)
 s.environment.needsUpdate=true
 const data=screenLighting(r,s,glass)
 const field=data.field,size=field.width
 const half=field.texture.type===T.HalfFloatType
 const table=half?new Uint16Array(size*size*4):new Uint8Array(size*size*4)
 const get=(x,y)=>half?T.DataUtils.fromHalfFloat(table[(y*size+x)*4]):table[(y*size+x)*4]/255
 const panels=[]
 hood.traverse(o=>{if(o.isMesh&&o!==mag)panels.push(o)})
 for(const {geometry:g} of panels)if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
 const generator=new StaticGeometryGenerator(panels)
 generator.attributes=['position'];generator.useGroups=false
 const metal=generator.generate(),lens=new MeshBVH(mag.geometry,{indirect:true})
 const inv=new T.Matrix4(),ray=new T.Ray(),tmp=new T.Ray()
 const pts=[.185,.49,.83].map(x=>Math.floor(x*size))
 const directions=[]
 for(let i=0;i<count;i++){
   const u=(i+.5)/count,a=2*Math.PI*i*.414213562373
   directions.push(new T.Vector3(Math.cos(a)*Math.sqrt(u),Math.sin(a)*Math.sqrt(u),Math.sqrt(1-u)))
 }
 const results=[]
 for(const [name,t,pop=0,sports=0,remove=0] of [
   ['closed',0],['rear',.48],['leaf',.704],['half',.831],['part',.91],['open',1],
   ['loupe',1,1],['sport',1,1,1],['lift',0,0,0,.71],['off',0,0,0,1]]){
   state.hood=false;state.sport=false;state.magnified=false
   model.fixture.pose(0)
   model.update(state,0,4)
   state.hood=true
   model.update(state,0,t*.714)
   if(pop){state.magnified=true;state.sport=!!sports;model.update(state,0,4)}
   model.fixture.pose(remove)
   root.updateMatrixWorld(true)
   generator.generate(metal)
   metal.computeBoundingBox()
   const bvh=new MeshBVH(metal,{indirect:true,maxLeafSize:9})
   inv.copy(mag.matrixWorld).invert()
   const reach=data.update()
   if(reach>0)r.readRenderTargetPixels(field,0,0,size,size,table)
   const samples=[]
   for(const j of pts)for(const i of pts){
     ray.origin.set((i+.5)/size-.5,(j+.5)/size-.5,0).multiplyScalar(54).applyMatrix4(glass.matrixWorld)
     let total=0
     for(const dir of directions){
       ray.direction.copy(dir).transformDirection(glass.matrixWorld)
       if(bvh.raycastFirst(ray,T.DoubleSide))continue
       const show=lens.raycastFirst(tmp.copy(ray).applyMatrix4(inv),T.DoubleSide)
       total+=(show?.889:1)*(.958-.958*(1-dir.z)**5)
     }
     samples.push([i,j,total/count,reach>0?get(i,j)*reach:0])
   }
   results.push({name,samples})
 }
 return results
}
`
const {outputFiles}=await build({stdin:{contents:source,resolveDir:import.meta.dirname},bundle:true,write:false})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
 args:['--enable-webgl','--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage(),errors=[]
 page.on('console',v=>{if(v.type()==='error')errors.push(v.text().slice(0,650))})
 await page.addScriptTag({content:outputFiles[0].text})
 const count=process.env.C3_DENSE?10500:2400
 const results=await page.evaluate(n=>window.test(n),count)
 if(errors.length)throw Error(errors[0])
 const avg=f=>f.reduce((a,b)=>a+b,0)/f.length
 let flux={},all=[]
 for(const {name,samples} of results){
   const diffs=samples.map(([, ,v,p])=>Math.abs(v-p))
   all.push(...diffs)
   flux[name]=avg(samples.map(q=>q[3]))
   console.log(name,avg(samples.map(q=>q[2])).toFixed(4),flux[name].toFixed(4),
     'mean error',avg(diffs).toFixed(4),'max',Math.max(...diffs).toFixed(4),
     'centre',samples[4].slice(2).map(x=>x.toFixed(4)).join('/'))
 }
 console.log(all.length*count,'rays, mean absolute error',avg(all))
 assert.ok(flux.closed===0&&flux.open>.1&&flux.loupe<flux.open&&flux.sport<flux.loupe&&flux.off>flux.open)
 assert.ok(avg(all)<.006&&Math.max(...all)<.023)
}finally{await browser.close()}
