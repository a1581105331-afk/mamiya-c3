// Compare visible emulsion pixels with rays refracted by the actual meshes.
// No GLSL prescription or pupil table is read by the reference calculation.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
const source=`
import * as T from 'three'
import {meshPath} from '../../src/study/mesh-optics-reference.mjs'
import {buildModel,studio} from '../../src/camera/model.mjs'
import {contactShadows} from '../../src/render/contact-shadows.mjs'
import {CameraC3} from '../../src/camera/mechanics.mjs'

const width=313,canvas=document.createElement('canvas')
const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true})
renderer.setSize(width,width,false)
const stage=new T.Scene()
studio(renderer,stage)
stage.background=new T.Color(0)
stage.environmentIntensity=0
stage.traverse(o=>{if(o.isLight)o.intensity=0})
const state=new CameraC3(),m=buildModel(canvas)
stage.add(m.body)
const render=contactShadows(renderer,stage)
const cam=new T.PerspectiveCamera(15,1,.1,640),eye=new T.Raycaster()
const rgb=new Uint8Array(width*width*4)
const vec=(...args)=>new T.Vector3(...args)
const emulsion=m.body.getObjectByName('120 · unexposed film')
if(!emulsion)throw Error('Film not found')
const label=hue=>new T.MeshBasicMaterial({color:hue,side:T.DoubleSide,toneMapped:false})
emulsion.material=label(0x00ffff)
m.body.traverse(o=>{if(o.userData.gauge)o.material=label(o.name.startsWith('Shutter')?0xff0000:0x00ff00)})
let checked=0,frame=0,miss=0,over=0,unexplained=0
`

const sample=`
window.probe=()=>{
 const stats=[]
 for(const [mm,focus,ap,shut,yaws] of [
   [80,0,8,1,[0,.266,.334,.375,.405,.517]],
   [80,0,2.8,1,[.26,.405]],
   [80,0,8,0,[0,.38]],
   [80,0,5.6,.39,[.013,.227,.347]],
   [80,0,16,1,[0,.23,.362]],
   [80,.76,5.6,1,[.132,.235]],
   [105,0,8,1,[0,.238,.292]],
   [105,.86,3.5,1,[.12,.251]],
   [105,1,11,.5,[.048,.121,.214]],
   [105,1,3.5,0,[0,.174]]]){
   Object.assign(state,{lens:mm,focus,aperture:ap,loaded:true,frame:4,filmStep:4})
   m.update(state,performance.now()+6000,4)
   const train=m.optics(mm)
   train.drive((mm===80?2.8:3.5)/ap,shut)
   m.body.updateMatrixWorld(true)
   const pivot=train.group.matrixWorld
   const cells=[train.front,train.mid,train.rear].flatMap(p=>p.children.filter(o=>o.userData.opticalGlass))
   const trace=meshPath(m.body,pivot,cells,emulsion)
   const target=vec(0,0,19.23).applyMatrix4(pivot)
   for(const yaw of yaws){
     const pitch=.012,d=41/(2*Math.tan(Math.PI*15/360))
     cam.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(d).add(target)
     cam.lookAt(target)
     cam.updateMatrixWorld()
     render(cam,undefined,false)
     const gl=renderer.getContext()
     gl.readPixels(0,0,width,width,gl.RGBA,gl.UNSIGNED_BYTE,rgb)
     let valid=0,seen=0,missing=0,extra=0,far=0
     function rayAt(x,y){
       eye.setFromCamera({x:(2*x+1)/width-1,y:(2*y+1)/width-1},cam)
       return trace(eye.ray)
     }
     const nearEdge=(x,y,lit)=>{
       // The drawing filters coverage across a pixel. Only count a
       // mismatch as a boundary sample when an independent ray inside
       // that same pixel actually changes its visibility.
       for(const dx of [-.499,0,.499])for(const dy of [-.499,0,.499]){
         if((dx||dy)&&rayAt(x+dx,y+dy)===lit)return true
       }
       return false
     }
     for(let y=19;y<width-16;y+=4)for(let x=19;x<width-16;x+=4){
       const i=4*(x+y*width),blue=rgb[i+2]>135&&rgb[i+1]>140
       const visible=rayAt(x,y)
       if(visible!==blue&&!nearEdge(x,y,blue))far++
       checked++
       if(visible)valid++
       if(blue)seen++
       if(visible&&!blue)missing++
       if(blue&&!visible)extra++
     }
     miss+=missing;over+=extra;frame+=valid
     stats.push([mm,focus,ap,shut,yaw,valid,seen,missing,extra,far])
     unexplained+=far
   }
 }
 return {stats,checked,miss,over,frame,unexplained}
}
`
const {outputFiles}=await build({stdin:{contents:source+sample,resolveDir:import.meta.dirname},bundle:true,write:false})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
 args:['--enable-webgl','--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage()
 const errors=[]
 page.on('console',v=>{if(v.type()==='error')errors.push(v.text().slice(0,450))})
 await page.addScriptTag({content:outputFiles[0].text})
 const result=await page.evaluate(()=>window.probe())
 if(errors.length)throw Error(errors[0])
 console.log('mm draw f open yaw | mesh film pixels, rendered, missing, extra, away from edge')
 for(const r of result.stats)console.log(r.join(' '))
 const {stats,checked,miss,over,frame,unexplained}=result
 console.log({checked,miss,over,frame,unexplained})
 if(unexplained||frame<6600||stats.some(([, , ,open,,truePixels,actual,dropped,added])=>
    open===0?truePixels||actual:dropped+added>3+.035*truePixels))throw Error('Film registration or shutter closure')
}finally{await browser.close()}

