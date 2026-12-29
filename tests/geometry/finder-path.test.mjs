// Look into the viewing lens from many directions. Only in this test
// replace the outgoing radiance with a live ray coordinate and coverage.
// Compare against independently traced triangle normals and obstacles.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
const source=`
import * as T from 'three'
import {meshPath} from '../../src/study/mesh-optics-reference.mjs'
import {buildModel,studio} from '../../src/camera/model.mjs'
import {contactShadows} from '../../src/render/contact-shadows.mjs'
import {CameraC3} from '../../src/camera/mechanics.mjs'
window.probe=()=>{
 const w=313,rgb=new Uint8Array(w*w*4)
 const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true})
 renderer.setSize(w,w,false)
 renderer.outputColorSpace=T.LinearSRGBColorSpace
 const stage=new T.Scene()
 studio(renderer,stage)
 stage.background=new T.Color(0)
 stage.environmentIntensity=0
 stage.traverse(o=>{if(o.isLight)o.intensity=0})
 const state=new CameraC3(),m=buildModel(document.createElement('canvas'))
 const mirror=m.body.getObjectByName('45 degree folding mirror')
 const screen=m.body.getObjectByName('Ground glass')
 stage.add(m.body)
 const render=contactShadows(renderer,stage)
 const cam=new T.PerspectiveCamera(15,1,.1,640),eye=new T.Raycaster()
 const gl=renderer.getContext(),uv=new T.Vector3()
 for(const mm of [80,105]){
   const lens=m.optics(mm).finder.children.find(o=>o.userData.viewingPort)
   if(!lens)throw Error('No entry surface')
   const mat=lens.material,old=mat.onBeforeCompile
   mat.onBeforeCompile=function(shader,r){
     old.call(this,shader,r)
     shader.fragmentShader=shader.fragmentShader.replace(
       'return vec4(light+energy*substrate.rgb,max(substrate.a,1.-min(min(energy.x,energy.y),energy.z)));',
       'return vec4(.5-groundHit/54.,step(.5,onScreen),1.);')
   }
 }
 const rows=[]
 let n=0,total=0,off=0,bad=0,maxError=0,invalid=[]
 for(const [mm,focus,r] of [[80,0,.32],[80,.62,.219],[80,1,.189],[105,0,.289],[105,1,.205]]){
   Object.assign(state,{lens:mm,focus,hood:true,cap:false})
   m.update(state,performance.now()+6000,4)
   m.body.updateMatrixWorld(true)
   const front=m.optics(mm).finder,pivot=front.matrixWorld
   const trace=meshPath(m.body,pivot,front.children.filter(o=>o.userData.opticalGlass),screen,mirror)
   const target=new T.Vector3(0,0,mm===80?18:24).applyMatrix4(pivot)
   const distance=42/(2*Math.tan(Math.PI*15/360))
   for(const [x,y] of [[0,0],[.5,.1],[.87,.76],[.94,.01],[.018,.93],[0,-.94],[-1.1,.1],[1.4,0]]){
     const a=x*r,b=y*r
     cam.position.set(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)).multiplyScalar(distance).add(target)
     cam.lookAt(target)
     cam.updateMatrixWorld()
     render(cam,undefined,false)
     gl.readPixels(0,0,w,w,gl.RGBA,gl.UNSIGNED_BYTE,rgb)
     let hit=0,lit=0,edge=0,far=0,error=0
     const rayAt=(p,q)=>{
       eye.setFromCamera({x:(2*p+1)/w-1,y:(2*q+1)/w-1},cam)
       return trace(eye.ray,uv)
     }
     const nearEdge=(p,q,v)=>{
       for(const dx of [-.499,0,.499])for(const dy of [-.499,0,.499]){
         if((dx||dy)&&rayAt(p+dx,q+dy)===v)return true
       }
       return false
     }
     for(let v=19;v<w-16;v+=4)for(let u=19;u<w-16;u+=4){
       const k=4*(v*w+u),visible=rayAt(u,v),pixel=rgb[k+2]>140
       n++
       if(visible)hit++
       if(pixel)lit++
       if(visible&&pixel){
         const dx=(rgb[k]/255-.5)*54-uv.x,dy=(rgb[k+1]/255-.5)*54-uv.y
         error=Math.max(error,Math.abs(dx),Math.abs(dy))
       }
       if(visible!==pixel){
         if(nearEdge(u,v,pixel))edge++
         else {
           if(invalid.length<12)invalid.push([mm,focus,x,y,u,v,visible,rgb[k],rgb[k+1]])
           far++
         }
       }
     }
     total+=hit;off+=edge;bad+=far
     maxError=Math.max(error,maxError)
     rows.push([mm,focus,x,y,hit,lit,edge,far,error.toFixed(3)])
   }
 }
 return {rows,n,total,off,bad,maxError,invalid}
}
`
const {outputFiles}=await build({stdin:{contents:source,resolveDir:import.meta.dirname},bundle:true,write:false})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
 args:['--enable-webgl','--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage()
 const errors=[]
 page.on('console',v=>{if(v.type()==='error')errors.push(v.text().slice(0,640))})
 await page.addScriptTag({content:outputFiles[0].text})
 const {rows,...results}=await page.evaluate(()=>window.probe())
 if(errors.length)throw Error(errors[0])
 console.log('mm focus yaw pitch | physical rendered edge unexplained maxXYmm')
 for(const r of rows)console.log(r.join(' '))
 console.log(JSON.stringify(results))
 if(results.bad||results.total<10000||results.maxError>.15||results.off>.004*results.total)
   throw Error('Viewer registration or clearance')
}finally{await browser.close()}
