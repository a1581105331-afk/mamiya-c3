import * as T from 'three'
import {pupilHull} from '../optics/optical-stops.mjs'

// Transfer incoming studio light through the cell onto the actual shutter
// and iris. Use first-order optics only for the penumbra on the dark metal.
// The specular glass paths still use exact sphere/surface intersections.
// Coordinates along local +Z point towards the source (reverse for the
// rear glass). The two coordinates of a ray are its height and n*slope.
export function pupilFromStop({rows,count,airGaps,direction},bladeZ){
  const sign=direction
  let z=bladeZ*sign,index=1,a=1,b=0,c=0,d=1
  const edges=[]
  const move=t=>{
    const length=(t-z)/index
    a+=length*c;b+=length*d;z=t
  }
  const plane=radius=>{
    if(a<.001)throw Error('Degenerate paraxial section')
    edges.push([b/a,radius/a])
  }
  for(let i=count-1;i>=-1;i--){
    const gap=airGaps[i+1]||[]
    for(const [height,radius] of gap.map(([v,r])=>[v*sign,r]).sort((x,y)=>x[0]-y[0])){
      // A retaining edge under a convex glass face is outside the glass
      // only near its perimeter. Refer it to the tangent at the vertex.
      move(Math.max(z,Math.min(height,i<0?Infinity:rows[i].x)))
      plane(radius)
    }
    if(i<0)break
    const surface=rows[i]
    move(surface.x)
    plane(surface.y)
    const next=i?rows[i-1].w:1
    const power=(next-index)*surface.z
    c-=power*a;d-=power*b
    index=next
  }
  // Free flight from the final interface to the studio emitter.
  const matrix=[a-z*c,b-z*d,c,d]
  const hull=pupilHull(edges)
  return {matrix,hull,edges}
}

// All sources are expressed in the frame of the lens board. A finite
// emitter at (xy,z) gives one launch slope u at the leaf, obtained by
// solving xy=(A+z*C)*point+(B+z*D)*u. Its entire path must fit the
// projected pupils, plus the moving opening of the opposite leaf bank.
const source=String.raw`
uniform mat4 leafSpace;
uniform vec4 leafObject,leafImage;
uniform vec2 leafFront[4],leafRear[4];
uniform vec3 leafLimit; // other aperture radius, signed distance, installed
float leafTransmission(vec2 p,vec2 u,float side,float width){
  float light=1.;
  for(int j=0;j<4;j++){
    vec2 v=side>0.?leafFront[j]:leafRear[j];
    float pad=.063+width*v.x;
    float delta=length(p+u*v.x)-v.y;
    light=min(light,1.-smoothstep(-pad,pad,delta));
  }
  float z=leafLimit.y*side;
  if(z>0.){
    float pad=.046+width*z;
    light=min(light,1.-smoothstep(-pad,pad,length(p+u*z)-leafLimit.x));
  }
  return light;
}
float leafSun(vec2 p,vec3 viewDir,float side,float spread){
  if(leafLimit.z<.5)return 1.;
  vec3 dir=mat3(leafSpace)*viewDir;
  float z=side*dir.z;
  if(z<.01)return .035;
  vec4 m=side>0.?leafObject:leafImage;
  vec2 u=(dir.xy/z-p*m.z)/m.w;
  return .035+.846*leafTransmission(p,u,side,spread);
}
float leafEmitter(vec2 p,vec3 centre,vec3 halfA,vec3 halfB,float side){
  if(leafLimit.z<.5)return 1.;
  vec3 origin=(leafSpace*vec4(centre,1.)).xyz;
  vec3 a=mat3(leafSpace)*halfA,b=mat3(leafSpace)*halfB;
  if(side*origin.z+abs(a.z)+abs(b.z)<13.)return .024;
  vec4 m=side>0.?leafObject:leafImage;
  float size=.268*sqrt(dot(a,a)+dot(b,b)),total=0.;
  // Equal-area, stratified samples of the rectangular softbox. Blur each
  // marginal intersection by its cell footprint rather than a binary test.
  for(int k=0;k<8;k++){
    float i=float(k);
    vec2 q=vec2(i+.5,mod(3.*i+1.,8.)+.5)*.25-1.;
    vec3 src=origin+a*q.x+b*q.y;
    float z=side*src.z;
    if(z<13.)continue;
    float d=max(m.y+z*m.w,1.);
    vec2 u=(src.xy-(m.x+z*m.z)*p)/d;
    total+=leafTransmission(p,u,side,size/d);
  }
  return .038+.857*total*.125;
}
`
export function lightLeaves(root,bank,other,subject,film){
  const z=bank.ring.position.z
  const space=new T.Matrix4()
  const pupil=path=>{
    const {matrix,hull}=pupilFromStop(path,z)
    if(hull.length>4)throw Error('Leaf pupil bound count')
    const table=Array.from({length:4},(_,i)=>new T.Vector2(...(hull[i]||[0,1e3])))
    return [new T.Vector4(...matrix),table]
  }
  const [fore,entry]=pupil(subject),[aft,exit]=pupil(film)
  // Free flight to the film is B + z*D for a ray through the axial
  // point. Keep the exit plane of each opening with the moving bank.
  bank.ring.userData.toFilm=[aft.y,aft.w]
  const limit=new T.Vector3(0,other.ring.position.z-z,1)
  const prepare=(_,scene,camera)=>{
    space.copy(root.matrixWorld).invert().multiply(camera.matrixWorld)
    limit.x=other.radius
    limit.z=scene.userData.opticalBench?0:1
  }
  const take=T.ShaderChunk.lights_fragment_begin
    .replace('rectAreaLight = rectAreaLights[ i ];',`
      rectAreaLight = rectAreaLights[ i ];
      rectAreaLight.color*=leafEmitter(leafPoint,rectAreaLight.position,rectAreaLight.halfWidth,rectAreaLight.halfHeight,leafSide);
    `)
    .replace('directionalLight = directionalLights[ i ];',`
      directionalLight = directionalLights[ i ];
      directionalLight.color*=leafSun(leafPoint,directionalLight.direction,leafSide,.035);
    `)
  bank.ring.traverse(o=>{
    if(!o.userData.gauge)return
    const mat=o.material,prev=mat.onBeforeCompile,id=mat.customProgramCacheKey()
    o.onBeforeRender=prepare
    mat.customProgramCacheKey=()=>id+'-pupil'
    mat.onBeforeCompile=function(s,r){
      prev.call(this,s,r)
      Object.assign(s.uniforms,{leafSpace:{value:space},leafFront:{value:entry},leafRear:{value:exit},
        leafObject:{value:fore},leafImage:{value:aft},leafLimit:{value:limit}})
      s.fragmentShader=s.fragmentShader.replace('void main() {',source+'\nvoid main() {')
        .replace('#include <lights_fragment_begin>',`
          vec2 leafPoint=(leafSpace*vec4(-vViewPosition,1.)).xy;
          float leafSide=(mat3(leafSpace)*normal).z>=0.?1.:-1.;
        `+take)
        .replace('#include <aomap_fragment>',`
          #include <aomap_fragment>
          if(leafLimit.z>.5){
            float returnLight=leafSun(leafPoint,reflect(-geometryViewDir,geometryNormal),leafSide,.11+.6*material.roughness);
            reflectedLight.indirectSpecular*=.053+.88*returnLight;
            reflectedLight.indirectDiffuse*=.237+.27*returnLight;
          }
        `)
    }
  })
}
