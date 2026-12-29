// A straight edge above a flat receiver gives a closed-form reference
// for the penumbra of a finite rectangular lamp. Move the edge and
// rotate the source, keeping a single scene and projection cache.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'

const source=`
import * as T from 'three'
import {cardProjection,visibilityShader} from '../../src/render/card-projection.mjs'
window.check=()=>{
 const scene=new T.Scene(),R=new T.WebGLRenderer()
 const eye=new T.OrthographicCamera(-30,30,2,-2,2,250)
 eye.position.z=97;eye.updateMatrixWorld()
 const receiving=new T.Mesh(new T.PlaneGeometry(150,110),new T.MeshStandardMaterial())
 const flag=new T.Mesh(new T.PlaneGeometry(54,108),new T.MeshStandardMaterial())
 const lamps=[]
 for(let i=0;i<7;i++){
   const l=new T.RectAreaLight(0xffffff,1,52+12*i,164)
   l.position.set(0,0,218+i*3)
   l.lookAt(0,0,0)
   lamps.push(l);scene.add(l)
 }
 scene.add(flag,receiving)
 const projected=cardProjection(R,scene)
 const W=720,H=72
 const target=new T.WebGLRenderTarget(W,H,{depthBuffer:false})
 const uniforms={...projected.inputs,which:{value:0},cam:{value:new T.Matrix4()}}
 const material=new T.ShaderMaterial({
   uniforms,depthTest:false,depthWrite:false,
   vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:visibilityShader+\`
     uniform int which;
     uniform mat4 cam;
     void main(){
       vec2 st=gl_FragCoord.xy/vec2(720.,72.)-.5;
       vec3 p=(cam*vec4(st*vec2(60.,4.),0.,1.)).xyz;
       float r=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
       float v=c3Emitter(which,p,mat3(cam)[2],r);
       gl_FragColor=vec4(vec3(v),1.);
     }
   \`
 })
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),material)
 quad.frustumCulled=false
 const pixels=new Uint8Array(W*H*4)
 const rows=[]
 function sample(i,offset,height,rotated=false){
   const l=lamps[i]
   l.rotation.z=rotated?Math.PI/2:0
   flag.visible=height>0
   flag.position.set(-27+offset,0,height)
   scene.updateMatrixWorld(true)
   const signature=offset+'/'+height
   const rev=projected.prepare(eye,signature,false)
   eye.position.x=height*.16;eye.lookAt(-1,.7,3.4);eye.updateMatrixWorld()
   if(projected.prepare(eye,signature,false)!==rev)throw Error('Orbit rebuilt the projections')
   uniforms.cam.value.copy(eye.matrixWorldInverse)
   uniforms.which.value=i
   R.setRenderTarget(target)
   R.render(quad,eye)
   R.readRenderTargetPixels(target,0,0,W,H,pixels)
   R.setRenderTarget(null)
   const w=rotated?l.height:l.width
   const half=w*.5*height/(l.position.z-height),centre=offset*l.position.z/(l.position.z-height)
   let area=0,rms=0,peak=0,width=0,mid=0,n=0
   for(let x=0;x<W;x++){
     let v=0
     for(let y=0;y<H;y++)v+=pixels[(y*W+x)*4]
     v/=H*255
     const mm=((x+.5)/W-.5)*60
     const mean=height===0?1:Math.max(0,Math.min(1,.5+.5*(mm-centre)/half))
     const delta=Math.abs(v-mean)
     if(Math.abs(mm-centre)<Math.max(1,half*1.1)){n++;rms+=delta*delta}
     area+=delta*60/W;peak=Math.max(peak,delta)
     width+=6*v*(1-v)*60/W
     mid+=(1-v)*60/W
   }
   rows.push({i,offset,height,rotated,expected:2*half,width,shift:height>0?mid-30-centre:mid,area,rms:Math.sqrt(rms/n),peak})
 }
 for(const h of [2,6,11,22,38])sample(4,0,h)
 for(let i=0;i<7;i++)sample(i,-3.61,13)
 sample(4,4.12,18);sample(4,4.12,18,true)
 sample(4,0,0)
 return rows
}
`
const {outputFiles}=await build({stdin:{contents:source,resolveDir:import.meta.dirname},bundle:true,write:false})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-webgl','--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage(),errors=[]
 page.on('console',v=>{if(v.type()==='error')errors.push(v.text().slice(0,1000))})
 await page.addScriptTag({content:outputFiles[0].text})
 const rows=await page.evaluate(()=>window.check())
 if(errors.length)throw Error(errors[0])
 for(const {i,height,expected,width,shift,area,rms,peak} of rows){
   console.log(i,height,...[expected,width,shift,area,rms,peak].map(v=>v.toFixed(4)))
   assert.ok(Math.abs(shift)<.189,'Unexpected displacement of the edge')
   assert.ok(area<.23&&rms<.049&&peak<.068,'Occlusion differs from the analytic profile')
   if(height)assert.ok(Math.abs(width/expected-1)<.018,'Shadow width changed')
   else assert.equal(area,0,'Removed flag still occludes the lamp')
 }
}finally{await browser.close()}
