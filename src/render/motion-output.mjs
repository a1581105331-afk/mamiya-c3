import * as T from 'three'

// Keep multisample coverage around letters, wire and flutes during motion.
// The default framebuffer on Apple Silicon fixes its sample count at four.
// Use a two-sample output surface where supported, keeping the same image
// dimensions. At rest always draw straight to the full-density canvas.
export function motionOutput(renderer){
  const gl=renderer.getContext()
  const hasTwo=format=>Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER,format,gl.SAMPLES)||[]).includes(2)
  const direct=(scene,camera)=>renderer.render(scene,camera)
  if(gl.getParameter(gl.SAMPLES)<4||!hasTwo(gl.RGBA8)||!hasTwo(gl.DEPTH_COMPONENT24))return direct
  const target=new T.WebGLRenderTarget(2,2,{samples:2,internalFormat:'RGBA8',
    colorSpace:renderer.outputColorSpace,resolveDepthBuffer:false,generateMipmaps:false})
  // In three r180 this flag selects display transfer and tone mapping
  // for an offscreen display. It does not start or require an XR session.
  target.isXRRenderTarget=true
  target.texture.name='Orbit · coverage'
  const pass=new T.ShaderMaterial({
    uniforms:{resolved:{value:target.texture}},toneMapped:false,depthTest:false,depthWrite:false,
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:'uniform sampler2D resolved;void main(){gl_FragColor=texelFetch(resolved,ivec2(gl_FragCoord.xy),0);}'
  })
  const plane=new T.Mesh(new T.PlaneGeometry(2,2),pass)
  plane.frustumCulled=false
  const view=new T.OrthographicCamera(-1,1,1,-1,0,1)
  return (scene,camera,motion,w,h)=>{
    if(!motion||renderer.getRenderTarget()||!camera.isPerspectiveCamera||renderer.xr.isPresenting)return direct(scene,camera)
    if(w!==target.width||h!==target.height)target.setSize(w,h)
    renderer.setRenderTarget(target)
    try{renderer.render(scene,camera)}finally{renderer.setRenderTarget(null)}
    renderer.render(plane,view)
  }
}
