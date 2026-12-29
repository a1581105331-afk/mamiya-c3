// Three r180 normally compiles two variants of each material, even when
// the sole difference is the final display transform. On the mobile path
// request the display program and let its c3PassSize uniform bypass ACES
// and sRGB for internal rays. Allocation and sampling remain linear.
// As in motion-output, isXRRenderTarget only selects a program in r180.
export function renderRadiance(renderer,scene,eye){
  if(!scene.userData.sharedSurfacePrograms)return renderer.render(scene,eye)
  const target=renderer.getRenderTarget()
  const xr=target.isXRRenderTarget,space=target.texture.colorSpace
  try{
    target.isXRRenderTarget=true
    target.texture.colorSpace=renderer.outputColorSpace
    renderer.render(scene,eye)
  }finally{
    target.isXRRenderTarget=xr
    target.texture.colorSpace=space
  }
}
