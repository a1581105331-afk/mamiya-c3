// Compare the same cropped section of pressed hide at working distance
// and under a magnifier. Test response to two directions of the softbox.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const source=`
import * as T from 'three'
import {RectAreaLightUniformsLib} from 'three/addons/lights/RectAreaLightUniformsLib.js'
import {pressFinish,paintLeatherGrain} from '../../src/materials/hide-surface.mjs'
import {embossHide,workingHide,hideLevel} from '../../src/materials/hide-relief.mjs'
import {sharedLTC} from '../../src/render/card-light.mjs'
window.probe=()=>{
  RectAreaLightUniformsLib.init()
  const R=new T.WebGLRenderer(),S=new T.Scene()
  const target=new T.WebGLRenderTarget(8,8,{type:T.HalfFloatType,samples:4})
  const C=new T.OrthographicCamera(-10,10,10,-10,1,130)
  C.position.z=80
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  paintLeatherGrain(canvas.getContext('2d'),512,512)
  const m=pressFinish(new T.MeshStandardMaterial({vertexColors:true,metalness:.016}),26,26)
  const prepare=m.onBeforeCompile,ltc=sharedLTC(T.ShaderChunk.lights_physical_pars_fragment)
  m.onBeforeCompile=(s,r)=>{prepare(s,r);s.fragmentShader=ltc(s.fragmentShader)}
  const full=embossHide(new T.BoxGeometry(26,26,.72).toNonIndexed(),null,.36,26,26,true)
  const o=new T.Mesh(full,m),lamp=new T.RectAreaLight(0xffffff,8,119,188)
  S.add(lamp,o)
  S.add(new T.AmbientLight(0xffffff,.74))
  function patch(n){
    target.setSize(n,n)
    const level=hideLevel(n/20)
    o.geometry=level==='full'?full:workingHide(full,level==='distant')
    R.setRenderTarget(target)
    R.render(S,C)
    const data=new Uint16Array(n*n*4)
    R.readRenderTargetPixels(target,0,0,n,n,data)
    R.setRenderTarget(null)
    return Float32Array.from({length:n*n},(_,i)=>T.DataUtils.fromHalfFloat(data[4*i+1]))
  }
  const out=[]
  for(const a of [.17,.92]){
    lamp.position.set(215*Math.sin(a),61,215*Math.cos(a))
    lamp.lookAt(0,0,0)
    const w=960,reference=patch(w)
    for(const n of [60,80,96,120,160,320]){
      const k=w/n,image=patch(n)
      let energy=0,power=0,s2=0,error=0
      const deltas=[]
      for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i++){
        let s=0
        for(let t=0;t<k;t++)for(let r=0;r<k;r++)s+=reference[(y*k+t)*w+x*k+r]
        const mean=s/(k*k),v=image[i]
        const d=255*(Math.sqrt(v)-Math.sqrt(mean))
        s2+=d*d;error+=Math.abs(d)
        energy+=v;power+=mean
        deltas.push(Math.abs(d))
      }
      deltas.sort((a,b)=>a-b)
      out.push([a,n/20,energy/power,Math.sqrt(s2/(n*n)),error/(n*n),deltas[Math.floor(.98*n*n)]])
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
 const rows=await pg.evaluate(()=>window.probe())
 if(errors.length)throw Error(errors[0])
 for(const row of rows){
   console.log(row.map(v=>v.toFixed(3)).join(' '))
   const [,density,gain,rms,mean,p98]=row
   assert.ok(row.every(isFinite)&&Math.abs(gain-1)<.073,'Frontal or oblique light lost energy')
   assert.ok(rms<(density>12?3.2:density>6?4.7:5.8)&&mean<4.1&&p98<19,'Highlight aliasing')
 }
}finally{await b.close()}

