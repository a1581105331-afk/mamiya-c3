// Trace specular light paths through the same spherical sections used to
// manufacture the optical meshes. Units in the model are mm, the single-film
// coating thickness is in nm. The PMREM and actual area lights are the only
// sources of radiance. There are no baked highlights or lens images.
import * as T from 'three'
import {thinFilms,coatedSurface} from './coating.mjs'
import {diffuserShader} from '../render/card-light.mjs'
import {finderPath} from './finder-path.mjs'
import {filmPath} from './image-plane.mjs'
import {pupilHull,reverseStops} from './optical-stops.mjs'
import {movingPupils,samples} from './pupil.mjs'
const capacity=10
function traceTable(stack,direction,stop,airGaps){
  const rows=[], coating=[]
  const add=(lens,point,index,nm)=>{
    const [z0,z1]=point,r=lens.userData.clearRadius,h=(z1-z0)*direction
    // The narrow ground bevel cannot form an image. Keep the original
    // spherical curvature while clipping the usable radius to the polish.
    const polish=lens.geometry.userData.polishedRadius
    rows.push(new T.Vector4(z0*direction,polish,2*h/(r*r+h*h),index))
    coating.push(nm)
  }
  const entry=direction>0?0:1, exit=1-entry
  for(const [lens,nm1,nm2] of stack){
    const surfaces=lens.userData.surfaces
    const a=surfaces[entry],b=surfaces[exit]
    // Combine the two matching surfaces at a cement joint. There is no
    // glass/air reflection inside a cemented doublet.
    if(rows.length&&Math.abs(rows.at(-1).x-direction*a[0])<.04){
      rows.at(-1).w=lens.material.ior
      coating[coating.length-1]=0
    }else add(lens,a,lens.material.ior,nm1)
    add(lens,b,1,nm2)
  }
  const count=rows.length
  if(count>capacity)throw Error('Optical path exceeds surface budget')
  while(rows.length<capacity){rows.push(new T.Vector4());coating.push(0)}
  const bores=new Float32Array((capacity+1)*12)
  for(const [key,profile] of Object.entries(airGaps)){
    const gap=Number(key)
    if(gap>count||gap>0&&rows[gap-1].w!==1)throw Error('Stop inside optical glass')
    // Do not remove a radial constraint beside a curved element whose
    // centre vertex extends past one of the stops. The ray may never
    // cross that end of the chain.
    const ends=profile.map(([z])=>direction*z)
    const whole=(!gap||rows[gap-1].x>=Math.max(...ends))&&
      (gap===count||rows[gap].x<=Math.min(...ends))
    const chain=whole?pupilHull(profile):profile
    if(chain.length>6)throw Error('Aperture profile exceeds ray budget')
    chain.forEach(([z,r],i)=>bores.set([z*direction,r],12*gap+2*i))
  }
  return {rows,coating,count,bores,airGaps,direction,stop:stop*direction}
}
export function glassPath(mesh,...args){
  return install(mesh,traceTable(...args))
}

// Keep the one-sided tables for illumination of the leaves themselves.
// A reflection may also visit the other cell, but only through both
// moving openings, on the way out as well as on the way back.
export function takingPaths(front,back,foreStops,aftStops,shutter,iris){
  const forward=shutter.ring.position.z,reverse=iris.ring.position.z
  const fromFront=traceTable(front,1,forward,foreStops)
  const fromFilm=traceTable(back,-1,reverse,aftStops)
  const groups=fromFront.count+fromFilm.count
  const through={...foreStops}
  for(const [gap,edges] of Object.entries(aftStops)){
    const key=groups-Number(gap)
    through[key]=[...(through[key]||[]),...edges]
  }
  const flip=stack=>stack.map(([o,a,b])=>[o,b,a]).reverse()
  const openings=movingPupils(shutter,iris)
  const data=new T.DataTexture(openings.profile,5*samples,2,T.RGBAFormat,T.FloatType)
  data.name='Moving leaf clearances · mm'
  const refresh=()=>{if(openings.update())data.needsUpdate=true}
  refresh()
  const plan=(stack,side,depth,stops,gap)=>{
    const route=traceTable(stack,side,depth,stops)
    const blades=new T.Vector3(gap,side*forward,side*reverse)
    const mesh=stack[0][0]
    mesh.userData.takingPort=true
    install(mesh,route,{data,blades})
  }
  plan([...front,...flip(back)],1,-13.5,through,fromFront.count)
  plan([...back,...flip(front)],-1,34,reverseStops(through,groups),fromFilm.count)
  return {fromFront,fromFilm,refresh}
}
function install(mesh,route,pupils=null){
  const {direction,rows,count,bores,coating,stop}=route
  const response=thinFilms(rows,coating,count)
  mesh.userData.entrySide=direction
  const mat=mesh.material
  if(pupils)mat.defines={...mat.defines,C3_LEAF_PATH:''}
  mat.customProgramCacheKey=()=>pupils?'C3-taking-path-3':'C3-viewing-path-3'
  mat.onBeforeCompile=shader=>{
    const u=shader.uniforms
    u.lensRows={value:rows}
    u.lensBores={value:bores}
    u.lensResponse={value:response}
    u.lensControl={value:new T.Vector3(direction,count,stop)}
    if(pupils){
      u.lensSections={value:pupils.data}
      u.lensSlot={value:pupils.blades}
    }
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <transmission_pars_fragment>','#include <transmission_pars_fragment>\n'+opticalProgram)
      .replace('#include <opaque_fragment>',`
        #ifdef USE_TRANSMISSION
          vec4 pathC3=throughGlass();
          outgoingLight=pathC3.rgb;
          material.transmissionAlpha=pathC3.a;
        #endif
        #include <opaque_fragment>`)
  }
  return route
}
export const opticalPhysics=`
// Project onto the tangent plane first, then use the stable near root of
// the ray/sphere intersection. Curvature zero is an exact plane.
bool sectionC3(vec4 row,inout vec3 p,vec3 ray,out vec3 n){
  if(abs(ray.z)<.0002)return false;
  vec2 h=p.xy+ray.xy*((row.x-p.z)/ray.z);
  float k=row.z, b=k*dot(ray.xy,h)-ray.z, q=k*dot(h,h);
  float delta=b*b-k*q;
  if(delta<0.)return false;
  float t=-q/(b+sign(b)*sqrt(delta));
  p=vec3(h,row.x)+ray*t;
  n=vec3(-p.xy*k,1.-(p.z-row.x)*k);
  return dot(p.xy,p.xy)<=row.y*row.y;
}
// Unpolarised reflectance of a single thin film, evaluated at representative
// R/G/B wavelengths. The layer index and thickness are visual estimates.
vec3 interfaceC3(float ni,float nt,float a,float nm){
  float b2=ni*ni*(1.-a*a);
  float ct=sqrt(max(.00001,1.-b2/(nt*nt)));
  if(nm<=0.){
    float rs=(ni*a-nt*ct)/(ni*a+nt*ct),rp=(nt*a-ni*ct)/(nt*a+ni*ct);
    return vec3(.5*(rs*rs+rp*rp));
  }
  float film=1.379,cf=sqrt(max(.00001,1.-b2/(film*film)));
  vec2 Ai=vec2(ni*a,a/ni),Af=vec2(film*cf,cf/film),At=vec2(nt*ct,ct/nt);
  vec2 u=(Ai-Af)/(Ai+Af), v=(Af-At)/(Af+At);
  // A real broadband diffuser is not three monochromatic lasers.
  // Integrate the phase over finite RGB pass bands and uncertainty in
  // coating thickness. For Gaussian phase, <cos>=cos(mean)*exp(-var/2).
  vec3 mean=vec3(12.5663706*nm*film*cf)/vec3(614.,538.,457.);
  vec3 sigma=mean*vec3(.151,.143,.132);
  vec3 phase=cos(mean)*exp(-.5*sigma*sigma);
  vec3 fs=2.*u.x*v.x*phase,fp=2.*u.y*v.y*phase;
  return .5*((u.x*u.x+v.x*v.x+fs)/(1.+u.x*u.x*v.x*v.x+fs)
            +(u.y*u.y+v.y*v.y+fp)/(1.+u.y*u.y*v.y*v.y+fp));
}
${diffuserShader}
// A reflected light may be narrower than one pixel. Integrate the
// projected card profile against the ray cone without inflating the flux.
// The product of two Gaussians is a scaled, shifted, narrower Gaussian.
vec2 edgeC3(vec2 pos,vec2 mid,vec2 width,vec2 variance){
  vec2 a=sqrt(width*width+5.*variance);
  return smoothstep(-a,a,pos+mid)-smoothstep(-a,a,pos-mid);
}
float glintC3(vec2 xy,vec2 span,vec2 sigma){
  vec2 st=xy/span,b=sigma/span;
  if(any(greaterThan(abs(st),1.+2.5*b)))return 0.;
  if(max(b.x,b.y)<.025)return diffuserC3(xy,span);
  float bank=smoothstep(14.,54.,span.x);
  vec2 halfEdge=.5*(1.-mix(vec2(.78,.57),vec2(.17,.36),bank));
  vec2 mid=1.-halfEdge;
  vec2 v=b*b,mean=vec2(-.28,.23),k=mix(vec2(1.2,.8),vec2(1.45,1.15),bank);
  vec2 beta=1./(1.+1.386294*v*k*k);
  vec2 foot=edgeC3(st,mid,halfEdge,v);
  vec2 silk=edgeC3(mix(mean,st,beta),mid,halfEdge,beta*v);
  vec2 u=k*(st-mean);
  return .062*foot.x*foot.y+mix(1.63,2.55,bank)*silk.x*silk.y*
     sqrt(beta.x*beta.y)*exp2(-dot(u*u,beta));
}
// Project a 2D bundle along an arbitrary direction onto a tangent plane.
// The same constraint gives the derivative of Snell's law, since the
// outgoing direction must stay on the unit sphere.
mat2x3 projectC3(mat2x3 q,vec3 normal,vec3 axis){
  float side=dot(normal,axis);
  vec2 t=(normal*q)/(abs(side)<.0001?.0001:side);
  return q-mat2x3(t.x*axis,t.y*axis);
}
mat2x3 refractC3(mat2x3 d,mat2x3 n,vec3 before,vec3 after,vec3 axis,float r){
  float k=dot(after-r*before,axis);
  return projectC3(d*r+n*k,after,axis);
}
vec3 studioRayC3(vec3 p,vec3 d,mat2x3 dp,mat2x3 dd,float polish){
  vec3 power=vec3(0.);
  #ifdef ENVMAP_TYPE_CUBE_UV
    power=textureCubeUV(envMap,envMapRotation*d,clamp(sqrt(.5*(length(dd[0])+length(dd[1]))),.025,.34)).rgb*envMapIntensity;
  #endif
  #if NUM_RECT_AREA_LIGHTS > 0
    vec3 src=(viewMatrix*vec4(p,1.)).xyz,dir=mat3(viewMatrix)*d;
    dp=mat3(viewMatrix)*dp;dd=mat3(viewMatrix)*dd;
    // Frobenius norm bounds the projected RMS in any tangent direction.
    // First reject cards whose distance outside the rectangle exceeds
    // the widest plausible footprint. Include slant and surface scatter.
    float dp2=dot(dp[0],dp[0])+dot(dp[1],dp[1]);
    float dd2=dot(dd[0],dd[0])+dot(dd[1],dd[1]);
    for(int j=0;j<NUM_RECT_AREA_LIGHTS;j++){
      RectAreaLight lamp=rectAreaLights[j];
      vec3 u=lamp.halfWidth,v=lamp.halfHeight,w=normalize(cross(u,v));
      float cosine=dot(w,dir);
      if(cosine<.0001)continue;
      vec3 a=lamp.position-src;
      float t=dot(a,w)/cosine;
      if(t<0.)continue;
      vec3 q=dir*t-a;
      vec2 span=vec2(length(u),length(v));
      vec2 xy=vec2(dot(q,u),dot(q,v))/span;
      vec2 margin=abs(xy)-span;
      float edge=max(0.,max(margin.x,margin.y))*cosine;
      if(edge*edge>6.25*(2.*dp2+t*t*(2.*dd2+polish*polish)))continue;
      vec2 tilt=vec2(dot(dir,u),dot(dir,v))/(span*cosine);
      mat2x3 footprint=dp+t*dd;
      vec2 pu=(u/span.x-w*tilt.x)*footprint;
      vec2 pv=(v/span.y-w*tilt.y)*footprint;
      float sigma=t*polish;
      vec2 variance=vec2(dot(pu,pu),dot(pv,pv))+sigma*sigma*(1.+tilt*tilt);
      power+=lamp.color*glintC3(xy,span,sqrt(variance));
    }
  #endif
  return power;
}
vec3 studioRayC3(vec3 p,vec3 d){return studioRayC3(p,d,mat2x3(0.),mat2x3(0.),.0011);}
`
const opticalProgram=`
#ifdef USE_TRANSMISSION
uniform vec4 lensRows[${capacity}];
uniform vec4 lensBores[${3*(capacity+1)}];
uniform vec3 lensControl;
${coatedSurface}
#ifdef C3_LENS_BUFFER
uniform vec4 lensViewport;
#endif
${opticalPhysics}
${filmPath}
${finderPath}
// Ray segment visibility through real annular apertures. Use the two
// depths UNCLIPPED by the tangent planes (the surfaces are curved).
float airPathC3(int gap,vec3 p,vec3 q,float footprint){
  int i=gap*3;
  if(lensBores[i].y==0.)return 1.;
  float dz=q.z-p.z;
  if(abs(dz)<.0002)return 1.;
  vec2 slope=(q.xy-p.xy)/dz;
  float aperture=1.e4;
  for(int n=0;n<3;n++){
    vec4 stops=lensBores[i+n];
    if(stops.y==0.)break;
    vec2 v=stops.xz-p.z;
    vec2 a=p.xy+slope*v.x,b=p.xy+slope*v.y;
    vec2 dist=stops.yw-sqrt(vec2(dot(a,a),dot(b,b)));
    vec2 side=v*(v-dz);
    if(side.x<=0.)aperture=min(aperture,dist.x);
    if(stops.w>0.&&side.y<=0.)aperture=min(aperture,dist.y);
  }
  return smoothstep(-footprint,footprint,aperture);
}
#ifdef C3_LEAF_PATH
uniform highp sampler2D lensSections;
uniform vec3 lensSlot; // air gap, shutter plane, iris plane
float pupilC3(vec2 xy,vec2 slope,int bank,float footprint){
  const int N=${5*samples};
  float q=fract(atan(xy.y,xy.x+1.e-9)*.1591549431)*float(N);
  int i=min(int(q),N-1);
  vec4 a=texelFetch(lensSections,ivec2(i,bank),0);
  vec4 b=texelFetch(lensSections,ivec2((i+1)%N,bank),0);
  vec4 rim=mix(a,b,fract(q));
  if(rim.x<.00001)return 0.;
  float r=length(xy);
  vec2 radial=xy/max(.00001,r);
  vec2 n=radial-rim.y*vec2(-radial.y,radial.x);
  float shift=dot(slope,n);
  return smoothstep(-footprint,footprint,rim.x-r-shift*rim.z-abs(shift)*rim.w);
}
float passLeavesC3(vec3 p,vec3 d,float footprint,out vec3 anchor){
  vec3 atShutter=p+d*((lensSlot.y-p.z)/d.z);
  vec3 atIris=p+d*((lensSlot.z-p.z)/d.z);
  vec2 slope=d.xy*(lensControl.x/d.z);
  float s=pupilC3(atShutter.xy,slope,0,footprint);
  float i=pupilC3(atIris.xy,slope,1,footprint);
  anchor=(lensControl.x>0.?s<.5:i>=.5)?atShutter:atIris;
  return s*i;
}
#endif
vec4 throughGlass(){
  mat3 axes=mat3(modelMatrix);
  float unit=length(axes[0]);
  axes/=unit;
  axes[2]*=lensControl.x;
  vec3 origin=modelMatrix[3].xyz;
  vec3 p=(vWorldPosition-origin)*axes/unit;
  vec3 d=(isOrthographic?vec3(0.,0.,-1.)*mat3(viewMatrix):normalize(vWorldPosition-cameraPosition))*axes;
  vec3 light=vec3(0.),energy=vec3(1.);
  float current=1.;
  vec3 through=vWorldPosition;
  vec2 negativeHit=vec2(0.);
  float onFilm=-1.,onScreen=-1.;
  vec2 groundHit=vec2(0.);
  // A pixel is a square of rays. Propagate its two independent
  // differentials, not a circle fitted to the on-axis field. Evaluate
  // derivatives before the first divergent aperture/visibility branch.
  const float rms=.2886751346;
  mat2x3 dP=rms*mat2x3(dFdx(p),dFdy(p));
  mat2x3 dD=rms*mat2x3(dFdx(d),dFdy(d));
  float footprint=clamp(.48*max(length(dFdx(p)),length(dFdy(p))),.018,.55);
  float visible=1.;
  bool filterInFront=lensRows[0].y>20.;
  for(int i=0;i<${capacity};i++){
    if(float(i)>=lensControl.y||d.z>-.002)break;
    #ifdef C3_LEAF_PATH
      if(i==int(lensSlot.x)){
        vec3 landing;
        float pass=passLeavesC3(p,d,footprint,landing);
        through=origin+axes*landing*unit;
        if(pass<.5){
          float v=airPathC3(i,p,landing,footprint);
          energy*=.032+.968*v;
          break;
        }
        visible*=pass;
      }
    #endif
    vec4 surface=lensRows[i];
    vec3 n,prev=p;
    if(!sectionC3(surface,p,d,n)){
      // Outside the viewing objective the clear filter still looks onto
      // the real engraved bezel. Do not shade that open space as glass.
      if(!(filterInFront&&i==2))energy*=.046;
      break;
    }
    if(current>1.01)energy*=exp(-length(prev-p)*vec3(.0005,.0013,.0036));
    else if(i>0)visible*=airPathC3(i,prev,p,footprint);
    if(visible<=.0001){if(!(filterInFront&&i==2))energy*=.032;break;}
    float next=surface.w;
    float incidence=clamp(dot(-d,n),0.,1.);
    vec3 f=coatingC3(i,current,next,incidence);
    dP=projectC3(dP+dD*dot(d,p-prev),n,d);
    mat2x3 dN=-surface.z*dP;
    vec3 bounced=reflect(d,n),src=p;
    vec2 c=(n*dD+d*dN)*2.;
    mat2x3 dS=dP,dB=dD-2.*dot(n,d)*dN-mat2x3(c.x*n,c.y*n);
    // Trace the reflected branch back through all preceding interfaces.
    // Secondary internal reflections beyond this order are omitted.
    bool escaped=bounced.z>.001;
    float windowT=visible;
    vec3 backEnergy=vec3(1.);
    for(int j=i-1;j>=0;j--){
      if(!escaped)break;
      vec4 r=lensRows[j];
      vec3 normalAt,exitFrom=src;
      if(!sectionC3(r,src,bounced,normalAt)){escaped=false;break;}
      #ifdef C3_LEAF_PATH
        if(j+1==int(lensSlot.x)){
          vec3 landing;
          windowT*=passLeavesC3(exitFrom,bounced,footprint,landing);
        }
      #endif
      if(r.w==1.)windowT*=airPathC3(j+1,src,exitFrom,footprint);
      else backEnergy*=exp(-length(exitFrom-src)*vec3(.0005,.0013,.0036));
      float ambient=j==0?1.:lensRows[j-1].w;
      backEnergy*=1.-coatingC3(j,r.w,ambient,clamp(dot(bounced,normalAt),0.,1.));
      dS=projectC3(dS+dB*dot(bounced,src-exitFrom),normalAt,bounced);
      vec3 nextRay=refract(bounced,-normalAt,r.w/ambient);
      dB=refractC3(dB,-r.z*dS,bounced,nextRay,normalAt,r.w/ambient);
      bounced=nextRay;
      escaped=bounced.z>.001&&windowT>.0001;
    }
    if(escaped){
      vec3 clearBarrel=src+bounced*((34.-src.z)/bounced.z);
      windowT*=airPathC3(0,src,clearBarrel,footprint);
      #if defined(C3_LEAF_PATH) && defined(C3_LENS_BUFFER)
        if(c3Negative.w!=0.&&lensControl.x<0.){
          vec2 atGate;
          windowT*=c3TransportRay(vec3(src.xy,-src.z),vec3(bounced.xy,-bounced.z),footprint,atGate);
        }
      #endif
      if(windowT>.0001){
        light+=energy*backEnergy*f*windowT*studioRayC3(
          origin+axes*src*unit,axes*bounced,axes*dS*unit,axes*dB,.00115+.00021*float(i));
      }
    }
    energy*=1.-f;
    current=next;
    float ratio=(i==0?1.:lensRows[i-1].w)/current;
    vec3 outRay=refract(d,n,ratio);
    dD=refractC3(dD,dN,d,outRay,n,ratio);
    d=outRay;
    if(i==1&&filterInFront)through=origin+axes*p*unit;
    if(float(i+1)>=lensControl.y&&d.z<-.01){
      vec3 hit=p+d*((lensControl.z-p.z)/d.z);
      visible*=airPathC3(i+1,p,hit,footprint);
      #ifndef C3_LEAF_PATH
        through=origin+axes*hit*unit;
        #if defined(C3_VIEW_PATH) && defined(C3_LENS_BUFFER)
          if(c3Finder.w>0.)onScreen=c3ToFinder(hit,d,footprint,groundHit)*visible;
        #endif
      #elif defined(C3_LENS_BUFFER)
        if(c3Negative.w>0.&&lensControl.x>0.)
          onFilm=c3TransportRay(hit,d,footprint,negativeHit);
      #endif
      energy*=.032+.968*visible;
    }
  }
  // The actual moving shutter, iris and fittings are rasterised into the
  // opaque pass. Project the end of the transmitted ray into that buffer.
  vec4 c=projectionMatrix*viewMatrix*vec4(through,1.);
  vec2 st=c.xy/c.w*.5+.5;
  #ifdef C3_LENS_BUFFER
    vec4 substrate=texture2D(transmissionSamplerMap,clamp(st*lensViewport.xy-lensViewport.zw,0.,1.));
  #else
    vec4 substrate=getTransmissionSample(clamp(st,0.,1.),.032,1.51);
  #endif
  #if defined(C3_LEAF_PATH) && defined(C3_LENS_BUFFER)
    if(onFilm>=0.){
      substrate=c3Receive(negativeHit);
      substrate.rgb*=onFilm;
      substrate.a=1.;
    }
  #endif
  #if defined(C3_VIEW_PATH) && defined(C3_LENS_BUFFER)
    if(onScreen>=0.)substrate=vec4(onScreen*c3ScreenLight(groundHit),1.);
  #endif
  return vec4(light+energy*substrate.rgb,max(substrate.a,1.-min(min(energy.x,energy.y),energy.z)));
}
#endif
`
