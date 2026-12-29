// A loose element can be viewed from either end or through the ground
// cylindrical edge. Intersect the two spherical caps and the edge in the
// local frame. Continue total internal reflections within the glass.
import * as T from 'three'
import {opticalPhysics} from './glass-path.mjs'

const program=`
uniform vec4 volumeFace[3];
uniform vec3 volumeIOR;
uniform vec3 volumeCoats;
uniform vec2 volumeDepth;

void testCap(vec4 row,vec3 p,vec3 d,float code,inout float best,inout vec3 normal,inout float hit){
  vec3 v=p-vec3(0.,0.,row.x);
  float k=row.z;
  float b=k*dot(v,d)-d.z,q=k*dot(v,v)-2.*v.z;
  float disc=b*b-k*q;
  if(disc<0.)return;
  float u=-b-sign(b)*sqrt(disc);
  vec2 roots=vec2(q/u,abs(k)<.000001?-1.:u/k);
  for(int i=0;i<2;i++){
    float t=roots[i];
    if(t<.00055||t>=best)continue;
    vec3 a=v+d*t;
    if(1.-k*a.z<0.||dot(a.xy,a.xy)>row.y*row.y+.001)continue;
    best=t;
    normal=normalize(vec3(-a.xy*k,1.-k*a.z))*row.w;
    hit=code;
  }
}
bool nextSurface(vec3 p,vec3 d,out vec3 n,out float face,out float distanceInGlass){
  float t=1000.;face=-1.;n=vec3(0.);
  testCap(volumeFace[0],p,d,0.,t,n,face);
  testCap(volumeFace[1],p,d,1.,t,n,face);
  if(volumeIOR.z>.5)testCap(volumeFace[2],p,d,2.,t,n,face);
  float b=dot(p.xy,d.xy),a=dot(d.xy,d.xy);
  float q=dot(p.xy,p.xy)-volumeFace[0].y*volumeFace[0].y;
  float disc=b*b-a*q;
  if(disc>=0.&&a>.000001){
    float side=(-b+sqrt(disc))/a;
    vec3 h=p+side*d;
    if(side>.00055&&side<t&&h.z>volumeDepth.x-.003&&h.z<volumeDepth.y+.003){
      t=side;n=normalize(vec3(h.xy,0.));face=3.;
    }
  }
  distanceInGlass=t;
  return face>=0.;
}
vec3 exitLight(vec3 p,vec3 d,float frost){
  // A transmitted ray either sees an opaque part behind it or emerges
  // into the same lighting rig as the reflections on the polished faces.
  vec4 clip=projectionMatrix*viewMatrix*vec4(p+d*13.,1.);
  vec2 st=clip.xy/clip.w*.5+.5;
  vec4 behind=getTransmissionSample(clamp(st,0.,1.),mix(.045,.24,frost),1.526);
  vec3 radiance=studioRayC3(p,d);
  #ifdef ENVMAP_TYPE_CUBE_UV
    vec3 soft=textureCubeUV(envMap,envMapRotation*d,.39).rgb*envMapIntensity;
    radiance=mix(radiance,soft,.81*frost);
  #endif
  // r180 clears the offscreen transmission pass to half-transparent
  // white for a transparent canvas. Remove this premultiplied clear colour.
  float empty=clamp(2.-2.*behind.a,0.,1.);
  vec3 objects=max(vec3(0.),behind.rgb-.5*empty);
  return objects+empty*(vec3(.007,.008,.011)+.36*radiance);
}
vec3 volumePath(vec3 worldNormal){
  mat3 axes=mat3(modelMatrix);
  vec3 origin=modelMatrix[3].xyz;
  vec3 p=(vWorldPosition-origin)*axes;
  vec3 d=normalize(vWorldPosition-cameraPosition)*axes;
  vec3 n=normalize(worldNormal*axes);
  float eta=volumeIOR.x;
  float edge=1.-smoothstep(.18,.87,abs(n.z));
  // Interpolated triangle positions are chords, a few microns under an
  // analytic cap. Start on the cap itself. Otherwise the near root can be
  // mistaken for an exit and draw rings along the tessellation rows.
  float r2=dot(p.xy,p.xy);
  if(abs(n.z)>.08&&length(p.xy)<volumeCoats.z){
    vec4 cap=n.z>0.?volumeFace[0]:volumeFace[1];
    float k=cap.z,w=sqrt(max(0.,1.-k*k*r2));
    p.z=cap.x+k*r2/(1.+w);
    n=vec3(-p.xy*k,w)*cap.w;
    if(dot(n,d)>0.)n=-n;
  }else if(abs(n.z)<.04)p.xy=normalize(p.xy)*volumeFace[0].y;
  float incidence=max(0.,-dot(d,n));
  vec3 f=interfaceC3(1.,eta,incidence,mix(n.z>0.?volumeCoats.x:volumeCoats.y,0.,step(.85,edge)));
  vec3 reflected=axes*reflect(d,n);
  vec3 l=f*studioRayC3(vWorldPosition,reflected);
  vec3 e=1.-f;
  d=refract(d,n,1./eta);
  for(int i=0;i<5;i++){
    float code,t;
    if(!nextSurface(p,d,n,code,t))break;
    p+=t*d;
    e*=exp(-t*vec3(.009,.004,.006));
    float outIOR=code==2.?volumeIOR.y:1.;
    if(code==2.&&abs(eta-volumeIOR.y)<.0001)outIOR=volumeIOR.x;
    if(dot(d,n)<0.)n=-n;
    vec3 outRay=refract(d,-n,eta/outIOR);
    if(dot(outRay,outRay)>.5){
      if(code==2.){eta=outIOR;d=outRay;continue;}
      float frost=max(edge,step(2.5,code));
      vec3 b=interfaceC3(eta,1.,min(1.,dot(d,n)),code>2.5?0.:(code==0.?volumeCoats.x:volumeCoats.y));
      l+=e*(1.-b)*exitLight(origin+axes*p,axes*outRay,frost);
      e*=b;
    }
    if(max(e.r,max(e.g,e.b))<.001)break;
    d=reflect(d,n);
  }
  #ifdef ENVMAP_TYPE_CUBE_UV
    // The unpolished edge scatters the studio into a broad lobe.
    vec3 scatter=textureCubeUV(envMap,envMapRotation*reflected,.53).rgb*envMapIntensity;
    l=mix(l,.57*l+scatter*vec3(.23,.29,.27),edge);
  #endif
  return l;
}
`

// For a cemented pair there is one external front, one rear and one
// glass-to-glass interface. Fore and aft may refer to the same singlet.
export function freedElement(o,mat){
  const rows=[new T.Vector4(),new T.Vector4(),new T.Vector4()]
  const depth=new T.Vector2(),ior=new T.Vector3(),coats=new T.Vector3()
  const radius=o.userData.clearRadius
  function face(row,surface,sign){
    const h=surface[1]-surface[0]
    rows[row].set(surface[0],radius,2*h/(radius*radius+h*h),sign)
  }
  mat.customProgramCacheKey=()=> 'C3-free-volume-1'
  mat.onBeforeCompile=s=>{
    s.uniforms.volumeFace={value:rows}
    s.uniforms.volumeDepth={value:depth}
    s.uniforms.volumeCoats={value:coats}
    s.uniforms.volumeIOR={value:ior}
    s.fragmentShader=s.fragmentShader
      .replace('#include <transmission_pars_fragment>','#include <transmission_pars_fragment>\n'+opticalPhysics+program)
      .replace('#include <transmission_fragment>','material.transmissionAlpha=1.;')
      .replace('#include <opaque_fragment>',`
        outgoingLight=volumePath(inverseTransformDirection(normal,viewMatrix));
        #include <opaque_fragment>`)
  }
  return function configure(front=o,back=o){
    const a=front.userData.surfaces[0],b=back.userData.surfaces[1]
    face(0,a,1);face(1,b,-1)
    face(2,front.userData.surfaces[1],-1)
    ior.set(o.material.ior,(front===o?back:front).material.ior,+(front!==back))
    depth.set(b[1],a[1])
    coats.set(front.userData.coating[0],back.userData.coating[1],o.geometry.userData.polishedRadius)
  }
}
