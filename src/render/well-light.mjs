// A recessed black casting cannot see an entire softbox. Intersect each
// rectangular emitter with the four planes from the shading point through
// its window. Integrate both LTC lobes over the clipped polygon. Positions
// are taken from the current assembly, including camera roll and close-ups.
import * as T from 'three'
import {roll} from '../camera/transport/stock.mjs'

const portal=`
uniform mat4 c3ToWell;
uniform vec2 c3BackOpen;
mat3 c3Local;
vec3 c3WallX, c3WallY, c3WallZ;
vec2 c3Ambient;
float c3Travel, c3Facing;

void openWellC3(vec3 eyePoint,vec3 N,vec3 V,float width) {
  c3Ambient = vec2(1.);
  c3Travel = -1.;
  if(c3BackOpen.x<0.)return;
  mat3 toWorld=transpose(mat3(viewMatrix));
  c3Local=mat3(c3ToWell)*toWorld;
  vec3 p=(c3ToWell*vec4(cameraPosition+toWorld*eyePoint,1.)).xyz;
  bool top=p.y>30.245,bottom=p.y< -30.245;
  float centre=top?45.66:(bottom?-45.95:0.);
  // Coordinates in gate mm. The rear film rail is the field stop, the
  // two spool pockets see the world through taller openings above/below.
  vec2 halfFrame=top?vec2(35.54,14.63):(bottom?vec2(35.54,14.92):vec2(${(roll.frameLength*.5).toFixed(1)}));
  p.y-=centre;
  c3Travel=-.14-p.z;
  if(c3Travel<=0.)return;
  // Unnormalised ray equations. For any point in front of the opening
  // all four dot products must be positive. No division by a grazing ray.
  c3WallX=vec3(c3Travel,0.,p.x);
  c3WallY=vec3(0.,c3Travel,p.y);
  c3WallZ=vec3(halfFrame,c3Travel);
  c3Facing=smoothstep(.0,.48,c3Travel);
  vec3 v=c3Local*reflect(-V,N);
  vec2 margin=halfFrame*v.z-abs(p.xy*v.z+c3Travel*v.xy);
  vec2 cone=vec2(width*width+.014)*(halfFrame+c3Travel);
  vec2 weight=smoothstep(-cone,cone,margin);
  float specular=weight.x*weight.y;
  vec3 axis=vec3(-p.xy,c3Travel);
  float angular=halfFrame.x*halfFrame.y;
  float factor=angular/(angular+dot(axis,axis));
  float diffuse=factor*clamp(.48+dot(c3Local*N,normalize(axis)),.025,1.);
  c3Ambient=mix(vec2(1.),vec2(.032,.012)+c3BackOpen.x*
    vec2(diffuse,mix(specular,diffuse,.66*width*width)),c3Facing);
}
float c3Window(vec3 d) {
  if(c3Travel<=0.)return 1.;
  vec3 v=c3Local*d;
  vec2 room=c3WallZ.xy*v.z-abs(vec2(dot(v,c3WallX),dot(v,c3WallY)));
  return mix(1.,c3BackOpen.x*smoothstep(-.12,.12,min(room.x,room.y)),c3Facing);
}
`

const integrate=`
void c3Cut(inout vec3 rays[8],inout int count,vec3 plane){
  vec3 dest[8];
  if(count<3)return;
  int n=0;
  vec3 prev=rays[count-1];
  float a=dot(prev,plane);
  for(int i=0;i<8;i++){
    if(i>=count)break;
    vec3 q=rays[i];
    float b=dot(q,plane);
    if((a>0.)!=(b>0.)){
      dest[n]=mix(prev,q,a/(a-b));
      n++;
    }
    if(b>0.){
      dest[n]=q;
      n++;
    }
    prev=q;a=b;
  }
  count=n;
  for(int i=0;i<8;i++){
    if(i>=count)break;
    rays[i]=dest[i];
  }
}
vec2 c3Integral(vec3 N,vec3 V,vec3 P,mat3 invLtc,vec3 card[4]){
  if(c3Travel<=0.)return vec2(
    LTC_Evaluate(N,V,P,mat3(1.),card).r,LTC_Evaluate(N,V,P,invLtc,card).r);
  vec3 face=cross(card[1]-card[0],card[3]-card[0]);
  if(dot(face,P-card[0])<=0.||c3BackOpen.x<.00001)return vec2(0.);
  vec3 rays[8];
  int count=4;
  for(int i=0;i<4;i++)rays[i]=card[i]-P;
  vec3 ax=vec3(0.,0.,c3WallZ.x),ay=vec3(0.,0.,c3WallZ.y);
  c3Cut(rays,count,(ax+c3WallX)*c3Local);
  c3Cut(rays,count,(ax-c3WallX)*c3Local);
  c3Cut(rays,count,(ay+c3WallY)*c3Local);
  c3Cut(rays,count,(ay-c3WallY)*c3Local);
  if(count<3)return vec2(0.);
  vec3 U=V-N*dot(N,V);
  U=dot(U,U)>1.e-11?normalize(U):normalize(cross(abs(N.z)<.9?vec3(0,0,1):vec3(0,1,0),N));
  mat3 basis=transpose(mat3(U,-cross(N,U),N));
  vec3 a=basis*rays[count-1],b=normalize(invLtc*a);
  a=normalize(a);
  vec3 diffuse=vec3(0.),specular=vec3(0.);
  for(int i=0;i<8;i++){
    if(i>=count)break;
    vec3 x=basis*rays[i],y=normalize(invLtc*x);
    x=normalize(x);
    diffuse+=LTC_EdgeVectorFormFactor(a,x);
    specular+=LTC_EdgeVectorFormFactor(b,y);
    a=x;b=y;
  }
  return c3BackOpen.x*vec2(LTC_ClippedSphereFormFactor(diffuse),LTC_ClippedSphereFormFactor(specular));
}
`

export function pocketLighting(model){
  return portal+model
   .replace('void RE_Direct_RectArea_Physical(',integrate+'\nvoid RE_Direct_RectArea_Physical(')
   .replace('reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );',`
      vec2 illumination=c3Integral(normal,viewDir,position,mInv,rectCoords);
      reflectedLight.directSpecular += lightColor*fresnel*illumination.y;`)
   .replace('lightColor * material.diffuseColor * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords )','lightColor * material.diffuseColor * illumination.x')
   .replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );',
    'float dotNL = c3Window(directLight.direction) * saturate( dot( geometryNormal, directLight.direction ) );')
}

export function wellLight(scene){
  const gate=scene.getObjectByName('Exposure gate and light well')
  const bay=scene.getObjectByName('120 film gate and spool chambers')
  const door=scene.getObjectByName('Hinged 120 back')?.parent
  const transform={value:new T.Matrix4()},opening={value:new T.Vector2(-1,0)}
  const materials=new Map()
  bay?.traverse(o=>{
    if(!o.isMesh||!o.material.isMeshStandardMaterial)return
    for(let q=o;q&&q!==bay;q=q.parent){
      if(['120 · Empty spool','120 supply roll','120 backing paper','Wound leader'].includes(q.name))return
    }
    const m=o.material
    if(!materials.has(m)){
      const isolated=m.clone()
      isolated.userData.c3Recess=true
      isolated.onBeforeCompile=m.onBeforeCompile
      isolated.customProgramCacheKey=m.customProgramCacheKey
      materials.set(m,isolated)
    }
    o.material=materials.get(m)
  })
  return {
    begin(){
      if(!gate)return
      transform.value.copy(gate.matrixWorld).invert()
      let angle=door?.rotation.x??Math.PI
      if(!door?.visible)angle=Math.PI
      const amount=T.MathUtils.smoothstep(angle,.004,1.65)
      opening.value.set(gate.visible&&bay.visible?amount:-1,angle)
    },
    attach(s){
      s.uniforms.c3ToWell=transform
      s.uniforms.c3BackOpen=opening
      s.fragmentShader=s.fragmentShader
        .replace('#include <lights_fragment_begin>',`
            openWellC3(-vViewPosition,normal,isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition),roughnessFactor);
            #include <lights_fragment_begin>`)
        .replace('#include <lights_fragment_end>',`
            #include <lights_fragment_end>
            reflectedLight.indirectDiffuse*=c3Ambient.x;
            reflectedLight.indirectSpecular*=c3Ambient.y;`)
    }
  }
}
