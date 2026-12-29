import {motionOutput} from './motion-output.mjs'
import {cardProjection,visibilityShader} from './card-projection.mjs'
import {sharedLTC,lightSilk} from './card-light.mjs'
import {wellLight,pocketLighting} from './well-light.mjs'
import {visibleSurfaces} from '../ui/visibility.mjs'
import {glassBuffer} from '../optics/glass-buffer.mjs'
// View-space ambient occlusion for the live C3. Distances in this pass are
// in model mm, so zooming into a control does not enlarge its shadow.
// Evaluate the depth field separately and keep the normal MSAA colour pass.
import * as T from 'three'

export function contactShadows(renderer,scene,staged=false){
  if(staged)scene.userData.sharedSurfacePrograms=true
  const outputPass=motionOutput(renderer)
  const cavityView=new T.Vector4()
  const refract=glassBuffer(renderer,scene,cavityView)
  const pockets=wellLight(scene)
  const surfaces=visibleSurfaces(scene)
  let cards
  const buffer=new T.Vector2(),output=new T.Vector2()
  const target=new T.WebGLRenderTarget(1,1,{
    minFilter:T.NearestFilter,magFilter:T.NearestFilter,
    depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)
  })
  const shade=new T.WebGLRenderTarget(1,1,{depthBuffer:false,count:2})
  const blur=new T.WebGLRenderTarget(1,1,{depthBuffer:false,count:2})
  const accordion=scene.getObjectByName('Bellows')
  const axes=new T.Matrix3(),toView=new T.Matrix4()
  const normals=new T.ShaderMaterial({
    vertexShader:`attribute vec4 c3Web;varying vec3 n,section;
    void main(){
      n=normalMatrix*normal;section=c3Web.xyz;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec3 n,section;
    void main(){
      float envelope=0.;
      if(dot(section.xy,section.xy)>.25){
        float face=abs(section.x)>abs(section.y)?(section.x>0.?1.:3.):(section.y>0.?2.:0.);
        envelope=(1.+63.*face+min(62.,floor(.5+11.5*section.z)))/255.;
      }
      gl_FragColor=vec4(.5+.5*normalize(n)*(gl_FrontFacing?1.:-1.),envelope);
    }`,
    side:T.DoubleSide
  })
  normals.defaultAttributeValues.c3Web=[0,0,0,0]
  const settings={
    c3Axes:{value:axes},maskMore:{value:shade.textures[1]},
    depths:{value:target.depthTexture},normals:{value:target.texture},mask:{value:shade.texture},
    screen:{value:buffer},proj:{value:new T.Matrix4()},invert:{value:new T.Matrix4()}
  }
  const screenCam=new T.OrthographicCamera(-1,1,1,-1,0,1)
  function program(code,defs=''){
    return new T.ShaderMaterial({
      uniforms:settings,depthWrite:false,depthTest:false,
      vertexShader:`void main(){gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader:`uniform sampler2D depths,normals,mask,maskMore;
        layout(location=1) out highp vec4 c3Other;
        ${defs}
        uniform mat4 invert,proj;
        uniform mat3 c3Axes;
        uniform vec2 screen;
        vec3 positionAt(vec2 uv,float d){
          vec4 p=invert*vec4(2.*vec3(uv,d)-1.,1.);
          return p.xyz/p.w;
        }
        void main(){
          vec2 uv=gl_FragCoord.xy/screen;
          c3Other=vec4(1.);
          float z=texture2D(depths,uv).x;
          if(z>=.999999){gl_FragColor=vec4(1.);return;}
          vec3 p=positionAt(uv,z);
          vec4 hit=texture2D(normals,uv);
          vec3 normal=normalize(hit.rgb*2.-1.);
          float mm=2.*(proj[2][3]==0.?1.:-p.z)/(proj[1][1]*screen.y);
          ${code}
        }`
    })
  }
  const sample=program(`
    float angle=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283185;
    vec2 dir=vec2(cos(angle),sin(angle));
    float occ=0.;
    // Three turns of a spiral. Short rays expose fine joints; long rays
    // catch raised dials, folded hood leaves and the shadow of both barrels.
    for(int k=0;k<24;k++){
      float s=(float(k)+.6)/24.;
      float r=1.5+min(96.,16./mm)*s*s*s;
      vec2 coord=(floor(gl_FragCoord.xy+dir*r)+.5)/screen;
      dir=mat2(-.737369,.67549,-.67549,-.737369)*dir;
      float d=texture2D(depths,coord).r;
      vec3 v=positionAt(coord,d)-p;
      float dist=length(v);
      float elevation=max(dot(v,normal)-.037-mm*.09,0.)/max(dist,.001);
      float horizon=smoothstep(.04,.88,elevation);
      occ+=horizon*(1.-smoothstep(2.,23.,dist))*(.68+.85*s);
    }
    float a=clamp(exp2(-occ*(c3Count>0?.192:.287)),.055,1.);
    float noise=fract(angle*.159154943);
    vec4 front=vec4(1.),back=vec4(1.);
    // Identify the panel and distance up to its envelope. The two
    // neighbouring folds clip the actual emitter separately, in the
    // surface shader, so the atlas samples only external obstructions.
    vec3 q=p,outward=normal;
    if(hit.a>.001){
      float tag=floor(hit.a*255.+.5)-1.;
      float k=floor(tag/63.);
      outward=normalize(c3Axes*(k==0.?vec3(0,-1,0):k==1.?vec3(1,0,0):
             k==2.?vec3(0,1,0):vec3(-1,0,0)));
      q+=outward*(mod(tag,63.)/11.5+.18);
    }
    for(int i=0;i<c3Count;i++){
      float v=c3Emitter(i,q,outward,noise);
      if(i<3)front[i+1]=v;else back[i-3]=v;
    }
    gl_FragColor=vec4(a,front.yzw);
    c3Other=back;
  `,visibilityShader)
  const filter=program(`
    vec4 sum=vec4(0.),extra=vec4(0.);
    float weight=0.;
    for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){
      vec2 offset=vec2(float(i),float(j));
      if(dot(offset,offset)>5.)continue;
      vec2 st=uv+offset/screen;
      float d=texture2D(depths,st).x;
      vec3 v=positionAt(st,d)-p;
      float gap=abs(dot(v,normal));
      float w=exp2(-.32*dot(offset,offset)-gap/max(.024,mm*.55));
      sum+=w*texture2D(mask,st);extra+=w*texture2D(maskMore,st);weight+=w;
    }
    gl_FragColor=sum/max(.0001,weight);
    c3Other=extra/max(.0001,weight);
  `)
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),sample)
  quad.frustumCulled=false
  // A planar emitter wholly behind the tangent plane cannot illuminate
  // this sample. Test the support of its two half-axes before evaluating
  // the diffuse and specular line integrals.
  const lightModel=T.ShaderChunk.lights_physical_pars_fragment.replace(
    'vec3 rectCoords[ 4 ];',`
      if(dot(normal,lightPos-position)+abs(dot(normal,halfWidth))+abs(dot(normal,halfHeight))<=0.)return;
      vec3 rectCoords[ 4 ];`)
  const screened=pocketLighting(lightModel)
  const illuminate=sharedLTC(lightModel)
  // Let the closest opaque covers reject fragments from buried parts
  // before running the lighting shader. Honour assembly and layer order.
  renderer.setOpaqueSort((a,b)=>a.groupOrder-b.groupOrder||a.renderOrder-b.renderOrder||
      a.z-b.z||a.material.id-b.material.id||a.id-b.id)
  const plugged=new WeakSet()
  // Reuse the same shader for the observer and for radiance behind glass.
  // The sign of cavityCanvas already distinguishes all optical passes.
  function commonOutput(material){
    if(!staged||(!material.isMeshBasicMaterial&&!material.isMeshStandardMaterial))return
    const prev=material.onBeforeCompile
    const id=material.customProgramCacheKey()
    material.customProgramCacheKey=()=>id+'-shared-output'
    material.onBeforeCompile=function(s,r){
      prev.call(this,s,r)
      s.uniforms.c3PassSize={value:cavityView}
      s.fragmentShader='uniform vec4 c3PassSize;\n'+s.fragmentShader
        .replace('#include <tonemapping_fragment>', 'if(c3PassSize.x>=0.){\n#include <tonemapping_fragment>\n}')
        .replace('#include <colorspace_fragment>', 'if(c3PassSize.x>=0.){\n#include <colorspace_fragment>\n}')
    }
    material.needsUpdate=true
  }
  function connect(material){
    if(plugged.has(material)||material.userData.opticalSurface||material.transmission>0)return
    plugged.add(material)
    commonOutput(material)
    if(!material.isMeshStandardMaterial)return
    const prev=material.onBeforeCompile,id=material.customProgramCacheKey()
    const inside=material.userData.c3Recess
    const metal=!inside&&(material.metalness>=.45||material.userData.finish==='polishedEnamel')
    material.customProgramCacheKey=()=>id+(inside?'-c3-light-well':metal?'-c3-silk':'-c3-contact')
    material.onBeforeCompile=function(s,r){
      prev.call(this,s,r)
      if(inside)pockets.attach(s)
      else if(metal)lightSilk(s)
      s.uniforms.cavityMap={value:blur.texture}
      s.uniforms.cavityCanvas={value:cavityView}
      s.uniforms.cardPass={value:blur.textures[1]}
      s.fragmentShader='uniform sampler2D cardPass,cavityMap;uniform vec4 cavityCanvas;\n'+
       (inside?s.fragmentShader.replace('#include <lights_physical_pars_fragment>',screened):illuminate(s.fragmentShader)).replace('#include <opaque_fragment>',`
         // In the optical pass the pupil, not the observer's frame,
         // determines how much light reaches the leaves and stock.
         float aoC3=cavityCanvas.x<0.?1.:texture2D(cavityMap,gl_FragCoord.xy/cavityCanvas.xy).r;
         outgoingLight*=mix(aoC3,1.,.16*metalnessFactor);
         #include <opaque_fragment>`)
      // The bellows bed and open film well already integrate nearby
      // occluders independently in their own coordinate systems.
      if(inside||id.includes('bed-clearance'))return
      s.fragmentShader=s.fragmentShader
        .replace('RectAreaLight rectAreaLight;',`
          vec2 c3UV=gl_FragCoord.xy/cavityCanvas.xy;
          vec4 c3A=cavityCanvas.x<0.?vec4(1.):texture2D(cavityMap,c3UV);
          vec4 c3B=cavityCanvas.x<0.?vec4(1.):texture2D(cardPass,c3UV);
          float c3Open[7]=float[7](c3A.g,c3A.b,c3A.a,c3B.r,c3B.g,c3B.b,c3B.a);
          RectAreaLight rectAreaLight;`)
        .replace('rectAreaLight = rectAreaLights[ i ];',
          'rectAreaLight = rectAreaLights[ i ];\nrectAreaLight.color*=c3Open[ i ];')
    }
    material.needsUpdate=true
  }
  let previous=''
  renderer.domElement.addEventListener('webglcontextrestored',()=>{previous=''})
  function projectors(){
    cards=cardProjection(renderer,scene)
    Object.assign(settings,cards.inputs)
  }
  if(!staged)projectors()
  else render.warm=async (camera,checkpoint)=>{
    // Filter on the real first pose so there is no compilation for the
    // detached lens, the sealed film chambers, or the folded magnifier.
    const subset=new T.Group(),seen=new Set()
    scene.traverseVisible(o=>{
      if(!o.isMesh||!o.material.visible)return
      const m=o.material
      if(!m.isMeshStandardMaterial||o.userData.loupe||o.userData.ruby)return
      if(o.userData.opticalGlass&&!(o.userData.entrySide>0))return
      for(let p=o;p;p=p.parent){
        if(p.name==='Exposure gate and light well'||p.name==='14 · Lower sill')break
        if(p.name==='120 film gate and spool chambers'||p.name==='120 film pressure plate')return
      }
      if(seen.has(m))return
      seen.add(m)
      connect(m)
      // Only the selected material, not other meshes mounted on this mesh.
      subset.add(new T.Mesh(o.geometry,m))
    })
    const pending=renderer.compileAsync(subset,camera,scene)
    await checkpoint(0,0)
    projectors()
    await pending
    // WebKit may still link programs and resolve uniform and attribute
    // locations synchronously on first use. Do this in short batches
    // instead of discovering all of them in the first draw call.
    const programs=renderer.info.programs
    let since=performance.now()
    for(let i=0;i<programs.length;i++){
      programs[i].getUniforms()
      if(performance.now()-since>21&&i+1<programs.length){
        await checkpoint(i+1,programs.length)
        since=performance.now()
      }
    }
  }
  if(staged)render.first=async(camera,stamp,motion,checkpoint)=>{
    const {w,h,W,H}=dimensions(camera,motion)
    scene.userData.updateGround?.(camera,stamp,motion)
    await checkpoint(1)
    surfaces.trim(camera,h,motion)
    pockets.begin()
    try{
      depth(camera,stamp,w,h,W,H,motion)
      await checkpoint(2)
      glass(camera,w,h,motion)
      await checkpoint(3)
      scene.userData.tableReflection?.(camera,cavityView,w,h)
      await checkpoint(4)
      outputPass(scene,camera,motion,w,h)
    }finally{surfaces.restore()}
  }
  return render
  function dimensions(camera,motion){
    renderer.getDrawingBufferSize(output)
    const {x:w,y:h}=output
    cavityView.set(w,h,0,0)
    const ratio=Math.min(1,Math.sqrt((motion?550000:1300000)/(w*h)))
    const W=Math.ceil(w*ratio),H=Math.ceil(h*ratio)
    camera.updateMatrixWorld()
    return {w,h,W,H}
  }
  function render(camera,stamp,motion=false){
    const {w,h,W,H}=dimensions(camera,motion)
    scene.userData.updateGround?.(camera,stamp,motion)
    surfaces.trim(camera,h,motion)
    pockets.begin()
    try{
      depth(camera,stamp,w,h,W,H,motion)
      glass(camera,w,h,motion)
      scene.userData.tableReflection?.(camera,cavityView,w,h)
      outputPass(scene,camera,motion,w,h)
    }finally{surfaces.restore()}
  }
  function depth(camera,stamp,w,h,W,H,motion){
    // A fixed pose under a travelling light needs no geometry pass.
    const revision=cards.prepare(camera,stamp,surfaces.sealed)
    const signature=stamp==null?null:[w,h,stamp,revision,motion,...camera.matrixWorld.elements,...camera.projectionMatrix.elements].join('/')
    if(signature!==null&&signature===previous)return
    previous=signature
    if(buffer.x!==W||buffer.y!==H){
      buffer.set(W,H)
      target.setSize(W,H);shade.setSize(W,H);blur.setSize(W,H)
    }
    if(accordion)axes.getNormalMatrix(toView.multiplyMatrices(camera.matrixWorldInverse,accordion.matrixWorld))
    settings.invert.value.copy(camera.projectionMatrixInverse)
    settings.proj.value.copy(camera.projectionMatrix)
    const hidden=[]
    scene.traverseVisible(o=>{
      if(!o.isMesh)return
      const mat=o.material
      connect(mat)
      // Do not treat transmissive glass as a solid wall.
      if(mat.transmission>0||mat.transparent||mat.alphaTest>0||o===scene.userData.contactShadow){
        hidden.push(o);o.visible=false
      }
    })
    const restore=scene.overrideMaterial,back=scene.background,
      active=renderer.getRenderTarget()
    try{
      // r180 updates the shadow caster buffers *after* advancing the
      // renderer frame. The next prepass must upload this frame's dynamic
      // attributes (paper and leads) before the colour pass sees them.
      // Otherwise the previous film position imprints its depth for a frame.
      renderer.info.render.frame++
      // Update the key light with this full set of opaque occluders.
      // The refracted image then uses the same shadow map as the final
      // colour pass, even on the first frame after an aperture change.
      scene.overrideMaterial=normals
      scene.background=null
      renderer.setRenderTarget(target)
      renderer.render(scene,camera)
      quad.material=sample
      renderer.setRenderTarget(shade)
      renderer.render(quad,screenCam)
      quad.material=filter
      renderer.setRenderTarget(blur)
      renderer.render(quad,screenCam)
    }finally{
      renderer.setRenderTarget(active)
      scene.overrideMaterial=restore;scene.background=back
      for(const o of hidden)o.visible=true
    }
  }
  function glass(camera,w,h,motion){
    if(!renderer.shadowMap.needsUpdate)surfaces.throughGlass()
    refract(camera,w,h,motion,surfaces.sealed)
  }
}
