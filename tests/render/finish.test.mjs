// Goniometric check. A small light crosses a coupon in two perpendicular
// planes. Rotate the sample and repeat. Read scene-linear reflected power
// from WebGL before tone mapping. The highlight must follow the part.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'

const source=`
import * as T from 'three'
import {RectAreaLightUniformsLib} from 'three/addons/lights/RectAreaLightUniformsLib.js'
import {millFinish} from '../../src/render/lighting.mjs'
import {sharedLTC,lightSilk} from '../../src/render/card-light.mjs'

window.probe=()=>{
  RectAreaLightUniformsLib.init()
  const size=56
  const renderer=new T.WebGLRenderer(),scene=new T.Scene()
  const target=new T.WebGLRenderTarget(size,size,{type:T.HalfFloatType})
  const cam=new T.OrthographicCamera(-4,4,4,-4,1,160)
  cam.position.z=91
  const surface=new T.Mesh(new T.PlaneGeometry(24,24))
  scene.add(surface)
  const key=new T.DirectionalLight(0xffffff,.57)
  const card=new T.RectAreaLight(0xffffff,140,7,7)
  scene.add(key,card)
  renderer.setRenderTarget(target)
  const ltc=sharedLTC(T.ShaderChunk.lights_physical_pars_fragment)
  let data=new Uint16Array(size*size*4)
  function read(){
    renderer.render(scene,cam)
    renderer.readRenderTargetPixels(target,0,0,target.width,target.height,data)
    let sum=0
    for(let i=0;i<data.length;i+=4)sum+=T.DataUtils.fromHalfFloat(data[i+1])
    return sum/(target.width*target.height)
  }
  const out=[]
  for(const mode of ['brushed','turned','cast']){
    const m=millFinish(new T.MeshStandardMaterial({color:0xd0d0d0,roughness:.325,metalness:.926}),mode)
    const prepare=m.onBeforeCompile
    m.onBeforeCompile=(s,r)=>{prepare(s,r);lightSilk(s);s.fragmentShader=ltc(s.fragmentShader)}
    surface.material=m
    // Keep the lathe sample a small arc at r=42 mm, tangent along X.
    const offset=mode==='turned'?42:0
    surface.geometry=new T.PlaneGeometry(18,18).translate(0,offset,0)
    for(const type of ['card','key']){
      key.visible=type==='key'
      card.visible=type==='card'
      const light=key.visible?key:card
      const values=[]
      for(const rot of [0,Math.PI/2]){
        surface.rotation.z=rot
        surface.position.set(offset*Math.sin(rot),-offset*Math.cos(rot),0)
        for(const x of [true,false]){
          const profile=[]
          for(let deg=0;deg<=50;deg+=2){
            const a=deg*Math.PI/180,q=Math.sin(a)*190
            light.position.set(x?q:0,x?0:q,Math.cos(a)*190)
            light.lookAt(0,0,0)
            profile.push(read())
          }
          values.push(profile)
        }
      }
      const flux=[]
      if(type==='card')for(const side of [16,56,280]){
        surface.rotation.z=0;surface.position.set(0,-offset,0)
        renderer.setRenderTarget(null);target.setSize(side,side);renderer.setRenderTarget(target);data=new Uint16Array(side*side*4)
        const line=[]
        for(let deg=0;deg<=36;deg+=3){
          const a=deg*Math.PI/180
          light.position.set(190*Math.sin(a),0,190*Math.cos(a))
          light.lookAt(0,0,0)
          line.push(read())
        }
        flux.push([line[0],line.reduce((a,b)=>a+b,0)-.5*line[0]])
      }
      renderer.setRenderTarget(null);target.setSize(size,size);renderer.setRenderTarget(target);data=new Uint16Array(size*size*4)
      out.push({mode,type,values,flux})
    }
  }
  return out
}
`
const {outputFiles}=await build({stdin:{contents:source,resolveDir:import.meta.dirname},bundle:true,write:false})
const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-webgl','--ignore-gpu-blocklist']})
try{
 const pg=await b.newPage(),errors=[]
 pg.on('console',v=>{if(v.type()==='error')errors.push(v.text().slice(0,1000))})
 await pg.addScriptTag({content:outputFiles[0].text})
 const results=await pg.evaluate(()=>window.probe())
 if(errors.length)throw Error(errors[0])
 for(const {mode,type,values,flux}of results){
   const width=values.map(line=>{
     const peak=Math.max(...line),i=line.findIndex(v=>v<peak*.5)
     return 2*(i-1+(line[i-1]-.5*peak)/(line[i-1]-line[i]))
   })
   if(flux.length){
     console.log(mode,'scale',flux.map(f=>f.map(v=>v.toFixed(4)).join('/')).join(' '))
     for(const [peak,power] of flux){
       assert.ok(Math.abs(peak/flux[2][0]-1)<.065,'Peak changed with sample size')
       assert.ok(Math.abs(power/flux[2][1]-1)<.052,'Excess brightness drift at distance')
     }
   }
   const [a,b,c,d]=width
   console.log(mode,type,'half-angle',width.map(v=>v.toFixed(2)).join(' '),'peak',values[0][0].toFixed(4))
   assert.ok(width.every(v=>isFinite(v)&&v>0)&&values[0][0]>.035)
   assert.ok(Math.abs(a-d)+Math.abs(b-c)<.9)
   if(mode==='cast')assert.ok(Math.abs(a-b)<1.)
   else assert.ok(b>a*1.5&&c>d*1.5)
 }
}finally{await b.close()}

