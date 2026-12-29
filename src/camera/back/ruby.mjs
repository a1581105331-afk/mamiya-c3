import * as T from 'three'
import {polished} from '../../optics/optics.mjs'
import {opticalPhysics} from '../../optics/glass-path.mjs'

// Millimetres in the local frame of the door. The back check has straight
// line of sight through the flock, the pressure plate and the drilled back.
export const windowY=-7.257
const r=2.768,outer=[-.078,-.367],inner=[-1.112,-1.059],ior=1.513
const cap=([pole,edge])=>new T.Vector4(pole,r,2*(edge-pole)/(r*r+(edge-pole)**2),0)
const path=`
uniform vec4 rubyOuter,rubyInner;
#ifdef C3_LENS_BUFFER
uniform vec4 lensViewport;
#endif
vec3 throughPort(){
  mat3 axes=mat3(modelMatrix);
  vec3 origin=modelMatrix[3].xyz;
  vec3 p=(vWorldPosition-origin)*axes;
  vec3 ray=normalize(vWorldPosition-cameraPosition)*axes;
  float side=ray.z<0.?1.:-1.;
  vec4 entry=side>0.?rubyOuter:rubyInner;
  vec4 exitCap=side>0.?rubyInner:rubyOuter;
  vec3 n=vec3(0.,0.,1.);
  if(!sectionC3(entry,p,ray,n))return vec3(0.);
  n*=side;
  vec3 f=interfaceC3(1.,ior,clamp(-dot(ray,n),0.,1.),0.);
  vec3 spec=f*studioRayC3(origin+axes*p,axes*reflect(ray,n));
  vec3 refracted=refract(ray,n,1./ior);
  vec3 a=p;
  if(!sectionC3(exitCap,p,refracted,n))return spec;
  n*=side;
  vec3 pass=refract(refracted,n,ior);
  if(dot(pass,pass)<.5)return spec;
  vec3 b=interfaceC3(ior,1.,clamp(-dot(refracted,n),0.,1.),0.);
  vec3 filterColour=pow(attenuationColor,vec3(length(p-a)/max(.001,attenuationDistance)));
  // The return reflected from the rear face crosses the glass twice.
  vec3 returned=reflect(refracted,n),hit=p;
  if(sectionC3(entry,hit,returned,n)){
    vec3 escaped=refract(returned,-side*n,ior);
    if(dot(escaped,escaped)>.5){
      spec+=b*(1.-f)*(1.-f)*filterColour*filterColour*studioRayC3(origin+axes*hit,axes*escaped);
    }
  }
  // Sample the actual rear wall of the open bore and whatever lies behind
  // it this frame. No material or colour swap when a roll is installed.
  float target=side>0.?-3.89:.02;
  vec3 screen=p+pass*((target-p.z)/pass.z);
  vec4 clip=projectionMatrix*viewMatrix*vec4(origin+axes*screen,1.);
  vec2 st=clip.xy/clip.w*.5+.5;
  #ifdef C3_LENS_BUFFER
    vec3 behind=texture2D(transmissionSamplerMap,clamp(st*lensViewport.xy-lensViewport.zw,0.,1.)).rgb;
  #else
    vec3 behind=getTransmissionSample(clamp(st,0.,1.),.04,ior).rgb;
  #endif
  // Light reaching the paper traverses the filter once before the
  // reflected ray returns. Project the circular stop onto the paper
  // hemisphere. The refracting slab shortens the effective air gap.
  if(side>0.){
    float h=3.89+entry.x-(entry.x-exitCap.x)*(1.-1./ior);
    float x2=dot(screen.xy,screen.xy),r2=2.64*2.64;
    float q=h*h+x2-r2;
    float irradiance=.5*(1.-q*inversesqrt(q*q+4.*r2*h*h));
    behind*=filterColour*irradiance;
  }
  return spec+(1.-f)*(1.-b)*filterColour*behind;
}
`

export function makeRuby(port){
  const glass=new T.MeshPhysicalMaterial({color:0xffffff,roughness:.058,metalness:0,ior,
    thickness:outer[0]-inner[0],transmission:1,specularIntensity:.72,
    attenuationColor:0xd05439,attenuationDistance:1.04})
  glass.name='Deep red filter glass'
  const ruby=new T.Mesh(polished(r,outer,inner),glass)
  ruby.position.y=4
  ruby.name='Film check · solid ruby glass'
  ruby.userData={opticalGlass:true,entrySide:0,clearRadius:r,action:'redWindow',ruby:true,surfaces:[outer,inner]}
  ruby.renderOrder=3
  port.add(ruby)
  glass.customProgramCacheKey=()=> 'C3-ruby-1'
  glass.onBeforeCompile=s=>{
    s.uniforms.rubyOuter={value:cap(outer)}
    s.uniforms.rubyInner={value:cap(inner)}
    s.fragmentShader=s.fragmentShader
      .replace('#include <transmission_pars_fragment>','#include <transmission_pars_fragment>\n'+opticalPhysics+path)
      .replace('#include <transmission_fragment>','material.transmissionAlpha=1.;')
      .replace('#include <opaque_fragment>','outgoingLight=throughPort();\n#include <opaque_fragment>')
  }
  return ruby
}

export function cutout(path,x,y,w,h,r){
  const a=w/2,b=h/2
  path.moveTo(x+a-r,y-b)
  path.absarc(x+a-r,y-b+r,r,-Math.PI/2,0)
  path.absarc(x+a-r,y+b-r,r,0,Math.PI/2)
  path.absarc(x-a+r,y+b-r,r,Math.PI/2,Math.PI)
  path.absarc(x-a+r,y-b+r,r,Math.PI,Math.PI*1.5)
  path.closePath()
  return path
}
