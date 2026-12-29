// Compare the visible part of a finite lamp with direct rays reaching
// the two outside panels. Use complete displaced triangles as the oracle.
// This isolates inter-fold shadows from the surrounding hardware pass.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'

const source=`
import * as T from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {bellowsMesh,rearHem} from '../../src/camera/bellows.mjs'
import {foldLight} from '../../src/render/fold-light.mjs'
import {studio} from '../../src/render/lighting.mjs'
window.verify=dense=>{
 const {geometry:g,extend,support}=bellowsMesh()
 const {position,normal,c3Web}=g.attributes
 const scene=new T.Scene(),R=new T.WebGLRenderer()
 studio(R,scene)
 const rig=scene.children.filter(o=>o.isRectAreaLight)
 const vertices=T.ShaderChunk.lights_physical_pars_fragment
 const edge=vertices.slice(vertices.indexOf('vec3 LTC_EdgeVectorFormFactor'),vertices.indexOf('vec3 LTC_Evaluate'))
 const v=()=>new T.Vector3()
 const uniforms={c3Pitch:{value:support},centre:{value:v()},W:{value:v()},H:{value:v()}}
 const shader=new T.ShaderMaterial({
   vertexShader:'attribute vec4 web;varying vec3 pt,N,c3Long,c3Out;varying vec2 c3Section;'+
     'void main(){pt=position;N=normal;c3Long=vec3(0,0,1);c3Out=vec3(web.xy,0.);c3Section=web.zw;'+
     'gl_PointSize=1.;gl_Position=vec4((float(gl_VertexID)+.5)/256.-1.,0.,0.,1.);}',
   fragmentShader:'#define C3_FOLDS\\nvarying vec3 pt,N,c3Long,c3Out;varying vec2 c3Section;uniform vec2 c3Pitch;'+
      'uniform vec3 centre,W,H;'+edge+foldLight+
      'void main(){vec3 diff,spec;c3Valley();float f=0.;if(c3ClipLamp(centre-pt,W,H,normalize(N),mat3(1.),diff,spec)){'+
      'f=max(0.,-dot(diff,normalize(N)));}'+
      'float value=floor(f*65535.+.5);gl_FragColor=vec4(floor(value/256.),mod(value,256.),0.,255.)/255.;}',
   uniforms,depthTest:false,depthWrite:false
 })
 const reference=new T.WebGLRenderTarget(512,1,{depthBuffer:false})
 const pixels=new Uint8Array(512*4)
 const eye=new T.OrthographicCamera(-1,1,1,-1,.02,1),rows=[]
 let total=0
 const samples=dense?360:89
 for(const [draw,mode,lampID,face] of [[14,0,1,2],[33,0,1,2],[58,0,1,2],[60,1,1,2],[60,0,2,2],
                                       [31,0,5,1],[59,1,5,1],[60,0,4,3]]){
   extend(draw)
   scene.userData.illuminate(mode,0)
   scene.updateMatrixWorld(true)
   const lamp=rig[lampID],W=uniforms.W.value,H=uniforms.H.value,centre=uniforms.centre.value
   W.set(lamp.width/2,0,0).applyQuaternion(lamp.quaternion)
   H.set(0,lamp.height/2,0).applyQuaternion(lamp.quaternion)
   centre.copy(lamp.position);centre.z-=rearHem
   const axis=v().crossVectors(W,H).normalize()
   const skin=new MeshBVH(g,{indirect:true})
   const selected=[],attr=[],pos=[],dir=[]
   // Trace from the middle of the panel, away from the corner seams.
   const x=face===1?1:face===3?-1:0,y=face===2?1:0
   const nodes=new T.Vector3(),cross=v(),b=v()
   for(let i=0;i<g.index.count/2&&selected.length<512;i+=3){
     const {array:ix}=g.index
     if(ix[i]>=position.count/2||c3Web.getX(ix[i])!==x||c3Web.getY(ix[i])!==y)continue
     const p=v().fromBufferAttribute(position,ix[i])
     if(Math.abs(y?p.x:p.y-18.611)>1||p.z<.147*support.x*16||p.z>.853*support.x*16)continue
     b.fromBufferAttribute(position,ix[i+1]);nodes.fromBufferAttribute(position,ix[i+2])
     const N=v().crossVectors(cross.subVectors(b,p),nodes.clone().sub(p)).normalize()
     if(N.x*x+N.y*y<=0.)continue
     for(let k=0;k<(dense?3:1);k++){
       const a=k===0?.32:k===1?.136:.64,c=k===0?.34:k===1?.63:.16
       const point=v().addScaledVector(p,a).addScaledVector(b,c).addScaledVector(nodes,1-a-c)
       selected.push({point,N})
       pos.push(...point.toArray());dir.push(...N.toArray())
       for(let j=0;j<4;j++)attr.push(a*c3Web.getComponent(ix[i],j)+c*c3Web.getComponent(ix[i+1],j)+(1-a-c)*c3Web.getComponent(ix[i+2],j))
     }
   }
   const test=new T.BufferGeometry()
   for(const [k,q,w] of [['position',pos,3],['normal',dir,3],['web',attr,4]])test.setAttribute(k,new T.Float32BufferAttribute(q,w))
   const cloud=new T.Points(test,shader)
   cloud.frustumCulled=false
   R.setRenderTarget(reference);R.render(cloud,eye)
   R.readRenderTargetPixels(reference,0,0,512,1,pixels)
   R.setRenderTarget(null);test.dispose()
   let mean=0,peak=0,flux=0,computed=0
   const ray=new T.Ray()
   for(let j=0;j<selected.length;j++){
     const {point,N}=selected[j]
     const gpu=(pixels[4*j]*256+pixels[4*j+1])/65535
     let f=0
     ray.origin.copy(point).addScaledVector(N,.0004)
     const d=ray.direction
     for(let i=0;i<samples;i++){
       total++
       d.subVectors(centre,point).addScaledVector(W,2*(i+.5)/samples-1).addScaledVector(H,2*((i*.61803398875)%1)-1)
       const len=d.length();d.divideScalar(len)
       if(N.dot(d)<=0.||axis.dot(d)<=0.||skin.raycastFirst(ray,T.DoubleSide,0,len))continue
       f+=N.dot(d)*axis.dot(d)/(len*len)
     }
     f*=lamp.width*lamp.height/(Math.PI*samples)
     mean+=Math.abs(gpu-f);peak=Math.max(peak,Math.abs(gpu-f));flux+=f;computed+=gpu
   }
   rows.push([draw,mode,lampID,face,selected.length,mean/selected.length,peak,flux/selected.length,computed/selected.length])
 }
 return {total,rows}
}
`
const {outputFiles}=await build({stdin:{contents:source,resolveDir:import.meta.dirname},bundle:true,write:false})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'})
try{
 const page=await browser.newPage(),errors=[]
 page.on('console',v=>{if(v.type()==='error')errors.push(v.text().slice(0,1000))})
 await page.addScriptTag({content:outputFiles[0].text})
 const {total,rows}=await page.evaluate(d=>window.verify(d),!!process.env.C3_DENSE)
 if(errors.length)throw Error(errors[0])
 console.log('Fold horizons | draw set lamp face count | mean, peak, BVH and WebGL form factors | rays',total)
 for(const row of rows)console.log(...row.slice(0,5),...row.slice(5).map(x=>x.toFixed(5)))
 for(const [,,,,n,mean,peak] of rows)assert.ok(n>=50&&mean<.006&&peak<.034)
}finally{await browser.close()}

