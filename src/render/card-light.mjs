import * as T from 'three'
import {silkShader,diffuserResponse} from './diffuser.mjs'
import {foldLight} from './fold-light.mjs'
import {machinedGGX,orientLTC} from '../materials/cut-finish.mjs'

// One set of LTC coefficients per shaded point. The seven softboxes share
// its view tangent, roughness and Fresnel fit. Keep Three's two area-light
// integrals, moving the diffuse one into camera space to avoid 4 transforms.
// The LTC frame has determinant -1, hence the minus sign on the diffuse Z.
const integrals=foldLight+silkShader+`
mat3 c3Anvil;
vec3 c3Fresnel;
void c3Incident(vec3 N,vec3 V,PhysicalMaterial m){
  #ifdef C3_FOLDS
  c3Valley();
  #endif
  vec2 st=LTC_Uv(N,V,m.roughness);
  vec4 shape=texture2D(ltc_1,st),scale=texture2D(ltc_2,st);
  c3Fresnel=m.specularColor*scale.x+(1.-m.specularColor)*scale.y;
  mat3 inv=mat3(shape.x,0.,shape.y, 0.,1.,0., shape.z,0.,shape.w);
  vec3 U=V-N*dot(N,V);
  U=dot(U,U)>1.e-11?normalize(U):normalize(cross(abs(N.z)<.9?vec3(0,0,1):vec3(0,1,0),N));
  c3Anvil=inv*transpose(mat3(U,-cross(N,U),N));
  ${orientLTC}
}
vec3 c3Quad(vec3 a,vec3 b,vec3 c,vec3 d){
  a=normalize(a);b=normalize(b);c=normalize(c);d=normalize(d);
  return LTC_EdgeVectorFormFactor(a,b)+LTC_EdgeVectorFormFactor(b,c)
        +LTC_EdgeVectorFormFactor(c,d)+LTC_EdgeVectorFormFactor(d,a);
}
void RE_Direct_RectArea_Physical(const in RectAreaLight lamp,const in vec3 P,
    const in vec3 N,const in vec3 V,const in vec3 coatNormal,
    const in PhysicalMaterial m,inout ReflectedLight result){
  if(max(lamp.color.x,max(lamp.color.y,lamp.color.z))<=0.)return;
  vec3 p=lamp.position-P,u=lamp.halfWidth,v=lamp.halfHeight;
  if(dot(N,p)+abs(dot(N,u))+abs(dot(N,v))<=0.||dot(cross(u,v),p)<=0.)return;
  vec3 diffuse,specular;
  #ifdef C3_FOLDS
  if(!c3ClipLamp(p,u,v,N,c3Anvil,diffuse,specular))return;
  #else
  vec3 a=p+u-v,b=p-u-v,c=p-u+v,d=p+u+v;
  diffuse=c3Quad(a,b,c,d);
  vec3 l=c3Anvil*p,ex=c3Anvil*u,ey=c3Anvil*v;
  specular=c3Quad(l+ex-ey,l-ex-ey,l-ex+ey,l+ex+ey);
  #endif
  #ifdef C3_FOLDS
  float form=max(0.,-dot(diffuse,N));
  #else
  float q=length(diffuse);
  float form=max(0.,(q*q-dot(diffuse,N))/(1.+q));
  #endif
  result.directDiffuse+=lamp.color*m.diffuseColor*form;
  float energy=LTC_ClippedSphereFormFactor(specular);
  #if defined(C3_SILK) && !defined(C3_FOLDS)
    energy*=c3Fabric(l,ex,ey,length(u));
  #endif
  result.directSpecular+=lamp.color*c3Fresnel*energy;
}
`
export function lightSilk(shader){
  shader.uniforms.c3Silk={value:diffuserResponse()}
  shader.fragmentShader='#define C3_SILK\n'+shader.fragmentShader
}

export function sharedLTC(model){
  const start=model.indexOf('void RE_Direct_RectArea_Physical(')
  const end=model.indexOf('#endif',start)
  if(start<0||end<0)throw Error('Missing Three.js rectangular area lights')
  const shared=machinedGGX(model.slice(0,start)+integrals+model.slice(end))
  const piece=T.ShaderChunk.lights_fragment_begin
  const unrollStart='#pragma unroll_loop_start',unrollEnd='#pragma unroll_loop_end'
  const begin=piece.lastIndexOf(unrollStart,piece.indexOf('i < NUM_RECT_AREA_LIGHTS'))
  const finish=piece.indexOf(unrollEnd,begin)
  if(begin<0||finish<0)throw Error('Missing light loop')
  const lightLoop=piece.slice(0,begin)+piece.slice(begin+unrollStart.length,finish)+piece.slice(finish+unrollEnd.length)
  return shader=>shader
    .replace('#include <lights_physical_pars_fragment>',shared)
    .replace('#include <lights_fragment_begin>',lightLoop)
    .replace('RectAreaLight rectAreaLight;','c3Incident(geometryNormal,geometryViewDir,material);\n RectAreaLight rectAreaLight;')
}

// The luminance profile seen in glass and through the waist-level hood.
export const diffuserShader=`
float diffuserC3(vec2 xy,vec2 span){
  // The head inside each diffuser is aimed slightly past its centre.
  // Feather the lit fabric in luminaire space. The same card is seen
  // consistently by both objectives, from either side and in a sweep.
  vec2 st=xy/span;
  float bank=smoothstep(14.,54.,span.x);
  vec2 falloff=mix(vec2(.78,.57),vec2(.17,.36),bank);
  vec2 b=1.-smoothstep(falloff,vec2(1.),abs(st));
  vec2 cone=(st-vec2(-.28,.23))*mix(vec2(1.2,.8),vec2(1.45,1.15),bank);
  float silk=.062+mix(1.63,2.55,bank)*exp2(-dot(cone,cone));
  return b.x*b.y*silk;
}
`
