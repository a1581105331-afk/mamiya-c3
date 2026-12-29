import * as T from 'three'
import {polished} from '../../optics/optics.mjs'
import {opticalPhysics} from '../../optics/glass-path.mjs'

// Rear- and front-cap sags fitted to this hinged frame and focusing screen.
// A single, positive crown element. No factory prescription is implied.
export const loupe={r:14.08,a:[2.13,.548],b:[-2.12,-.656],ior:1.52}
const {r,a,b,ior}=loupe
const cap=([pole,edge])=>new T.Vector4(pole,r,2*(edge-pole)/(r*r+(edge-pole)**2),0)
const code=`
uniform mat4 screenFrame;
uniform sampler2D groundScreen;
uniform vec4 firstCap,secondCap;
#ifdef C3_LENS_BUFFER
uniform vec4 lensViewport;
#endif
vec3 throughLoupe(){
  mat3 axes=mat3(modelMatrix);
  vec3 origin=modelMatrix[3].xyz;
  vec3 p=(vWorldPosition-origin)*axes;
  vec3 ray=normalize(vWorldPosition-cameraPosition)*axes;
  float side=ray.z<0.?1.:-1.;
  vec4 nearCap=side>0.?firstCap:secondCap;
  vec4 farCap=side>0.?secondCap:firstCap;
  vec3 n;
  bool ok=sectionC3(nearCap,p,ray,n);
  n*=side;
  vec3 f=interfaceC3(1.,ior,clamp(-dot(ray,n),0.,1.),101.);
  vec3 spec=f*studioRayC3(origin+axes*p,axes*reflect(ray,n));
  vec3 through=1.-f;
  vec3 inside=refract(ray,n,1./ior);
  if(ok)ok=sectionC3(farCap,p,inside,n);
  n*=side;
  vec3 pass=refract(inside,n,ior);
  if(dot(pass,pass)<.5)ok=false;
  if(ok){
    vec3 b=interfaceC3(ior,1.,clamp(-dot(inside,n),0.,1.),112.);
    through*=1.-b;
    vec3 bounce=reflect(inside,n),q=p;
    if(sectionC3(nearCap,q,bounce,n)){
      bounce=refract(bounce,-side*n,ior);
      if(dot(bounce,bounce)>.5)spec+=b*through*studioRayC3(origin+axes*q,axes*bounce);
    }
    // The live image is on the *physical* 54 mm ground glass. Transform
    // both the ray and the exit point into its current local frame.
    vec3 o=(screenFrame*vec4(origin+axes*p,1.)).xyz;
    vec3 d=mat3(screenFrame)*axes*pass;
    float t=-o.z/d.z;
    vec2 uv=(o.xy+t*d.xy)/54.+.5;
    if(t>0.&&t<98.&&d.z<-.18&&max(abs(uv.x-.5),abs(uv.y-.5))<.485){
      vec3 image=texture2D(groundScreen,uv).rgb;
      return spec+through*image*vec3(.993,.998,.991);
    }
  }
  // While folding, the ray sees a hood panel or the frame finder, not
  // the screen. Sample the corresponding opaque assembly behind the glass.
  vec4 clip=projectionMatrix*viewMatrix*vec4(vWorldPosition,1.);
  vec2 st=clip.xy/clip.w*.5+.5;
  #ifdef C3_LENS_BUFFER
    vec3 behind=texture2D(transmissionSamplerMap,clamp(st*lensViewport.xy-lensViewport.zw,0.,1.)).rgb;
  #else
    vec3 behind=getTransmissionSample(clamp(st,0.,1.),.04,ior).rgb;
  #endif
  return spec+through*behind;
}
`

export function makeLoupe(holder,glass){
  const m=new T.MeshPhysicalMaterial({color:0xfffefa,roughness:.036,metalness:0,
    ior,thickness:a[0]-b[0],transmission:1,specularIntensity:.48,
    attenuationColor:0xf8fcf9,attenuationDistance:92,toneMapped:false})
  m.name='Hood · clear magnifier'
  const lens=new T.Mesh(polished(r,a,b),m)
  lens.name='Waist-level focusing magnifier'
  lens.userData={opticalGlass:true,entrySide:0,clearRadius:r,action:'magnifier',loupe:true,surfaces:[a,b]}
  lens.position.set(0,-26,.339)
  lens.rotation.x=Math.PI
  lens.renderOrder=3
  holder.add(lens)
  const plane=new T.Matrix4()
  lens.onBeforeRender=()=>plane.copy(glass.matrixWorld).invert()
  m.customProgramCacheKey=()=> 'C3-loupe-1'
  m.onBeforeCompile=s=>{
    s.uniforms.groundScreen={value:glass.material.map}
    s.uniforms.screenFrame={value:plane}
    s.uniforms.firstCap={value:cap(a)}
    s.uniforms.secondCap={value:cap(b)}
    s.fragmentShader=s.fragmentShader
      .replace('#include <transmission_pars_fragment>','#include <transmission_pars_fragment>\n'+opticalPhysics+code)
      .replace('#include <transmission_fragment>','material.transmissionAlpha=1.;')
      .replace('#include <opaque_fragment>','outgoingLight=throughLoupe();\n#include <opaque_fragment>')
  }
  return lens
}

// Place an eye on the line through the two centres. The image orientation
// comes from the actual screen axes, including its left-right inversion.
export function eyeAtLoupe(model){
  const lens=model.body.getObjectByName('Waist-level focusing magnifier')
  const screen=model.body.getObjectByName('Ground glass')
  const eye=new T.PerspectiveCamera(2*Math.atan(16.1/87)*180/Math.PI,1,4,440)
  const centre=new T.Vector3(),target=new T.Vector3()
  return ()=>{
    lens.getWorldPosition(centre)
    screen.getWorldPosition(target)
    eye.up.setFromMatrixColumn(screen.matrixWorld,1).normalize()
    eye.position.subVectors(centre,target).setLength(87).add(centre)
    eye.lookAt(centre)
    return eye
  }
}
