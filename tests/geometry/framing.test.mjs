// A reflected/refracted ray may reach a part that is outside a macro
// photograph. Widen the field with the same nodal point and pixel pitch,
// then compare the corresponding area of the front element. An opaque
// out-of-frame smear used to fill the upper wrench-slot inspection.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
const source=`
import * as T from 'three'
import {CameraC3} from '../../src/camera/mechanics.mjs'
import {buildModel,studio} from '../../src/camera/model.mjs'
import {contactShadows} from '../../src/render/contact-shadows.mjs'
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
renderer.toneMapping=T.ACESFilmicToneMapping
const scene=new T.Scene()
scene.background=new T.Color(0x23242a)
studio(renderer,scene)
const m=buildModel(document.createElement('canvas')),state=new CameraC3()
scene.add(m.body)
const draw=contactShadows(renderer,scene)
const gl=renderer.getContext(),eye=new T.PerspectiveCamera(15,1,20,4000)
const origin=new T.Vector3(),n=400
function capture(magnification,dynamic){
  const size=n*magnification
  renderer.setSize(size,size,false)
  eye.fov=2*Math.atan(magnification*Math.tan(7.5*Math.PI/180))*180/Math.PI
  eye.updateProjectionMatrix()
  draw(eye,null,dynamic)
  const pixels=new Uint8Array(n*n*4)
  const pad=(size-n)/2
  gl.readPixels(pad,pad,n,n,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
  if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL readback failed')
  // The optical tile must not affect the viewer's position or projection.
  const centre=origin.clone().project(eye)
  if(eye.layers.mask!==1||!Number.isFinite(centre.z)||Math.hypot(centre.x,centre.y)>1e-6||
    Math.abs(eye.projectionMatrix.elements[0]-1/(Math.tan(7.5*Math.PI/180)*magnification))>1e-5)
    throw Error('Altered observer projection')
  return pixels
}
window.measure=()=>{
  const report=[]
  for(const [mm,target,pitch,yaw,span,roi] of [
    [80,[-16,4.4,54],.423,-.283,13,[.862,.92,.635,.9]],
    [80,[-15.8,4.4,54],.423,-.283,13,[.86,.916,.644,.87]],
    [80,[15.98,-18.4,54],-.423,.283,13,[.08,.138,.1,.365]],
    [105,[-16,4.4,62],.423,-.283,13,[.862,.92,.635,.9]]
  ]){
    Object.assign(state,{lens:mm,aperture:5.6})
    m.update(state,10000,4)
    scene.userData.illuminate(0,0)
    origin.set(...target)
    eye.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
      .multiplyScalar(span/(2*Math.tan(7.5*Math.PI/180))).add(origin)
    eye.lookAt(origin)
    for(const drag of [false,true]){
      const macro=capture(1,drag),wide=capture(2,drag)
      let total=0,count=0,big=0
      for(let j=Math.ceil(n*roi[2]);j<n*roi[3];j++)for(let i=Math.ceil(n*roi[0]);i<n*roi[1];i++){
        const f=4*((n-j-1)*n+i)
        let d=0
        for(let c=0;c<3;c++)d=Math.max(d,Math.abs(macro[f+c]-wide[f+c]))
        total+=d;count++;if(d>14)big++
      }
      report.push({mm,drag,pixels:count,avg:+(total/count).toFixed(2),large:+(big/count).toFixed(3)})
    }
  }
  return report
}
`
const {outputFiles}=await build({stdin:{contents:source,resolveDir:import.meta.dirname},bundle:true,write:false})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
 ignoreDefaultArgs:['--enable-unsafe-swiftshader'],args:['--enable-gpu']})
try{
 const page=await browser.newPage()
 const errors=[]
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,460))})
 await page.addScriptTag({content:outputFiles[0].text})
 const report=await page.evaluate(()=>window.measure())
 if(errors.length)throw Error(errors[0])
 console.table(report)
 if(report.some(r=>r.avg>1.5||r.large>.015))throw Error('Off-frame lens samples diverged between crops')
}finally{await browser.close()}

