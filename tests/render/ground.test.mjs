// Compare the world-space irradiance field to independent cosine-weighted
// hemisphere probes. Use the actual mesh (including every instance) as the
// reference and ensure opening the bellows changes the shadow away from feet.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const source=`
import * as T from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {buildModel} from '../../src/camera/model.mjs'
import {CameraC3} from '../../src/camera/mechanics.mjs'
import {makeGround} from '../../src/render/ground.mjs'

function reference(root){
 root.updateMatrixWorld(true)
 const m=new T.Matrix4(),list=[]
 let verts=0,inds=0
 root.traverseVisible(o=>{
    if(!o.isMesh||o.material.transparent||o.material.transmission>0||o.material.alphaTest>0)return
    const g=o.geometry
    for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
      if(o.isInstancedMesh){o.getMatrixAt(i,m);m.premultiply(o.matrixWorld)}
      else m.copy(o.matrixWorld)
      list.push([g,m.clone()])
      verts+=g.attributes.position.count;inds+=g.index?.count??g.attributes.position.count
    }
 })
 const p=new T.BufferAttribute(new Float32Array(3*verts),3),idx=new Uint32Array(inds),v=new T.Vector3()
 let at=0,top=0,ground=Infinity
 for(const [g,transform] of list){
   const a=g.attributes.position
   if(g.index)for(const i of g.index.array)idx[top++]=at+i
   else for(let i=0;i<a.count;i++)idx[top++]=at+i
   for(let i=0;i<a.count;i++){
     v.fromBufferAttribute(a,i).applyMatrix4(transform)
     p.setXYZ(at++,v.x,v.y,v.z)
     ground=Math.min(ground,v.y)
   }
 }
 const body=new T.BufferGeometry()
 body.setAttribute('position',p)
 body.setIndex(new T.BufferAttribute(idx,1))
 const bvh=new MeshBVH(body)
 console.log('Reference surface',inds/3,'triangles, lowest vertex',ground)
 return {ground,bvh}
}

window.check=(dense,draw)=>{
 const renderer=new T.WebGLRenderer({antialias:false}),stage=new T.Scene()
 const model=buildModel(document.createElement('canvas')),state=new CameraC3()
 stage.add(model.body)
 const floor=makeGround(renderer,stage)
 const cam=new T.PerspectiveCamera(30,1,4,1100)
 cam.position.set(-80,230,380);cam.lookAt(0,0,0);cam.updateMatrixWorld()
 const read=(focus,key,fast)=>{
   state.focus=focus
   model.update(state,4000,4)
   floor.update(cam,key,fast)
   const t=floor.irradiance,w=t.width,arr=new Uint8Array(4*w*w)
   renderer.readRenderTargetPixels(t,0,0,w,w,arr)
   const span=floor.plane.geometry.parameters.width
   return (x,z,k=0)=>{
     const u=(x/span+.5)*w-.5,v=((z-floor.plane.position.z)/span+.5)*w-.5
     const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j
     const f=(s,t)=>arr[((j+t)*w+i+s)*4+k]/255
     return (1-b)*((1-a)*f(0,0)+a*f(1,0))+b*((1-a)*f(0,1)+a*f(1,1))
   }
 }
 const rest=read(0,'base',false),out=read(1,'extended',false),quick=read(draw,null,true)
 const field=draw===0?rest:out
 const {bvh,ground}=reference(model.body),y=floor.plane.position.y
 const count=dense?1225:361,ray=new T.Ray()
 const directions=[]
 for(let i=0;i<count;i++){
   const a=(i+.5)/count,t=i*2.399963229728653,u=Math.sqrt(a)
   directions.push(new T.Vector3(u*Math.cos(t),Math.sqrt(1-a),u*Math.sin(t)))
 }
 const probes=[]
 function sample(x,z){
   let occ=0
   ray.origin.set(x,y,z)
   for(const d of directions){
     ray.direction.copy(d)
     if(bvh.raycastFirst(ray,T.DoubleSide))occ++
   }
   probes.push([x,z,occ/count,field(x,z),quick(x,z),out(x,z)-rest(x,z)])
 }
 const step=dense?9:15
 for(let x=-107;x<=107;x+=step)for(let z=-112;z<=157;z+=step)sample(x,z)
 for(const side of [-1,1])for(const p of [[53.8,29.62],[42,-33.74],[31,-16],[45,12],[45,25],[44,-31],[49,34],[30,31]])sample(side*p[0],p[1])
 const shift=[[0,102],[12,116],[-13,102],[20,91]].map(([x,z])=>out(x,z)-rest(x,z))
 return {probes,rays:count*probes.length,clearance:ground-y,shift}
}
`
const {outputFiles}=await build({stdin:{contents:source,resolveDir:import.meta.dirname},bundle:true,write:false})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
 ignoreDefaultArgs:['--enable-unsafe-swiftshader'],args:['--enable-gpu']})
try{
 const page=await browser.newPage()
 const failures=[]
 page.on('pageerror',e=>failures.push(e.message))
 page.on('console',m=>{if(m.type()==='error')failures.push(m.text());else console.log(m.text().slice(0,180))})
 await page.addScriptTag({content:outputFiles[0].text})
 for(const focus of [0,1]){
   const r=await page.evaluate(([dense,x])=>window.check(dense,x),[!!process.env.C3_DENSE,focus])
   const mean=a=>a.reduce((u,v)=>u+v,0)/a.length
   const delta=k=>r.probes.map(p=>Math.abs(p[k]-p[2]))
   const quick=mean(delta(4)),full=mean(delta(3))
   const worst=[...r.probes].sort((p,q)=>Math.abs(q[3]-q[2])-Math.abs(p[3]-p[2]))
   console.log('Focus',focus,'samples',r.rays,'mean error',full,'moving',quick,'gap',r.clearance,'shadow change',mean(r.shift))
   if(process.env.C3_REPORT)console.log(JSON.stringify(r.probes))
   console.log('Worst points',JSON.stringify(worst.slice(0,4).map(p=>p.map(v=>+v.toFixed(3)))))
   assert.ok(r.clearance>=0&&r.clearance<.05)
   assert.ok(mean(r.shift)>.24)
   assert.ok(full<.016&&quick<.027)
   assert.deepEqual(failures,[])
 }
}finally{await browser.close()}
