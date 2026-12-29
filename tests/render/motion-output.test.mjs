// Test the display pass at equal pixel density. Hardware MSAA can
// differ at silhouettes, but an orbit must not change exposure or alpha.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const source=`
import * as T from 'three'
import {motionOutput} from '../../src/render/motion-output.mjs'
window.run=antialias=>{
 const r=new T.WebGLRenderer({antialias,alpha:true})
 r.toneMapping=T.ACESFilmicToneMapping
 const gl=r.getContext()
 const scene=new T.Scene(),eye=new T.PerspectiveCamera(37,1,.1,20)
 eye.position.z=4
 const light=new T.DirectionalLight(0xfff4cf,4.7)
 light.position.set(.7,1,1.5)
 scene.add(light,new T.HemisphereLight(0x9999ee,0xe4af83,1.51))
 const ball=new T.Mesh(new T.SphereGeometry(1,72,48),
   new T.MeshStandardMaterial({metalness:.25,roughness:.275,color:0xc4733f}))
 const halo=new T.Mesh(new T.PlaneGeometry(5,4),
   new T.MeshBasicMaterial({color:0x72c9f7,opacity:.38,transparent:true}))
 halo.position.z=-.14
 scene.add(ball,halo)
 const output=motionOutput(r),normal=r.render.bind(r)
 const msaa=gl.getParameter(gl.SAMPLES)
 let resolved=0
 r.render=(...args)=>{
   if(r.getRenderTarget()?.samples===2)resolved++
   return normal(...args)
 }
 const cases=[]
 for(const [w,h,ev] of [[377,255,.97],[289,388,1.35],[420,313,.69]]){
   r.setSize(w,h,false)
   eye.aspect=w/h;eye.updateProjectionMatrix()
   r.toneMappingExposure=ev
   halo.visible=ev!==1.35
   function frame(move){
     output(scene,eye,move,w,h)
     const buf=new Uint8Array(w*h*4)
     gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,buf)
     return buf
   }
   const a=frame(false),b=frame(true),c=frame(false)
   let difference=0,change=0,unsteady=0,peak=0
   for(let i=0;i<a.length;i++){
     if(a[i]!==c[i])unsteady++
     const delta=Math.abs(a[i]-b[i])
     difference+=delta
     if(delta>5)change++
     if(i%4!==3)peak=Math.max(peak,a[i])
   }
   cases.push({w,h,ev,peak,unsteady,mae:difference/a.length,changed:change/a.length})
 }
 const fallback=new T.WebGLRenderTarget(17,19)
 r.setRenderTarget(fallback)
 const count=resolved
 output(scene,eye,true,17,19)
 const kept=count===resolved&&r.getRenderTarget()===fallback
 const error=gl.getError()
 r.setRenderTarget(null)
 r.dispose()
 return {msaa,resolved,cases,kept,error}
}`
const {outputFiles}=await build({stdin:{contents:source,resolveDir:import.meta.dirname},bundle:true,write:false})
const browser=await chromium.launch({
 executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
 ignoreDefaultArgs:['--enable-unsafe-swiftshader'],args:['--enable-gpu']
})
try{
 const pg=await browser.newPage(),errors=[]
 pg.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,250))})
 await pg.addScriptTag({content:outputFiles[0].text})
 for(const aa of [true,false]){
   const res=await pg.evaluate(aa=>window.run(aa),aa)
   console.log('Canvas samples',res.msaa,'two-sample frames',res.resolved)
   console.table(res.cases)
   assert.equal(res.error,0)
   assert.ok(res.kept)
   if(res.msaa<4)assert.equal(res.resolved,0)
   assert.ok(res.resolved===0||res.resolved===res.cases.length)
   for(const x of res.cases){
     assert.ok(x.peak>140&&x.unsteady===0)
     assert.ok(x.changed<.012&&x.mae<.65)
     if(!res.resolved)assert.equal(x.mae,0)
   }
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
