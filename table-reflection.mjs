import {renderRadiance} from './linear-pass.mjs'
import * as T from 'three'

// A second eye mirrored in the table. Capture the actual fittings and
// rough metal, including the underside that the main camera cannot see.
// Two prefiltered bands keep the contact line sharp while the reflection
// of the higher body diffuses into the tabletop finish.
export function tableReflection(renderer,scene,plane){
 const table=plane.position.y,upTo=table+45
 const mirror=new T.PerspectiveCamera()
 mirror.matrixAutoUpdate=mirror.matrixWorldAutoUpdate=false
 const flip=new T.Matrix4().makeScale(1,-1,1)
 const reflect=flip.clone().setPosition(0,2*table,0)
 const projector=new T.Matrix4(),inverse=new T.Matrix4()
 const frustum=new T.Frustum()
 const hdr=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float')
 const type=hdr?T.HalfFloatType:T.UnsignedByteType
 const gl=renderer.getContext()
 const modes=gl.getInternalformatParameter(gl.RENDERBUFFER,hdr?gl.RGBA16F:gl.RGBA8,gl.SAMPLES)
 const samples=Array.from(modes||[]).includes(4)?4:0
 const raw=new T.WebGLRenderTarget(1,1,{samples,type,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)})
 // The eye may see only a sliver of the underside. Bound it before
 // shading and keep the unoccupied part of the mip hierarchy transparent.
 const bounds=new T.Vector4(),footprint=new T.Box3(),projected=new T.Box3()
 raw.scissorTest=true
 const bands=new T.WebGLRenderTarget(1,1,{type,count:2,depthBuffer:false,
   minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true})
 const uniforms={
   projectFloor:{value:projector},
   nearFloor:{value:bands.textures[0]},farFloor:{value:bands.textures[1]},
   sheen:{value:0},focal:{value:1}
 }
 const filter=new T.ShaderMaterial({
   glslVersion:T.GLSL3,toneMapped:false,depthWrite:false,depthTest:false,
   uniforms:{bounds:{value:bounds},radiance:{value:raw.texture},distanceMap:{value:raw.depthTexture},unproject:{value:inverse}},
   vertexShader:`out vec2 coord;
     void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
   fragmentShader:`
     in vec2 coord;
     uniform sampler2D radiance,distanceMap;
     uniform mat4 unproject;
     uniform vec4 bounds;
     layout(location=0) out vec4 nearField;
     layout(location=1) out vec4 farField;
     void main(){
       if(any(lessThan(coord,bounds.xy))||any(greaterThan(coord,bounds.zw))){
         nearField=vec4(0.);farField=vec4(0.);return;
       }
       float z=texture(distanceMap,coord).r;
       vec4 p=unproject*vec4(vec3(coord,z)*2.-1.,1.);
       float h=max(0.,p.y/p.w+${-table});
       vec4 c=texture(radiance,coord);
       float gate=1.-smoothstep(10.,45.,h);
       c*=gate;
       float farBand=smoothstep(1.07,10.5,h);
       nearField=c*(1.-farBand);
       farField=c*farBand;
     }`
 })
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),filter),eye=new T.OrthographicCamera(-1,1,1,-1,0,1)
 quad.frustumCulled=false
 const saved=new T.Color(),cameraOrigin=new T.Vector3()
 const box=new T.Box3()
 function render(cam,cavity,width,height){
   uniforms.sheen.value=0
   if(!plane.visible||!plane.material.uniforms.strength.value||!cam.isPerspectiveCamera)return
   cameraOrigin.setFromMatrixPosition(cam.matrixWorld)
   if(cameraOrigin.y<=table+.01)return
   mirror.matrixWorld.multiplyMatrices(reflect,cam.matrixWorld).multiply(flip)
   mirror.matrixWorldInverse.copy(mirror.matrixWorld).invert()
   mirror.near=cam.near
   mirror.far=cam.far+110
   mirror.projectionMatrix.copy(cam.projectionMatrix)
   // Reflect the off-centre projection too (including the mobile layout).
   const a=mirror.projectionMatrix.elements
   a[9]*=-1
   // Margin for blurred colour beyond the observer's crop.
   for(const i of [0,5,8,9])a[i]*=.87
   const n=mirror.near,f=mirror.far
   a[10]=-(f+n)/(f-n);a[14]=-2*f*n/(f-n)
   mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert()
   projector.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
   inverse.copy(projector).invert()
   frustum.setFromProjectionMatrix(projector)
   const culled=[]
   footprint.makeEmpty()
   let count=0
   // Do not use the main camera's view-dependent occlusion mask for a
   // reflected ray. The ground sees the underside of the plate instead.
   scene.traverseVisible(o=>{
     if(!o.isMesh||!o.layers.test(mirror.layers))return
     const g=o.geometry,m=o.material
     if(!g.boundingBox)g.computeBoundingBox()
     box.copy(g.boundingBox).applyMatrix4(o.matrixWorld)
     if(o===plane||m.transparent||m.alphaTest>0||m.transmission>0||o.userData.opticalGlass||
       box.min.y>=upTo){culled.push(o);return}
     box.max.y=Math.min(upTo,box.max.y)
     if(!frustum.intersectsBox(box)){culled.push(o);return}
     count++
     if(projected.copy(box).applyMatrix4(mirror.matrixWorldInverse).max.z>=-n){
       footprint.min.set(-1,-1,-1);footprint.max.set(1,1,1)
     }else footprint.union(projected.copy(box).applyMatrix4(projector))
   })
   if(!count)return
   const scale=672/Math.max(width,height)
   const W=Math.max(64,16*Math.round(width*scale/16)),H=Math.max(64,16*Math.round(height*scale/16))
   raw.setSize(W,H);bands.setSize(W,H)
   const x0=Math.max(0,Math.floor((.5+.5*footprint.min.x)*W)-2)
   const y0=Math.max(0,Math.floor((.5+.5*footprint.min.y)*H)-2)
   const x1=Math.min(W,Math.ceil((.5+.5*footprint.max.x)*W)+2)
   const y1=Math.min(H,Math.ceil((.5+.5*footprint.max.y)*H)+2)
   if(x0>=x1||y0>=y1)return
   raw.scissor.set(x0,y0,x1-x0,y1-y0)
   bounds.set(x0/W,y0/H,x1/W,y1/H)
   const active=renderer.getRenderTarget(),background=scene.background,alpha=renderer.getClearAlpha()
   renderer.getClearColor(saved)
   const update=renderer.shadowMap.needsUpdate
   try{
     for(const o of culled)o.visible=false
     renderer.shadowMap.needsUpdate=false
     renderer.setClearColor(0,0);scene.background=null
     cavity.set(-1,-1,0,0)
     renderer.setRenderTarget(raw)
     renderRadiance(renderer,scene,mirror)
     renderer.setRenderTarget(bands)
     renderer.render(quad,eye)
     uniforms.focal.value=.5*H*mirror.projectionMatrix.elements[5]
     uniforms.sheen.value=1
   }finally{
     for(const o of culled)o.visible=true
     scene.background=background
     renderer.setClearColor(saved,alpha)
     renderer.setRenderTarget(active)
     renderer.shadowMap.needsUpdate=update
     cavity.set(width,height,0,0)
   }
 }
 return {uniforms,render}
}
