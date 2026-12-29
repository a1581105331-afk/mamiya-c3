import {renderRadiance} from '../render/linear-pass.mjs'
import * as T from 'three'
import {viewingPlane} from './finder-path.mjs'
import {imagePlane} from './image-plane.mjs'

// A through-the-lens buffer in linear light. The stock transmission pass
// rasterises the *entire* camera a second time at 4x MSAA, even for a narrow
// pupil. Limit it to the two optical paths, their visible housings, mirror
// and film plane. Meshes are not cloned, nor is an image stored in the asset.
const channel=7,hoodChannel=9,rubyChannel=10
export function glassBuffer(renderer,scene,cavityView){
  const hdr=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float')
  const gl=renderer.getContext()
  const samples=gl.getInternalformatParameter(gl.RENDERBUFFER,hdr?gl.RGBA16F:gl.RGBA8,gl.SAMPLES)
  const msaa=Array.from(samples||[]).find(n=>n===4)||0
  const layer=samples=>new T.WebGLRenderTarget(1,1,{
    samples,resolveDepthBuffer:false,
    type:hdr?T.HalfFloatType:T.UnsignedByteType,
    depthBuffer:true,generateMipmaps:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter,
    colorSpace:T.LinearSRGBColorSpace
  })
  // The edges of a leaf are only a few microns deep. Resolve coverage in
  // linear radiance before refracting, including the edges of the bevel.
  // Keep the unmultisampled drag buffer to avoid reallocating on each turn.
  const moving=layer(0),still=msaa?layer(msaa):moving
  const sampled={value:moving.texture},size=new T.Vector2(),viewport=new T.Vector4()
  const underGlass=new Set([
    'Rear viewing cell','Rear taking cell','Viewing mirror and spring carrier','Exposure gate and light well',
    '13 · Sliding ruby window','Flocked back lining','Flocked check window','Ruby window inside the pressure plate','120 backing paper','120 film pressure plate','Ground glass','Frosted screen substrate',
    'Fixed lens socket','Taking chamber','Open camera casting','Bellows',
    'hood-front','Hood - rear','Hood - left','Hood - right'
  ])
  const screenPlane=viewingPlane(renderer,scene)
  const film=imagePlane(renderer,scene,layer,cavityView)
  const receivers=[]
  const slide=scene.getObjectByName('Ruby sliding shutter')
  const back=scene.getObjectByName('Hinged 120 back')?.parent
  function prepare(o,inside,layer=channel){
    if(['hood-front','Hood - rear','Hood - left','Hood - right'].includes(o.name))layer=hoodChannel
    // The stock has its own physical-depth target when seen from the
    // front. It must not also sit behind the hardware in the observer's
    // buffer. The red window still reads the other side of the same sheet.
    if(['120 backing paper','13 · Sliding ruby window','Flocked back lining','Flocked check window','Ruby window inside the pressure plate','120 film pressure plate'].includes(o.name))layer=rubyChannel
    const hit=inside||underGlass.has(o.name)||/^(Viewing|Taking) (optical train|lens) /.test(o.name)
    if(o.isLight)o.layers.enable(channel)
    if(o.isMesh){
      if(o.userData.opticalGlass){
        const m=o.material
        if(o.userData.entrySide==null){
          // Every interior interface is already evaluated from the entry
          // element with glassPath. Rasterise these meshes only when the
          // optical stack is opened for inspection.
          o.layers.set(channel+1)
          return
        }
        // Use the ordinary glTF material unchanged outside this live viewer.
        // In WebGL supply its transmission uniforms ourselves.
        const old=m.onBeforeCompile,key=m.customProgramCacheKey()
        const t=m.transmission,depth=m.thickness
        m.defines={...m.defines,USE_TRANSMISSION:'',C3_LENS_BUFFER:''}
        m.transmission=0
        m.transparent=true
        m.depthWrite=true
        m.userData.opticalSurface=true
        m.customProgramCacheKey=()=>key+'-local-refraction'
        m.onBeforeCompile=(s,r)=>{
          old.call(m,s,r)
          const u=s.uniforms
          u.transmission.value=t
          u.thickness.value=depth
          u.attenuationColor.value=m.attenuationColor
          u.attenuationDistance.value=m.attenuationDistance
          u.transmissionSamplerMap=sampled
          u.transmissionSamplerSize.value=size
          u.lensViewport={value:viewport}
          if(o.userData.takingPort)film.assign(u)
          if(o.userData.viewingPort)screenPlane.assign(u)
        }
        m.needsUpdate=true
        receivers.push(o)
      }else if(hit&&!o.material.transparent)o.layers.enable(layer)
    }
    for(const child of o.children)prepare(child,hit,layer)
  }
  prepare(scene,false)
  screenPlane.connect()
  const frustum=new T.Frustum(),projection=new T.Matrix4()
  const original=new T.Matrix4(),crop=new T.Matrix4(),inverse=new T.Matrix4()
  const local=new T.Vector3(),origin=new T.Vector3(),normal=new T.Vector3(),screen=new T.Matrix4()
  return (eye,w,h,motion,sealed)=>{
    if(!receivers.length||scene.userData.opticalBench)return
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse))
    let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity
    let lensHood=false,ruby=false,activeLens=null,upper=null
    for(const o of receivers){
      let visible=true
      for(let p=o;p;p=p.parent)if(!p.visible){visible=false;break}
      if(!visible||!frustum.intersectsObject(o))continue
      if(o.userData.loupe&&!o.layers.isEnabled(0))continue
      if(sealed&&o.userData.entrySide===-1){o.layers.disable(0);continue}
      if(o.userData.ruby&&slide&&Math.abs(back?.rotation.x)<.001&&slide.position.y>-.015){
        o.layers.disable(0)
        continue
      }
      const face=o.userData.entrySide
      const axial=(eye.isOrthographicCamera?local.setFromMatrixColumn(eye.matrixWorld,2):
        local.setFromMatrixPosition(eye.matrixWorld).sub(origin.setFromMatrixPosition(o.matrixWorld))).normalize()
      const a=face*axial.dot(normal.setFromMatrixColumn(o.matrixWorld,2).normalize())
      if(a<-.04){o.layers.disable(0);continue}
      o.layers.enable(0)
      if(o.userData.takingPort&&a>.04)activeLens=o
      if(o.userData.viewingPort&&a>.04)upper=o
      if(o.userData.loupe)lensHood=true
      if(o.userData.ruby)ruby=true
      const r=o.userData.clearRadius
      // Include the entire optical track, not just its foremost vertex;
      // the projected end can shift substantially at grazing incidence.
      const toScreen=screen.multiplyMatrices(projection,o.matrixWorld)
      for(const z of o.userData.loupe?[-2.5,2.5]:o.userData.ruby?[-4.8,1.4]:[-14,34])for(const x of [-r,r])for(const y of [-r,r]){
        local.set(x,y,z).applyMatrix4(toScreen)
        x0=Math.min(x0,local.x);y0=Math.min(y0,local.y)
        x1=Math.max(x1,local.x);y1=Math.max(y1,local.y)
      }
    }
    screenPlane.prepare(upper,eye)
    if(x1<=x0||y1<=y0)return
    // A transmitted ray can land far outside the observer's frame, in
    // particular when inspecting an engraving at high magnification.
    // Preserve the whole optical footprint, including negative origins.
    // Supersample the small blade bevels in a still, even in a full view.
    // Keep the sample pitch and phase locked to the optical footprint.
    // Tying either to the size of the display would shift a leaf edge
    // when a user crops the identical view from landscape to portrait.
    const W=motion?826:1536,H=motion?928:1632
    const bw=w*.5*(x1-x0),bh=h*.5*(y1-y0)
    const scale=Math.min(motion?.79:1.92,(W-9)/bw,(H-9)/bh)
    const fullW=w*scale,fullH=h*scale
    const left=(x0+1)*fullW*.5-4,bottom=(y0+1)*fullH*.5-4
    const tileW=Math.ceil(bw*scale)+8,tileH=Math.ceil(bh*scale)+8
    const target=motion?moving:still
    const region=(v,max)=>motion?max:Math.min(max,Math.ceil(v/128)*128)
    const viewW=region(tileW,W),viewH=region(tileH,H)
    if(target.width!==viewW||target.height!==viewH)target.setSize(viewW,viewH)
    sampled.value=target.texture
    size.set(viewW,viewH)
    viewport.set(fullW/viewW,fullH/viewH,left/viewW,bottom/viewH)
    target.viewport.set(0,0,viewW,viewH)
    original.copy(eye.projectionMatrix);inverse.copy(eye.projectionMatrixInverse)
    const fx=fullW/viewW,fy=fullH/viewH
    crop.set(fx,0,0,fx-1-2*left/viewW,
             0,fy,0,fy-1-2*bottom/viewH,
             0,0,1,0, 0,0,0,1)
    target.scissor.set(0,0,tileW,tileH)
    target.scissorTest=true
    const mask=eye.layers.mask,previous=renderer.getRenderTarget()
    const update=renderer.shadowMap.needsUpdate
    try{
      renderer.shadowMap.needsUpdate=false
      film.prepare(activeLens,sealed,motion)
      // The receiver sees the optical pupil. It must not inherit the main
      // camera's opaque depth field, which contains front engraving,
      // frame edges and the contact shadows of camera-side hardware.
      cavityView.set(-1,-1,0,0)
      eye.projectionMatrix.multiplyMatrices(crop,original)
      eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert()
      eye.layers.set(channel)
      if(lensHood)eye.layers.enable(hoodChannel)
      if(ruby)eye.layers.enable(rubyChannel)
      renderer.setRenderTarget(target)
      renderRadiance(renderer,scene,eye)
    }finally{
      eye.projectionMatrix.copy(original);eye.projectionMatrixInverse.copy(inverse)
      renderer.setRenderTarget(previous)
      cavityView.set(w,h,0,0)
      renderer.shadowMap.needsUpdate=update
      eye.layers.mask=mask
    }
  }
}
