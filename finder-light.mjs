// Irradiance on the open side of the ground glass. The six independently
// moving plates are evaluated in their own coordinates, using the same
// world transforms as the chassis. Positions are in mm. Integrate the
// studio environment over projected solid angle and the emitters over
// area. Only a change to the hood or the lighting needs a new integral.
import * as T from 'three'
import {diffuserShader} from './card-light.mjs'

const count=768,samples=48
const vertexShader=`
varying vec2 filmPoint;
void main(){
  filmPoint=(uv-.5)*54.;
  gl_Position=vec4(position.xy,0.,1.);
}`
const foldedHood=`
uniform sampler2D studio;
uniform mat3 orient;
uniform mat4 leaf[6],rim;
uniform float plateThickness[6];
uniform vec4 mask[6]; // half size, bore radius, transmission
uniform vec3 centre[C3_CARDS],rightAxis[C3_CARDS],upAxis[C3_CARDS],power[C3_CARDS];
uniform vec3 keyDirection,keyPower;
uniform float ambient;
vec3 origin[6],socket;
bool bar(vec3 v,float farT,vec3 lo,vec3 hi){
  vec3 t=(lo-socket)*v,u=(hi-socket)*v;
  vec3 a=min(t,u),b=max(t,u);
  return max(max(0.,a.x),max(a.y,a.z))<min(min(farT,b.x),min(b.y,b.z));
}
bool screenedBase(vec3 d,float farT){
  vec3 v=1./(mat3(rim)*d+vec3(1.e-9));
  return bar(v,farT, vec3(-35.,61.,26.21),vec3(35.,71.47,27.84))
      || bar(v,farT, vec3(-30.64,70.95,23.23),vec3(30.64,74.42,27.49))
      || bar(v,farT, vec3(-37.,60.57,-42.91),vec3(37.,71.48,-41.75))
      || bar(v,farT, vec3(-30.,69.99,-41.84),vec3(30.,72.49,-39.95))
      || bar(v,farT, vec3(-38.27,60.66,-43.47),vec3(-36.56,71.42,27.78))
      || bar(v,farT, vec3(36.56,60.66,-43.47),vec3(38.27,71.42,27.78))
      || bar(v,farT, vec3(-36.72,64.08,-39.83),vec3(-32.84,70.53,20.24))
      || bar(v,farT, vec3(32.84,64.08,-39.83),vec3(36.72,70.53,20.24))
      || bar(v,farT, vec3(-32.39,68.61,-38.41),vec3(-31.14,69.58,22.38))
      || bar(v,farT, vec3(31.14,70.22,-38.41),vec3(32.39,71.16,22.38));
}

float transmittance(vec3 dir,float end,float cone){
  if(screenedBase(dir,end))return 0.;
  float gain=1.;
  for(int k=0;k<6;k++){
    vec3 v=mat3(leaf[k])*dir;
    float t=-origin[k].z/v.z;
    if(t<=0.||t>=end||abs(v.z)<.00001)continue;
    vec2 p=origin[k].xy+t*v.xy;
    vec2 depth=abs(v.xy/v.z)*plateThickness[k];
    vec2 a=abs(p)-mask[k].xy-depth;
    float edge=max(a.x,a.y);
    // Integrate the angular footprint of each quadrature cell at the
    // shadow boundary so that the sharp flange does not pop in motion.
    float blur=max(.19,cone*t);
    float coverage=1.-smoothstep(-blur,blur,edge);
    if(coverage<.0001)continue;
    if(k==0||k==1){
      vec2 q=abs(p+vec2(0.,k==0?2.702:-7.29))+depth;
      float cut=max(q.x,q.y)-mask[k].z;
      coverage*=smoothstep(-blur,blur,cut);
    }else if(k==5){
      float aperture=1.-smoothstep(-blur,blur,length(p+vec2(0.,3.04))-mask[k].z);
      coverage*=1.-mask[k].w*aperture;
    }
    gain*=1.-coverage;
    if(gain<.0001)return 0.;
  }
  // Fresnel losses on the upper, polished face. The lower frosted
  // surface and the folding mirror are applied once at reception.
  float c=1.-max(0.,dir.z);
  return gain*(.958-.958*c*c*c*c*c);
}
void inFrameC3(vec3 G){
  socket=(rim*vec4(G,1.)).xyz;
  for(int i=0;i<6;i++)origin[i]=(leaf[i]*vec4(G,1.)).xyz;
}`
const fragmentShader=`
#include <common>
#include <cube_uv_reflection_fragment>
${diffuserShader}
${foldedHood}
varying vec2 filmPoint;
uniform sampler2D hemisphere;
void main(){
  vec3 G=vec3(filmPoint,0.);
  inFrameC3(G);
  vec3 env=vec3(0.);
  for(int i=0;i<${count};i++){
    vec3 d=texelFetch(hemisphere,ivec2(i,0),0).xyz;
    float f=transmittance(d,1.e5,.036);
    if(f>.0001)env+=f*textureCubeUV(studio,orient*d,.185).rgb;
  }
  vec3 sum=env*(ambient/${count}.);
  if(keyDirection.z>0.)sum+=keyPower*(keyDirection.z/PI)*transmittance(keyDirection,1.e5,.027);
  for(int j=0;j<C3_CARDS;j++){
    vec3 L=centre[j]-G,U=rightAxis[j],V=upAxis[j];
    float area=dot(cross(U,V),L);
    if(area<=0.||L.z+abs(U.z)+abs(V.z)<=0.)continue;
    vec2 radius=vec2(length(U),length(V));
    float term=0.;
    for(int i=0;i<${samples};i++){
      vec2 q=(vec2(i%6,i/6)+.5)/vec2(3.,4.)-1.;
      vec3 p=L+U*q.x+V*q.y;
      if(p.z<=0.)continue;
      float sq=dot(p,p);
      float len=sqrt(sq);
      float f=transmittance(p/len,len,clamp(.125*sqrt(radius.x*radius.y)/len,.008,.08));
      term+=f*p.z*diffuserC3(q*radius,radius)/(sq*sq);
    }
    sum+=power[j]*(term*4.*area/(PI*${samples}.));
  }
  gl_FragColor=vec4(sum,1.);
}
`

export function screenLighting(renderer,stage,glass){
  const find=n=>stage.getObjectByName(n)
  const panel=find('hood-front'),assembly=panel.parent,seat=assembly.position.clone()
  const side=s=>find('Hood - '+s).getObjectByName('Hood · side leaf')
  // Profile dimensions refer to the central sheet of each folded part.
  const sheets=[
    [panel,0,34,1.391,34.26,34.6,24.15,0],
    [find('Hood - rear'),0,25.18,0,29.6,24.53,5.95,0],
    ...['left','right'].map(name=>{
      const o=side(name),g=o.geometry
      if(!g.boundingBox)g.computeBoundingBox()
      const c=g.boundingBox.getCenter(new T.Vector3()),h=g.boundingBox.getSize(new T.Vector3()).multiplyScalar(.5)
      return [o,c.x,c.y,c.z,h.x+.31,h.y+.09,0,0]
    }),
    [find('Frame viewfinder lid'),0,23.25,.408,24.08,23.87,0,0],
    [find('Finder loupe'),0,-22.96,0,23.72,22.85,13.56,.889]
  ]
  const cards=[],source=stage.environment
  let key
  stage.traverseVisible(o=>{
    if(o.isRectAreaLight)cards.push(o)
    if(o.isDirectionalLight)key=o
  })
  const n=Math.max(1,cards.length),entries=()=>Array.from({length:n},()=>new T.Vector3())
  const centre=entries(),rightAxis=entries(),upAxis=entries(),power=entries()
  const mask=sheets.map(([,x,y,z,...limits])=>new T.Vector4(...limits))
  const leaf=sheets.map(()=>new T.Matrix4()),rim=new T.Matrix4()
  const plateThickness=new Float32Array([3.633,.393,.217,.217,.358,.747])
  const keyDirection=new T.Vector3(),keyPower=new T.Vector3()
  const inv=new T.Matrix4(),tmp=new T.Vector3(),turn=new T.Matrix4()
  const axis=new T.Matrix3(),rot=new T.Euler()
  const ambient={value:0}
  const directions=new Float32Array(count*4)
  for(let i=0;i<count;i++){
    const u=(i+.5)/count,t=i*2.3999632297,r=Math.sqrt(u)
    directions.set([r*Math.cos(t),r*Math.sin(t),Math.sqrt(1-u),1],i*4)
  }
  const hemisphere=new T.DataTexture(directions,count,1,T.RGBAFormat,T.FloatType)
  hemisphere.needsUpdate=true
  const hdr=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float')
  const field=new T.WebGLRenderTarget(26,26,{type:hdr?T.HalfFloatType:T.UnsignedByteType,
    minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false,depthBuffer:false})
  const uniforms={ambient}
  for(const [k,value] of Object.entries({mask,leaf,rim,plateThickness,centre,rightAxis,upAxis,power,keyDirection,keyPower,orient:axis,studio:source,hemisphere}))
    uniforms[k]={value}
  const {width,height}=source.image
  const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,
    defines:{C3_CARDS:n,ENVMAP_TYPE_CUBE_UV:'',CUBEUV_TEXEL_WIDTH:1/width,
      CUBEUV_TEXEL_HEIGHT:1/height,CUBEUV_MAX_MIP:(Math.log2(height)-2).toFixed(1)},
    blending:T.NoBlending,depthTest:false,depthWrite:false,toneMapped:false})
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material),camera=new T.Camera()
  quad.frustumCulled=false
  let old=''
  renderer.domElement.addEventListener('webglcontextrestored',()=>{
    uniforms.studio.value=stage.environment
    old=''
  })
  function update(){
    let x=panel
    while(x&&x.visible)x=x.parent
    const removed=!!x
    const clear=removed?1:T.MathUtils.smoothstep(Math.abs(panel.rotation.x+Math.PI/2)*60+
      seat.distanceTo(assembly.position)+Math.abs(assembly.rotation.x)*38,0,1.3)
    if(!clear)return 0
    const g=glass.matrixWorld
    inv.copy(g).invert()
    rot.copy(stage.environmentRotation)
    rot.x*=-1;rot.y*=-1;rot.z*=-1
    axis.setFromMatrix4(turn.makeRotationFromEuler(rot).multiply(g))
    rim.copy(assembly.matrixWorld).invert().multiply(g)
    if(removed)rim.elements[12]=1e7
    for(const [i,[o,x,y,z]] of sheets.entries()){
      const m=leaf[i]
      m.copy(o.matrixWorld).invert().multiply(g)
      m.elements[12]-=x;m.elements[13]-=y;m.elements[14]-=z
      if(removed)m.elements[12]=1e7
    }
    if(key){
      keyDirection.setFromMatrixPosition(key.matrixWorld).sub(tmp.setFromMatrixPosition(key.target.matrixWorld)).transformDirection(inv)
      keyPower.setFromColor(key.color).multiplyScalar(key.visible?key.intensity:0)
    }
    for(const [i,c] of cards.entries()){
      turn.multiplyMatrices(inv,c.matrixWorld)
      centre[i].setFromMatrixPosition(turn)
      rightAxis[i].setFromMatrixColumn(turn,0).multiplyScalar(c.width*.5)
      upAxis[i].setFromMatrixColumn(turn,1).multiplyScalar(c.height*.5)
      power[i].setFromColor(c.color).multiplyScalar(c.visible?c.intensity:0)
    }
    ambient.value=stage.environmentIntensity
    const signature=[ambient.value,...axis.elements,...leaf.flatMap(m=>m.elements),
      ...[...centre,...rightAxis,...upAxis,...power,keyDirection,keyPower].flatMap(v=>v.toArray())].join(',')
    if(signature!==old){
      const target=renderer.getRenderTarget()
      try{
        renderer.setRenderTarget(field)
        renderer.render(quad,camera)
        old=signature
      }finally{renderer.setRenderTarget(target)}
    }
    return clear
  }
  const room={value:null},incident={value:new T.Vector2()},eye={value:new T.Vector3()}
  function expose(observer,clear,depth){
    incident.value.set(clear,depth)
    room.value=clear?field.texture:null
    eye.value.setFromMatrixPosition(observer.matrixWorld).applyMatrix4(inv)
  }
  // The direct and magnified views use identical surface scattering.
  // Only the rays that reach the glass are different.
  function attach(mesh,loupe){
    const mat=mesh.material,old=mat.onBeforeCompile,cache=mat.customProgramCacheKey()
    mat.customProgramCacheKey=()=>cache+'-ground-glass'
    mat.onBeforeCompile=(shader,r)=>{
      old.call(mat,shader,r)
      Object.assign(shader.uniforms,uniforms,{glassEye:eye,glassRoom:room,glassIncident:incident})
      const env=loupe?'':Object.entries(material.defines).filter(([k])=>k!=='C3_CARDS')
        .map(([k,x])=>'#define '+k+' '+x).join('\n')+'\n#include <cube_uv_reflection_fragment>\n'+diffuserShader
      const optical='\n#define C3_CARDS '+n+'\n'+env+'\n'+foldedHood+frost
      if(loupe){
        shader.fragmentShader=shader.fragmentShader
          .replace('vec3 throughLoupe(){',optical+'\nvec3 throughLoupe(){')
          .replace('return spec+through*image*vec3','return spec+through*matteC3(uv,-normalize(d),image)*vec3')
      }else{
        shader.fragmentShader=shader.fragmentShader.replace('void main() {',optical+'\nvoid main() {')
          .replace('#include <opaque_fragment>',`
            vec3 fromGlass=normalize(glassEye-vec3((vMapUv-.5)*54.,0.));
            outgoingLight=matteC3(vMapUv,fromGlass,outgoingLight);
            #include <opaque_fragment>`)
      }
    }
    mat.needsUpdate=true
  }
  return {field,update,attach,expose}
}

const frost=`
uniform vec3 glassEye;
uniform vec2 glassIncident;
uniform sampler2D glassRoom;

// Small-scale variation in scattering, fixed in glass coordinates.
// Integrate over the pixel footprint while moving away from the screen.
float grainC3(vec2 mm){
  vec3 p=fract(vec3(mm.xyx)*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float grindC3(vec2 p,float size){
  vec2 a=floor(p),b=fract(p);
  b=b*b*(3.-2.*b);
  return (mix(mix(grainC3(a),grainC3(a+vec2(1,0)),b.x),
    mix(grainC3(a+vec2(0,1)),grainC3(a+1.),b.x),b.y)-.5)*(1.-smoothstep(.38,1.13,size));
}
vec3 skyC3(vec3 G,vec3 d){
  vec3 value=textureCubeUV(studio,orient*d,.207).rgb*ambient;
  for(int j=0;j<C3_CARDS;j++){
    vec3 U=rightAxis[j],V=upAxis[j],L=centre[j]-G;
    vec3 normal=cross(U,V);
    float a=dot(normal,d),s=dot(normal,L);
    if(a<=.00001||s<=0.)continue;
    vec3 q=d*(s/a)-L;
    vec2 r=vec2(length(U),length(V));
    vec2 xy=vec2(dot(q,U),dot(q,V))/r;
    value+=power[j]*diffuserC3(xy,r);
  }
  return value;
}
vec3 matteC3(vec2 uv,vec3 observer,vec3 scene){
  vec3 G=vec3((uv-.5)*54.,0.);
  float mm=max(length(dFdx(G.xy)),length(dFdy(G.xy)));
  float grain=.244*grindC3(G.xy*22.,mm*22.)+.094*grindC3(G.xy*9.3,mm*9.3);
  float x=1.-clamp(observer.z,0.,1.);
  float F=.042+.958*x*x*x*x*x;
  vec3 axis=normalize(vec3(G.xy,max(65.,glassIncident.y)));
  float forward=pow(max(dot(axis,observer),0.),6.);
  vec3 diffuse=scene*(.25+.59*forward)*vec3(.972,.988,.957);
  if(glassIncident.x<=0.)return diffuse*(1.+grain);
  vec3 room=texture2D(glassRoom,uv).rgb*glassIncident.x;
  inFrameC3(G);
  vec3 specRay=vec3(-observer.xy,observer.z);
  float visible=transmittance(specRay,1.e5,.061);
  vec3 spec=visible*F*skyC3(G,specRay);
  // Image spread in a ground screen and a weak veil of incident light.
  // The reflected studio only appears through the open part of the hood.
  return (diffuse+.147*room)*(1.+grain)*(1.-F)+spec;
}
`
