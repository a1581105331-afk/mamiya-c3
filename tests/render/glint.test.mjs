// A moving strip light often covers less than one display pixel after
// reflection in the inner cemented doublet. Use high resolution *linear*
// radiance as reference. No exposure transform, JPEG or display gamma.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
const source=`
import * as T from 'three'
import {buildModel,studio} from '../../src/camera/model.mjs'
import {CameraC3} from '../../src/camera/mechanics.mjs'
import {contactShadows} from '../../src/render/contact-shadows.mjs'
window.test=(side,scale)=>{
 const R=new T.WebGLRenderer({antialias:false}),S=new T.Scene(),cam=new T.PerspectiveCamera(9,1,.1,610)
 studio(R,S)
 S.background=new T.Color(0)
 S.environmentIntensity=0
 const cards=S.children.filter(o=>o.isLight)
 cards.forEach((o,i)=>{if(i!==6)o.intensity=0})
 const m=buildModel(document.createElement('canvas')),state=new CameraC3()
 S.add(m.body)
 const draw=contactShadows(R,S)
 Object.assign(state,{hood:false,lens:80,focus:0,cap:false})
 m.update(state,0,4)
 m.body.updateMatrixWorld(true)
 const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType})
 const make=n=>new Uint16Array(n*n*4)
 const radiance=T.DataUtils.fromHalfFloat
 const small=make(side),large=make(side*scale)
 const spot=new T.Vector3()
 const render=(w,b)=>{
    R.setSize(w,w,false)
    target.setSize(w,w)
    R.setRenderTarget(target)
    draw(cam,undefined,true)
    R.readRenderTargetPixels(target,0,0,w,w,b)
 }
 const output=[]
 for(const [role,angle,pitch] of [['upper',0,.08],['lower',0,.08],['upper',.172,.021],['lower',-.2,.148],['upper',-.214,.1]]){
   const top=role==='upper',span=top?26:32
   spot.set(0,top?43:-7,54.3)
   const distance=span/(2*Math.tan(cam.fov*Math.PI/360))
   cam.position.set(Math.sin(angle)*Math.cos(pitch),Math.sin(pitch),Math.cos(angle)*Math.cos(pitch)).multiplyScalar(distance).add(spot)
   cam.lookAt(spot);cam.updateMatrixWorld()
   render(side*scale,large)
   render(side,small)
   let low=0,high=0,error=0,peak=0,worst=0,active=0
   for(let y=0;y<side;y++)for(let x=0;x<side;x++){
     if((x-side*.5+.5)**2+(y-side*.5+.5)**2>(.42*side)**2)continue
     const intensity=(b,j)=>.25*radiance(b[j])+.5*radiance(b[j+1])+.25*radiance(b[j+2])
     let v=intensity(small,4*(x+y*side)),q=0
     for(let i=0;i<scale;i++)for(let j=0;j<scale;j++)
       q+=intensity(large,4*((y*scale+i)*side*scale+x*scale+j))
     q/=scale*scale
     if(v>.018||q>.018)active++
     low+=v;high+=q
     error+=Math.abs(q-v)
     worst=Math.max(worst,Math.abs(v-q))
     peak=Math.max(peak,q)
   }
   output.push({role,angle,pitch,active,low,high,error,peak,worst})
 }
 return output
}
`
const {outputFiles}=await build({stdin:{contents:source,resolveDir:import.meta.dirname},bundle:true,write:false})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
 args:['--enable-webgl','--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage(),errors=[]
 page.on('console',v=>{if(v.type()==='error')errors.push(v.text().slice(0,680))})
 await page.addScriptTag({content:outputFiles[0].text})
 const factor=process.env.C3_DENSE?9:5
 const rows=await page.evaluate(f=>window.test(85,f),factor)
 if(errors.length)throw Error(errors[0])
 let error=0,total=0
 for(const {role,angle,active,low,high,error:e,peak,worst}of rows){
   console.log(role,angle,active,'flux',low.toFixed(3),high.toFixed(3),'relative absolute error',
     (e/high).toFixed(4),'peak',peak.toFixed(3),'worst',worst.toFixed(3))
   error+=e;total+=high
 }
 console.log(factor+'x'+factor,'reference, error',error/total)
 if(!(total>100&&error/total<.05)||rows.some(r=>r.active<28||!(Math.abs(r.low/r.high-1)<.025)))
   throw Error('Unstable or missing strip reflection')
}finally{await browser.close()}
