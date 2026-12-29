// Put receivers just above the crests of the two side covers. For
// each, compare the WebGL area-light visibility pass with segment
// intersections against ALL original triangles outside the receiver.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'

const source=`
import * as T from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {buildModel,studio} from '../../src/camera/model.mjs'
import {CameraC3} from '../../src/camera/mechanics.mjs'
import {cardProjection,visibilityShader} from '../../src/render/card-projection.mjs'
window.check=dense=>{
 const R=new T.WebGLRenderer(),scene=new T.Scene(),eye=new T.PerspectiveCamera()
 studio(R,scene)
 const m=buildModel(document.createElement('canvas')),state=new CameraC3()
 scene.add(m.body)
 m.update(state,performance.now()+20000,4)
 scene.userData.illuminate(0,0)
 eye.updateMatrixWorld()
 scene.updateMatrixWorld(true)
 const lights=scene.children.filter(o=>o.isRectAreaLight)
 const proj=cardProjection(R,scene)
 const W=32,H=60,samples=dense?610:144
 const repeats=16
 const target=new T.WebGLRenderTarget(W*repeats,H,{depthBuffer:false})
 const uniforms={...proj.inputs,indexLamp:{value:0},side:{value:1}}
 const pass=new T.ShaderMaterial({
   uniforms,depthTest:false,depthWrite:false,
   vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:visibilityShader+\`
     uniform float side;
     uniform int indexLamp;
     void main(){
       float u=mod(gl_FragCoord.x,32.);
       vec3 p=vec3(45.16*side,-62.35+2.*gl_FragCoord.y,-47.5+u*2.);
       float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
       float v=c3Emitter(indexLamp,p,vec3(side,0.,0.),noise);
       gl_FragColor=vec4(vec3(v),1.);
     }
   \`
 })
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),pass)
 quad.frustumCulled=false
 const pixels=new Uint8Array(W*H*4*repeats)
 function measured(i,side){
   uniforms.indexLamp.value=i;uniforms.side.value=side
   R.setRenderTarget(target)
   R.render(quad,eye)
   R.readRenderTargetPixels(target,0,0,W*repeats,H,pixels)
   R.setRenderTarget(null)
   const v=new Float32Array(W*H)
   for(let y=0;y<H;y++)for(let x=0;x<W;x++)for(let k=0;k<repeats;k++)
     v[x+y*W]+=pixels[((y*repeats+k)*W+x)*4]/(255*repeats)
   return v
 }
 function exterior(side){
   const g=new T.BufferGeometry(),pts=[],faces=[],p=new T.Vector3(),box=new T.Box3()
   m.body.traverseVisible(o=>{
     if(!o.isMesh||o.userData.opticalGlass||!o.material.isMeshStandardMaterial||o.material.transparent||o.material.alphaTest>0)return
     const mesh=o.geometry
     if(!mesh.boundingBox)mesh.computeBoundingBox()
     box.copy(mesh.boundingBox).applyMatrix4(o.matrixWorld)
     if((side<0?-box.min.x:box.max.x)<45.16)return
     const a=mesh.attributes.position,index=mesh.index?.array,k=pts.length/3
     for(let j=0;j<a.count;j++){
       p.fromBufferAttribute(a,j).applyMatrix4(o.matrixWorld)
       pts.push(p.x,p.y,p.z)
     }
     const count=Math.min(mesh.drawRange.count,index?.length||a.count)
     for(let j=0;j<count;j++)faces.push(k+(index?index[j]:j))
   })
   g.setAttribute('position',new T.Float32BufferAttribute(pts,3))
   g.setIndex(faces)
   return new MeshBVH(g)
 }
 const rows=[]
 for(const angle of [0,-Math.PI*.83]){
   const hinge=m.body.getObjectByName('Folding crank arm')
   hinge.rotation.x=angle
   scene.updateMatrixWorld(true)
   proj.prepare(eye,'arm'+angle,true)
   for(const side of angle===0?[-1,1]:[-1]){
     const tree=exterior(side)
     const ray=new T.Ray()
     for(const i of side<0?[0,4]:[2,5]){
       const light=lights[i],values=measured(i,side)
       const points=[]
       for(let k=0;k<samples;k++){
         const u=(k+.5)/samples-.5,v=((k+.5)*.61803398875)%1-.5
         points.push(new T.Vector3(u*light.width,v*light.height,0).applyMatrix4(light.matrixWorld))
       }
       const errors=[]
       let count=0,hits=0,total=0,bias=0,partial=0,shadow=0,peak=0
       for(let y=0;y<H;y++)for(let x=0;x<W;x++){
         const a=x+y*W
         ray.origin.set(45.16*side,-62.35+2*(y+.5),-47.5+2*(x+.5))
         ray.direction.set(side,0,0)
         if(tree.raycastFirst(ray,T.DoubleSide))continue
         let covered=0
         for(const target of points){
           ray.direction.subVectors(target,ray.origin).normalize()
           if(tree.raycastFirst(ray,T.DoubleSide))covered++
         }
         const expected=1-covered/samples
         const err=Math.abs(values[a]-expected)
         count++;total+=err;bias+=values[a]-expected
         if(err>peak)peak=err
         errors.push([err,ray.origin.y,ray.origin.z,expected,values[a]])
         if(covered>0){hits++;shadow+=err}
         if(covered>0&&covered<samples)partial++
       }
       errors.sort((a,b)=>b[0]-a[0])
       rows.push({errors:errors.slice(0,5),side,i,angle,count,hits,partial,mean:total/count,bias:bias/count,shadow:shadow/hits,peak,rays:count*samples})
     }
   }
 }
 return rows
}
`
const {outputFiles}=await build({stdin:{contents:source,resolveDir:import.meta.dirname},bundle:true,write:false})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-webgl','--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage(),errors=[]
 page.on('console',v=>{if(v.type()==='error')errors.push(v.text().slice(0,1000))})
 await page.addScriptTag({content:outputFiles[0].text})
 const rows=await page.evaluate(d=>window.check(d),!!process.env.C3_DENSE)
 if(errors.length)throw Error(errors[0])
 for(const {errors:worst,side,i,angle,count,hits,partial,mean,bias,shadow,peak,rays} of rows){
   console.log(side,i,angle.toFixed(3),count,hits,partial,rays,...[mean,bias,shadow,peak].map(v=>v.toFixed(5)))
   assert.ok(partial>195&&count>1200&&hits>215,'Missing side controls')
   assert.ok(mean<.045&&shadow<.085&&Math.abs(bias)<.029,'Broad shadow error '+JSON.stringify(worst))
   assert.ok(peak<.44,'Thin edge error '+JSON.stringify(worst))
 }
}finally{await browser.close()}
