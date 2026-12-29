// Optional, for taking the physical parts into Blender as reference geometry.
// The web app keeps its procedural lens shader and animation logic in JS.
import { chromium } from 'playwright-core'
import { build } from 'esbuild'
import fs from 'node:fs'
import path from 'node:path'
// node scripts/export-models.mjs [output-directory]
const destination=process.argv[2]||'models'
const entry = `
import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {CameraC3} from '../src/camera/mechanics.mjs'
import {freezeWinding} from '../src/camera/transport/winding.mjs'
import {buildModel, studio} from '../src/camera/model.mjs'
import {prepareScreen,drawScene} from '../src/scenes/scene.mjs'
const r=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
function texture(c, srgb=false){
 const tex=new T.CanvasTexture(c)
 if(srgb)tex.colorSpace=T.SRGBColorSpace
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 return tex
}
// Repeated leather panels have independent canvases with identical heights.
// Compare the red channel used for bump mapping before sharing an image.
const normalImages=[],byCanvas=new WeakMap()
function normalImage(source){
 if(byCanvas.has(source))return byCanvas.get(source)
 const {width:w,height:h}=source
 const b=source.getContext('2d').getImageData(0,0,w,h).data
 const cached=normalImages.find(({canvas,heights})=>{
   if(canvas.width!==w||canvas.height!==h)return false
   for(let i=0;i<b.length;i+=4)if(heights[i]!==b[i])return false
   return true
 })
 const image=cached?cached.canvas:bakeNormal(w,h,b)
 byCanvas.set(source,image)
 return image
}
function normalFromHeight(t){
 const n=texture(normalImage(t.image))
 n.repeat.copy(t.repeat);n.offset.copy(t.offset);n.center.copy(t.center)
 n.rotation=t.rotation;n.wrapS=t.wrapS;n.wrapT=t.wrapT
 return n
}
function bakeNormal(w,h,b){
 const c=document.createElement('canvas')
 c.width=w;c.height=h
 const g=c.getContext('2d'), image=g.createImageData(w,h)
 const sample=(x,y)=>b[4*((x+w)%w+(y+h)%h*w)]/255
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const a=(sample(x-1,y)-sample(x+1,y))*1.39,d=(sample(x,y+1)-sample(x,y-1))*1.39
   const l=Math.sqrt(a*a+d*d+1)
   const i=4*(x+y*w)
   image.data[i]=127.5*(1+a/l);image.data[i+1]=127.5*(1+d/l);image.data[i+2]=127.5*(1+1/l);image.data[i+3]=255
 }
 g.putImageData(image,0,0)
 normalImages.push({canvas:c,heights:b})
 return c
}
// glTF requires COLOR_0 in [0,1]. Factor any peak into the base colour.
function normalizeColors(mesh){
 const attr=mesh.geometry.attributes.color
 if(!attr||attr.itemSize!==3||attr.normalized)return
 let peak=1
 for(const v of attr.array)peak=Math.max(peak,v)
 if(peak===1)return
 mesh.geometry=mesh.geometry.clone()
 mesh.material=mesh.material.clone()
 mesh.material.color.multiplyScalar(peak)
 const values=mesh.geometry.attributes.color.array
 for(let i=0;i<values.length;i++)values[i]/=peak
}
window.exportBody=async ({mm,open})=>{
 r.toneMapping=T.NoToneMapping
 const state=new CameraC3()
 state.lens=mm
 if(open){
   state.act('latch')
   state.act('latch')
   if(!state.doorOpen||state.loaded||state.filmStep!==0)throw Error('Expected empty spool in supply chamber')
 }
 const c=document.createElement('canvas')
 c.width=c.height=1024
 await prepareScreen(state)
 drawScene(c,state)
 const check=c.getContext('2d').getImageData(0,0,1024,1024).data
 let min=255,max=0
 for(let j=1;j<check.length;j+=404){min=Math.min(min,check[j]);max=Math.max(max,check[j])}
 if(max-min<90)throw Error('Unlit ground glass in static pose')
 const model=buildModel(c)
 model.update(state,5000,3)
 const body=model.body
 body.name='C3 - '+mm+' mm'+(open?' - Open back':'')
 body.scale.setScalar(.001)
 let mats=0,meshCount=0
 const normalized=new Set()
 body.traverseVisible(o=>{
   if(!o.isMesh)return
   meshCount++
   if(o.material.isShaderMaterial)throw Error("Unexportable mesh "+o.name)
   freezeWinding(o)
   normalizeColors(o)
   if(o.geometry.attributes.c3Web)o.geometry.deleteAttribute('c3Web')
   if(o.geometry.attributes.c3Polish)o.geometry.deleteAttribute('c3Polish')
   if(o.geometry.attributes.c3Crest)o.geometry.deleteAttribute('c3Crest')
   const mat=o.material
   if(mat.bumpMap&&!normalized.has(mat)){
    mat.normalMap=normalFromHeight(mat.bumpMap)
    // Preserve the original leather strength and the subtler flock and metal relief.
    mat.normalScale.setScalar(mat.bumpScale/.37)
    mat.bumpMap=null
   }
   if(mat.normalMap){
    const geom=o.geometry, indexed=!!geom.index
    if(!indexed)geom.setIndex(Array.from({length:geom.attributes.position.count},(_,i)=>i))
    geom.computeTangents()
    if(!indexed)geom.setIndex(null)
    const tan=geom.attributes.tangent
    for(let i=0;i<tan.count;i++){
      const xyz=new T.Vector3().fromBufferAttribute(tan,i)
      if(xyz.lengthSq()<.001){
        const nor=new T.Vector3().fromBufferAttribute(geom.attributes.normal,i)
        xyz.set(0,1,0)
        if(Math.abs(nor.y)>.95)xyz.set(1,0,0)
        xyz.cross(nor).normalize()
        tan.setXYZW(i,xyz.x,xyz.y,xyz.z,1)
      }
    }
   }
   if(!normalized.has(mat)){
     if(mat.transparent&&mat.alphaTest>0)mat.transparent=false
     mat.name='Material '+(++mats)
     normalized.add(mat)
   }
   if(!o.name)o.name=(o.userData.action||'Part')+' '+meshCount
 })
 body.updateMatrixWorld(true)
 const data=await new GLTFExporter().parseAsync(body,{binary:true,onlyVisible:true,trs:true})
 const result=await new GLTFLoader().parseAsync(data,'')
 const s=new T.Scene(), eye=new T.PerspectiveCamera(15,1,.01,6)
 let checks=0
 result.scene.traverse(o=>{
  if(o.isMesh){
    checks++
    for(const a of Object.values(o.geometry.attributes)){
      if(!a.array.every(Number.isFinite))throw Error('Nonfinite geometry in '+o.name)
    }
    const color=o.geometry.attributes.color
    if(color&&!color.normalized&&color.array.some(x=>x<0||x>1))throw Error('Invalid vertex colour in '+o.name)
  }
 })
 if(meshCount!==checks)throw Error('Lost meshes')
 // Exact world vertices. Rotating a mesh's local box exaggerates dimensions.
 const box=new T.Box3().setFromObject(result.scene,true)
 if(!open){
   const size=box.getSize(new T.Vector3()).multiplyScalar(1000)
   function check(label,actual,expected,tolerance=.06){
     if(Math.abs(actual-expected)>tolerance)throw Error(label+' measured '+actual+' mm; target '+expected)
   }
   check('Wheel span',size.x,119)
   check('Folded height',size.y,168)
   if(mm===80){
     const region=key=>{
       const node=result.scene.getObjectByName(T.PropertyBinding.sanitizeNodeName(key))
       if(!node)throw Error('Missing GLB datum '+key)
       return new T.Box3().setFromObject(node,true)
     }
     const leather=region('Back leather panel').min.z
     check('Front filter to latch',size.z,119.51)
     check('Barrel to leather',1000*(region('Viewing barrel 80').max.z-leather),111)
     check('Filter to leather',1000*(region('46 mm filter and retaining ring').max.z-leather),116.63)
     const centre=key=>region(key).getCenter(new T.Vector3())
     check('Optical pitch',1000*(centre('Viewing glass').y-centre('Taking glass').y),50)
   }
 }
 if(open){
   const find=name=>result.scene.getObjectByName(T.PropertyBinding.sanitizeNodeName(name))
   const centre=o=>o.getWorldPosition(new T.Vector3())
   const lower=centre(find('14 · Supply chamber')),spool=centre(find('120 · Empty spool'))
   if(lower.distanceTo(spool)>.00001||find('120 supply roll')||find('120 backing paper'))throw Error('Incorrect film loading stage')
   const lining=find('Flocked back lining'),leather=find('Outer finder covering')
   if(!lining?.material.normalMap||!leather?.material.normalMap||
      lining.material.normalMap.image===leather.material.normalMap.image)throw Error('Flock normal map missing or shared with leather')
   if(centre(find('120 film pressure plate')).y>-.12)throw Error('Back not fully open')
 }
 const {meshes,accessors}=result.parser.json
 const triangles=meshes.flatMap(m=>m.primitives).reduce((n,p)=>n+accessors[p.indices??p.attributes.POSITION].count/3,0)
 console.log('Verified GLB round trip',body.name,meshes.length,'meshes',checks,'instances',triangles,'triangles',box.getSize(new T.Vector3()).toArray().join(','))
 r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=.97
 studio(r,s)
 s.background=new T.Color(0x141518);s.add(result.scene)
 if(open){
   // A long lens on the rear axis keeps the rails parallel. Frame the
   // complete assembly, including the far edge of the unfolded door.
   const middle=(box.min.y+box.max.y)/2
   eye.fov=10;eye.aspect=940/1692;eye.updateProjectionMatrix()
   const distance=(box.max.y-box.min.y)*.55/Math.tan(eye.fov*Math.PI/360)
   r.setSize(940,1692)
   eye.position.set(0,middle,box.min.z-distance);eye.lookAt(0,middle,0)
 }else{
   r.setSize(940,940)
   eye.position.set(mm===80?-.307:.307,.025,.663);eye.lookAt(0,.005,.009)
 }
 r.render(s,eye)
 const toB64=async data=>new Promise(resolve=>{
   let fr=new FileReader();fr.onload=()=>resolve(fr.result.split(',')[1]);fr.readAsDataURL(new Blob([data]))
 })
 return [await toB64(data),r.domElement.toDataURL().split(',')[1]]
}
`
const {outputFiles}=await build({stdin:{contents:entry,resolveDir:import.meta.dirname},write:false,bundle:true,loader:{'.webp':'dataurl','.bin':'binary'}})
const gpu=process.env.C3_SOFTWARE==='1'
  ? {args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']}
  : {ignoreDefaultArgs:['--enable-unsafe-swiftshader'],args:['--enable-gpu']}
const browser=await chromium.launch({
 executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
 ...gpu
})
try{
 const page=await browser.newPage()
 page.on('console',m=>{if(!m.text().includes('ReadPixels'))console.log(m.text())})
 await page.addScriptTag({content:outputFiles[0].text})
 fs.mkdirSync(destination,{recursive:true})
 for(const pose of [{mm:80},{mm:105},{mm:80,open:true}]){
   const [glb,png]=await page.evaluate(x=>window.exportBody(x),pose)
   const out=path.join(destination,pose.open?'C3-open':'C3-'+pose.mm+'mm')
   fs.writeFileSync(out+'.glb',Buffer.from(glb,'base64'))
   fs.writeFileSync(out+'.png',Buffer.from(png,'base64'))
 }
}finally{await browser.close()}
