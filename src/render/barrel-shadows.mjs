import * as T from 'three'

// The bed is close enough to the shutter to see a large part of its solid
// angle. Three's rectangular studio lights otherwise illuminate through
// the metal. Work in mm in the moving lens and front-standard frames.
const glsl=`
uniform mat4 c3LensSpace,c3BedSpace;
uniform mat3 c3BedToLens;
uniform vec3 c3Drum,c3Cell,c3Cap;
float c3Clear(vec3 p,vec3 d,vec3 barrel,float spread){
  // Project the two circular ends onto the plane normal to the ray.
  // In that plane the side silhouette joins two compressed ellipses.
  float f=max(.00001,length(d.xy));
  vec2 dir=d.xy/f;
  float towards=-dot(p.xy,dir);
  if(towards<=0.||barrel.x<.001)return 1.;
  float side=abs(dot(p.xy,vec2(-dir.y,dir.x)));
  float halfEnd=sqrt(max(0.,barrel.x*barrel.x-side*side))*abs(d.z);
  float projected=p.z*f+towards*d.z;
  float dist=min(barrel.x-side,halfEnd+min(projected-barrel.y*f,barrel.z*f-projected));
  float width=max(.07,spread*max(1.,towards-barrel.x*.36));
  return 1.-smoothstep(-width,width,dist);
}
float c3Shade(vec3 p,vec3 d,float spread){
  float pass=min(c3Clear(p,d,c3Drum,spread),c3Clear(p,d,c3Cell,spread));
  if(c3Cap.x>0.)pass=min(pass,c3Clear(p,d,c3Cap,spread));
  return pass;
}
float c3Gates(vec3 p,vec3 d,float spread){
  // The bed is bounded on three sides: upright rails and the fixed lens
  // seat. Integrate the small penumbra around each lip in its own plane.
  float z=(-2.74-p.z)/min(-.0001,d.z);
  float vis=1.;
  if(z>0.&&d.z<0.){
    vec2 at=p.xy+z*d.xy;
    float d0=max(abs(at.x)-34.4,max(-42.8-at.y,at.y-65.));
    vis=smoothstep(-.19-spread*z,.19+spread*z,d0);
  }
  float t=(34.23-sign(d.x)*p.x)/max(.0001,abs(d.x));
  vec2 v=p.yz+t*d.yz;
  float limit=-27.-.52*max(v.y-4.,0.);
  float ds=max(max(v.y-21.12,-.2-v.y),max(v.x-limit,-43.-v.x));
  return min(vis,smoothstep(-.15-spread*t,.15+spread*t,ds));
}
vec3 c3LensPoint(vec3 v){return (c3LensSpace*vec4(v,1.)).xyz+vec3(0.,16.,0.);}
float c3Lamp(vec3 v,vec3 lamp,vec3 u,vec3 w){
  vec3 p=c3LensPoint(v),j=(c3BedSpace*vec4(v,1.)).xyz;
  float power=0.;
  float rad=.238*sqrt(dot(u,u)+dot(w,w));
  for(int k=0;k<8;k++){
    // Equal-area stratification of the physical diffuser.
    float i=float(k);
    vec2 q=vec2((i+.5)*.25-1.,(mod(i*5.,8.)+.5)*.25-1.);
    vec3 delta=lamp+u*q.x+w*q.y-v;
    float len=max(.00001,length(delta));
    vec3 d=normalize(mat3(c3BedSpace)*delta);
    power+=min(c3Shade(p,c3BedToLens*d,rad/len),c3Gates(j,d,rad/len));
  }
  return power*.125;
}
vec2 c3Sky(vec3 v,vec3 n,vec3 reflection,float rough){
  vec3 p=c3LensPoint(v),j=(c3BedSpace*vec4(v,1.)).xyz;
  vec3 direction=normalize(mat3(c3BedSpace)*reflection);
  float open=0.;
  for(int i=0;i<12;i++){
    float f=(float(i)+.5)/12.,angle=float(i)*2.399963;
    vec3 d=vec3(cos(angle)*sqrt(f),sqrt(1.-f),sin(angle)*sqrt(f));
    open+=min(c3Shade(p,c3BedToLens*d,.24),c3Gates(j,d,.24));
  }
  float projected=.034+.722*rough*rough;
  float shine=min(c3Shade(p,c3BedToLens*direction,projected),c3Gates(j,direction,projected));
  float up=clamp(normalize(mat3(c3BedSpace)*n).y,0.,1.);
  // Occluded directions see the local silver return and black shutter
  // instead of open studio. Keep the low hemispherical bounce from them.
  return mix(vec2(1.),mix(vec2(.16,.075),vec2(1.),vec2(open/12.,shine)),up);
}
`

export function barrelShadows(panel,pair,lenses){
 const deck=panel.getObjectByName('Sliding bed')
 const receiver=deck.children.find(o=>o.getObjectByName('Front crossmember'))
 const lensSpace=new T.Matrix4(),bedSpace=new T.Matrix4(),btl=new T.Matrix3()
 const drum=new T.Vector3(),cell=new T.Vector3(),cap=new T.Vector3()
 function prepare(renderer,scene,camera){
   const wide=lenses[80].set.visible,cover=lenses[80].cap
   lensSpace.copy(pair.matrixWorld).invert()
   btl.setFromMatrix4(bedSpace.multiplyMatrices(lensSpace,panel.matrixWorld))
   lensSpace.multiply(camera.matrixWorld)
   bedSpace.copy(panel.matrixWorld).invert().multiply(camera.matrixWorld)
   if(wide){
     drum.set(25.79,1.51,14.48)
     cell.set(22.76,14.34,23.03)
   }else{
     drum.set(26.87,1.51,12.758)
     cell.set(20.976,12.73,33.221)
   }
   cap.set(wide&&cover.visible?24.68:0,17.18+cover.position.z,32.78+cover.position.z)
 }
 const finishes=new Map()
 receiver.traverse(o=>{
   if(!o.isMesh)return
   o.onBeforeRender=prepare
   const material=o.material
   if(!finishes.has(material)){
     const copy=material.clone()
     const apply=material.onBeforeCompile,key=material.customProgramCacheKey()
     copy.customProgramCacheKey=()=>key+'-bed-clearance-v1'
     copy.onBeforeCompile=(s,r)=>{
       apply.call(copy,s,r)
       Object.assign(s.uniforms,{c3LensSpace:{value:lensSpace},c3BedSpace:{value:bedSpace},
         c3BedToLens:{value:btl},c3Drum:{value:drum},c3Cell:{value:cell},c3Cap:{value:cap}})
       const lights=T.ShaderChunk.lights_fragment_begin.replace(
         'rectAreaLight = rectAreaLights[ i ];',
         'rectAreaLight = rectAreaLights[ i ];\nrectAreaLight.color*=c3Lamp(geometryPosition,rectAreaLight.position,rectAreaLight.halfWidth,rectAreaLight.halfHeight);')
       s.fragmentShader=s.fragmentShader
         .replace('void main() {',glsl+'\nvoid main() {')
         .replace('#include <lights_fragment_begin>',lights)
         .replace('#include <aomap_fragment>',`
           #include <aomap_fragment>
           vec2 visibilityC3=c3Sky(geometryPosition,geometryNormal,reflect(-geometryViewDir,geometryNormal),material.roughness);
           reflectedLight.indirectDiffuse*=visibilityC3.x;
           reflectedLight.indirectSpecular*=visibilityC3.y;
         `)
     }
     finishes.set(material,copy)
   }
   o.material=finishes.get(material)
 })
}
