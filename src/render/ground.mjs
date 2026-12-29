// Ground contact in world millimetres. The low points of the two fluted
// focus wheels are at -72.55 and the rear shoulders are at -72.53.
// Project the complete pose once, re-use its irradiance from any orbit.
import * as T from 'three'
import {tableReflection} from './table-reflection.mjs'
const table=-72.557,centre=14,extent=428,range=360
const screenVert=`
varying vec2 st;
void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}
`

// Min and max heights in a single draw, using MAX for both channels.
// Square root companding puts the most depth precision at the table.
// Unlike a single top-down depth map this retains gaps below overhangs.
function envelope(){
 return new T.ShaderMaterial({
   side:T.DoubleSide,forceSinglePass:true,transparent:true,blending:T.CustomBlending,
   blendEquation:T.MaxEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,
   depthTest:false,depthWrite:false,toneMapped:false,
   vertexShader:`varying float altitude;
    void main(){
      vec4 p=vec4(position,1.);
      #ifdef USE_INSTANCING
        p=instanceMatrix*p;
      #endif
      p=modelMatrix*p;
      altitude=(p.y+${-table})/${range}.;
      gl_Position=projectionMatrix*viewMatrix*p;
    }`,
   fragmentShader:`varying float altitude;
     void main(){
       float h=sqrt(clamp(altitude,0.,1.));
       gl_FragColor=vec4(1.-h,h,0.,1.);
     }`
 })
}

// Directions along the table, with an analytic integral in elevation.
// The angular interval [low, high] seen from the sample occludes a
// fraction sin²(high)-sin²(low) of a cosine-weighted meridian.
function irradiance(source,fast){
 const count=fast?10:26,steps=fast?11:17
 return new T.ShaderMaterial({
   uniforms:{bounds:{value:source}},depthTest:false,depthWrite:false,
   toneMapped:false,vertexShader:screenVert,fragmentShader:`
    varying vec2 st;
    uniform sampler2D bounds;
    const float span=${extent}.;
    const float height=${range}.;
    const int samples=${count};
    const float stepAngle=6.28318530718/float(samples);
    float random(vec2 a){return fract(52.982*.999973*fract(dot(a,vec2(.06711056,.00583715))));}
    void main(){
      // Decorrelate adjacent cells in world space. The sample pattern
      // remains fixed on the table throughout camera or light motion.
      float first=stepAngle*random(gl_FragCoord.xy);
      vec2 v=vec2(cos(first),sin(first));
      mat2 rotation=mat2(cos(stepAngle),sin(stepAngle),-sin(stepAngle),cos(stepAngle));
      float jitter=random(gl_FragCoord.yx+27.18);
      vec2 sum=vec2(0.);
      for(int i=0;i<samples;i++){
        vec2 slope=vec2(1.e5,0.);
        float d=${fast?'.46+.49*jitter':'.229+.263*jitter'};
        for(int j=0;j<${steps};j++){
          vec2 raw=texture2D(bounds,st+v*(d/span)).rg;
          vec2 h=vec2(raw.g+raw.r>0.?1.-raw.r:16.,raw.g);
          // Each logarithmic tap covers half a radial step on each side.
          vec2 interval=(height/d)*h*h*${fast?'vec2(.758,1.318)':'vec2(.833,1.2)'};
          slope=vec2(min(slope.x,interval.x),max(slope.y,interval.y));
          d=${fast?'d*1.738+.574':'d*1.441+.238'};
        }
        vec2 sin2=1.-1./(1.+slope*slope);
        float visible=max(0.,sin2.y-sin2.x);
        // Main card above the front left quarter of the table.
        float lobe=dot(v,vec2(-.818,.575));
        float card=.493+1.132*pow(max(0.,lobe),2.)+.453*lobe;
        sum+=visible*vec2(1.,card);
        v=rotation*v;
        jitter=fract(jitter+.618034);
      }
      sum/=float(samples);
      gl_FragColor=vec4(sum.x,min(1.,sum.y/.776),0.,1.);
    }`
 })
}

function smooth(source){
 return new T.ShaderMaterial({
   uniforms:{raw:{value:source},axis:{value:new T.Vector2()}},
   toneMapped:false,depthTest:false,depthWrite:false,vertexShader:screenVert,
   fragmentShader:`varying vec2 st;
     uniform sampler2D raw;
     uniform vec2 axis;
     void main(){
       vec2 centre=texture2D(raw,st).rg;
       vec2 value=centre;
       float total=1.;
       for(int i=-5;i<=5;i++){
         if(i==0)continue;
         float f=float(i);
         vec2 tap=texture2D(raw,st+axis*f).rg;
         float delta=abs(centre.r-tap.r);
         float weight=exp(-.095*f*f-27.*delta*delta);
         value+=tap*weight;total+=weight;
       }
       gl_FragColor=vec4(value/total,0.,1.);
     }`
 })
}

export function makeGround(renderer,scene){
 const target=(size,nearest=false)=>new T.WebGLRenderTarget(size,size,{
   minFilter:nearest?T.NearestFilter:T.LinearFilter,magFilter:nearest?T.NearestFilter:T.LinearFilter,
   depthBuffer:false,stencilBuffer:false
 })
 const limits=target(1072,true),fast=target(256),full=target(640),small=target(256),large=target(640)
 const mat=new T.ShaderMaterial({
   transparent:true,depthWrite:false,toneMapped:true,
   uniforms:{density:{value:1},shadowField:{value:full.texture},strength:{value:0}},
   vertexShader:`varying vec2 st;varying vec3 tablePoint;
     void main(){st=vec2(uv.x,1.-uv.y);tablePoint=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 st;
     uniform float density,strength,sheen,focal;
     varying vec3 tablePoint;
     uniform mat4 projectFloor;
     uniform sampler2D nearFloor,farFloor;
     uniform sampler2D shadowField;
     // Cubic reconstruction of each of the two adjacent pyramid levels
     // suppresses the moving square footprint of a blurred metal glint.
     vec4 spline(sampler2D src,vec2 st,int level){
       vec2 dims=vec2(textureSize(src,level)),q=st*dims-.5;
       vec2 t=fract(q),a=1.-t,lo=a*a*a/6.,hi=t*t*t/6.;
       vec2 f=hi+1./6.+t*(.5+t*(.5-t*.5));
       vec2 near=(floor(q)+.5-lo/(1.-f))/dims;
       vec2 far=(floor(q)+1.5+hi/f)/dims;
       float l=float(level);
       return mix(mix(textureLod(src,near,l),textureLod(src,vec2(far.x,near.y),l),f.x),
                  mix(textureLod(src,vec2(near.x,far.y),l),textureLod(src,far,l),f.x),f.y);
     }
     vec4 frosted(sampler2D src,vec2 st,float level){
       float lod=clamp(level,0.,6.9);
       int i=int(lod);
       return mix(spline(src,st,i),spline(src,st,i+1),fract(lod));
     }
     void main(){
       vec2 energy=texture2D(shadowField,st).rg;
       float occluded=mix(energy.x,energy.y,.504);
       vec2 edge=abs(st-.5);
       float fade=1.-smoothstep(.377,.5,max(edge.x,edge.y));
       // Adapt linear irradiance to the studio sweep below the canvas.
       // Keep the darkest edge at the contact itself.
       float gamma=density*mix(.761,1.259,smoothstep(.681,.997,occluded));
       float alpha=(1.-pow(max(.003,1.-occluded),gamma))*fade*strength;
       if(sheen<.001){gl_FragColor=vec4(0.,0.,0.,alpha);return;}
       vec3 eye=normalize(cameraPosition-tablePoint);
       float cosine=max(.001,eye.y);
       vec4 uvw=projectFloor*vec4(tablePoint,1.);
       vec2 coord=.5+.5*uvw.xy/uvw.w;
       // Convert the specular cone at each height to a footprint in
       // texels of the reflected eye. The outer band spreads much faster.
       float lod=log2(max(.148,.083*focal/(max(uvw.w,1.)*max(cosine,.13))));
       vec4 image=frosted(nearFloor,coord,lod+.878)+frosted(farFloor,coord,lod+3.657);
       float spec=.034+.966*pow(1.-min(cosine,1.),5.);
       float weight=sheen*fade*min(.286,spec*.478)*min(1.,image.a);
       float opacity=weight+alpha*(1.-weight);
       gl_FragColor=vec4(image.rgb/max(.002,image.a),opacity);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
       gl_FragColor.rgb*=weight/max(.001,opacity);
     }`
 })
 const plane=new T.Mesh(new T.PlaneGeometry(extent,extent),mat)
 plane.position.set(0,table,centre)
 plane.rotation.x=-Math.PI/2
 plane.name='Studio · projected ground'
 scene.add(plane)
 const mirror=tableReflection(renderer,scene,plane)
 Object.assign(mat.uniforms,mirror.uniforms)
 const profile=new T.OrthographicCamera(-extent/2,extent/2,extent/2,-extent/2,1,range+40)
 profile.position.set(0,table-20,centre);profile.up.set(0,0,1);profile.lookAt(0,table,centre)
 const flat=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const fastPass=irradiance(limits.texture,true),fullPass=irradiance(limits.texture,false)
 const vertex=envelope(),filter=smooth(full.texture)
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),filter)
 quad.frustumCulled=false
 const eye=new T.Vector3(),frustum=new T.Frustum(),vp=new T.Matrix4()
 let last=null
 renderer.domElement.addEventListener('webglcontextrestored',()=>{last=null})
 function update(cam,key,motion){
   if(!plane.visible)return
   mat.uniforms.strength.value=0
   if(scene.userData.opticalBench||eye.setFromMatrixPosition(cam.matrixWorld).y<=table)return
   frustum.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
   if(!frustum.intersectsObject(plane))return
   mat.uniforms.strength.value=1
   if(key!=null&&last===key)return
   const transient=key==null&&motion
   const field=transient?fast:full,temp=transient?small:large
   const active=renderer.getRenderTarget(),background=scene.background,old=scene.overrideMaterial,
     shadows=renderer.shadowMap.enabled,alpha=renderer.getClearAlpha(),colour=renderer.getClearColor(new T.Color())
   const hidden=[]
   try{
     renderer.shadowMap.enabled=false
     scene.background=null
     scene.traverseVisible(o=>{
       if(!o.isMesh)return
       const m=o.material
       if(o===plane||m.transparent||m.transmission>0||m.alphaTest>0){
         hidden.push(o)
       }
     })
     for(const p of hidden)p.visible=false
     scene.overrideMaterial=vertex
     renderer.setClearColor(0,0)
     renderer.setRenderTarget(limits)
     renderer.render(scene,profile)
     quad.material=transient?fastPass:fullPass
     renderer.setRenderTarget(field)
     renderer.render(quad,flat)
     quad.material=filter
     filter.uniforms.raw.value=field.texture
     filter.uniforms.axis.value.set(1/field.width,0)
     renderer.setRenderTarget(temp)
     renderer.render(quad,flat)
     filter.uniforms.raw.value=temp.texture
     filter.uniforms.axis.value.set(0,1/field.height)
     renderer.setRenderTarget(field)
     renderer.render(quad,flat)
     mat.uniforms.shadowField.value=field.texture
     last=key??null
   }finally{
     scene.background=background
     scene.overrideMaterial=old
     renderer.shadowMap.enabled=shadows
     renderer.setClearColor(colour,alpha)
     renderer.setRenderTarget(active)
     for(const o of hidden)o.visible=true
   }
 }
 return {plane,update,reflect:mirror.render,get irradiance(){return mat.uniforms.shadowField.value===full.texture?full:fast}}
}
