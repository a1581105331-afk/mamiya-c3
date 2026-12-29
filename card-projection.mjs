// Cache a central projection from each real rectangular luminaire.
// Perspective is important here. For a point at depth Z and a blocker
// at B, displacing the source by X shifts the intersection by
// X * (1/B - 1/Z) in this light's tangent plane.
import * as T from 'three'
import {cardCasters} from './card-casters.mjs'

const maximum=7
function depthMaterial(){
  return new T.ShaderMaterial({
    side:T.DoubleSide,toneMapped:false,
    vertexShader:`
      void main(){gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      void main(){
        float units=floor(100./gl_FragCoord.w+.5);
        gl_FragColor=vec4(floor(units/256.),mod(units,256.),0.,255.)/255.;
      }
    `
  })
}

export function cardProjection(renderer,scene,size=864){
  const lamps=scene.children.filter(o=>o.isRectAreaLight).slice(0,maximum)
  const batch=cardCasters(scene)
  const occluders=new T.Mesh(batch.geometry,depthMaterial())
  occluders.frustumCulled=false
  size=Math.min(size,Math.floor(renderer.capabilities.maxTextureSize/4))
  const target=new T.WebGLRenderTarget(4*size,2*size,{
    minFilter:T.NearestFilter,magFilter:T.NearestFilter,format:T.RGFormat
  })
  target.scissorTest=true
  target.texture.name='Studio · diffuser depths'
  const matrices=Array.from({length:maximum},()=>new T.Matrix4())
  const shape=Array.from({length:maximum},()=>new T.Vector4())
  const inputs={
    c3Views:{value:matrices},c3Extent:{value:shape},
    c3Depth:{value:target.texture},c3Step:{value:1/size},c3Count:{value:lamps.length}
  }
  const previous=lamps.map(()=>new T.Matrix4())
  const view=new T.PerspectiveCamera(60,1,2,652)
  const clear=new T.Color()
  let last,valid=false,revision=0
  renderer.domElement.addEventListener('webglcontextrestored',()=>{valid=false})
  function prepare(eye,stamp,sealed){
    const n=scene.userData.opticalBench?0:lamps.length
    if(inputs.c3Count.value!==n){inputs.c3Count.value=n;revision++}
    if(!n)return revision
    const changed=(!valid||stamp==null||last!==stamp)&&batch.update(sealed)
    let dirty=false
    const active=renderer.getRenderTarget(),shadow=renderer.shadowMap.enabled
    const alpha=renderer.getClearAlpha()
    renderer.getClearColor(clear)
    try{
      for(let i=0;i<n;i++){
        const lamp=lamps[i],spec=shape[i]
        if(spec.x!==lamp.width/2||spec.y!==lamp.height/2)revision++
        spec.x=lamp.width/2;spec.y=lamp.height/2
        if(!valid||changed||!previous[i].equals(lamp.matrixWorld)){
          dirty=true
          renderer.shadowMap.enabled=false
          previous[i].copy(lamp.matrixWorld)
          const m=lamp.matrixWorld
          view.position.setFromMatrixPosition(m)
          view.quaternion.setFromRotationMatrix(m)
          const half=123/Math.max(100,view.position.length()-30)
          view.fov=360/Math.PI*Math.atan(half)
          view.updateProjectionMatrix()
          view.updateMatrixWorld()
          spec.z=.5/half
          spec.w=half
          const x=i%4*size,y=Math.floor(i/4)*size
          target.viewport.set(x,y,size,size)
          target.scissor.copy(target.viewport)
          renderer.setClearColor(0xffffff,1)
          renderer.setRenderTarget(target)
          renderer.render(occluders,view)
        }
        matrices[i].copy(previous[i]).invert().multiply(eye.matrixWorld)
      }
    }finally{
      if(dirty){
        renderer.setRenderTarget(active)
        renderer.shadowMap.enabled=shadow
        renderer.setClearColor(clear,alpha)
      }
    }
    valid=true;last=stamp
    if(dirty)revision++
    return revision
  }
  return {inputs,prepare}
}

// The receiver plane supplies the local depth gradient. This avoids
// printing a second shadow of a grooved dial onto its own face.
export const visibilityShader=`
  uniform mat4 c3Views[7];
  uniform vec4 c3Extent[7];
  uniform highp sampler2D c3Depth;
  uniform float c3Step;
  uniform int c3Count;
  float c3Block(vec2 tile,vec2 st){
    vec2 f=texture2D(c3Depth,vec2(.25,.5)*(tile+clamp(st,vec2(.0001),vec2(.9999)))).rg;
    return dot(f,vec2(652.8,2.55));
  }
  float c3Emitter(int index,vec3 position,vec3 normal,float noise){
    mat4 space=c3Views[index];
    vec4 shape=c3Extent[index];
    vec3 p=(space*vec4(position,1.)).xyz,n=mat3(space)*normal;
    float z=-p.z;
    vec2 st=.5+shape.z*p.xy/z;
    float crop=max(abs(st.x-.5),abs(st.y-.5));
    float facing=dot(-n,p);
    if(z<=2.||crop>.5||facing < -dot(abs(n.xy),shape.xy))return 1.;
    vec2 tile=vec2(index%4,index/4);
    float pitch=z*c3Step/shape.z;
    float slope=min(6.,z/max(.001,facing));
    vec2 gradient=slope*n.xy;
    float bias=.092+pitch*(.18+.22*slope);
    // Estimate perspective disparity in lamp coordinates. Cover the
    // four corners as well as the centre or broad penumbrae from the
    // lens rims get clipped on the unshadowed side.
    float sum=0.,count=0.,farShift=0.;
    float phi=6.2831853*noise;
    vec2 dir=vec2(cos(phi),sin(phi));
    for(int k=0;k<16;k++){
      float r=float(k)/7.;
      vec2 axis=k>=8?vec2(k%2,(k-8)/2)*2.-1.:dir;
      if(k>=12){
        axis=dir/max(abs(dir.x),abs(dir.y));
        axis*=.7;
      }
      vec2 x=shape.xy*axis*(k>=8?min(.29,48./max(40.,z-48.)):r*r*min(24.,.24*z)/z);
      float b=c3Block(tile,st+shape.z*x/z);
      float distance=z-b;
      float delta=clamp(distance/max(3.,b)+dot(gradient,x)/z,.0002,.3);
      float occ=step(bias,distance+(b/z)*dot(gradient,x))*step(.048,distance);
      // Give more weight to nearby blockers. A thin rim in contact
      // with the cover must not acquire the spread of the raised arm.
      float weight=1./((1.+r*r*4.1)*(.003+delta)*(.003+delta));
      farShift=max(farShift,occ*delta);
      occ*=weight;
      sum+=occ*delta;
      count+=occ;
      dir=mat2(-.737369,.67549,-.67549,-.737369)*dir;
    }
    if(count==0.)return 1.;
    float disparity=sum/count;
    vec2 area=max(vec2(.46*pitch),shape.xy*disparity);
    float shade=0.;
    for(int k=0;k<16;k++){
      vec2 uv=vec2(k,k*7%16);
      uv=(uv+vec2(noise,fract(noise*5.31)))*.125-1.;
      float skew=dot(gradient,uv*shape.xy)/z;
      vec2 x=uv*area/clamp(1.+.9*skew,.32,2.6);
      float b=c3Block(tile,st+shape.z*x/z);
      float distance=z-b;
      float threshold=bias+min(.68,.038*length(x));
      float blocked=smoothstep(.55,1.32,(distance+(b/z)*dot(gradient,x))/threshold)*step(.06,distance);
      // If the arm or the far side of a barrel overlaps a second,
      // much closer, obstacle, check both layers along this light ray.
      if(farShift>max(.066,2.6*disparity)&&blocked<1.){
        vec2 j=x*(farShift/disparity);
        float c=c3Block(tile,st+shape.z*j/z);
        float depth=(z-c)/max(c,.1)+dot(gradient,j)/z;
        blocked=max(blocked,smoothstep(.36,.67,depth/farShift)*step(.06,z-c));
      }
      shade+=blocked;
    }
    return 1.-shade*(.0625*(1.-smoothstep(.44,.5,crop)));
  }
`

