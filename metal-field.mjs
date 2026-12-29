// Tool marks, coating grain and surface statistics in local millimetres. Below one pixel
// a patch still spreads reflected light. Store the two slopes and their
// second moment so that mip filtering preserves that angular spread.
import * as T from 'three'
import {directionalCut} from './cut-finish.mjs'

const cache=new Map()
const n=512
// The isotropic finishes start from the same four filtered octave bands.
// Keep their exact Float32 samples within a build, not a new noise field
// per material. Final moments and fold/fibre combinations remain separate.
let commonBands
function field(kind){
  if(cache.has(kind))return cache.get(kind)
  const drawn=kind==='cut'
  let seed=drawn?0xf1bb551:0x2d447b
  const noise=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)-.5
  const shared=!drawn&&commonBands
  const base=shared?shared.base:new Float32Array(n*n)
  if(!shared)for(let i=0;i<base.length;i++)base[i]=noise()
  function scale(a){
    let s=0,q=0
    for(let i=0;i<a.length;i++){const v=a[i];s+=v;q+=v*v}
    s/=a.length
    const gain=1/Math.sqrt(q/a.length-s*s)
    for(let i=0;i<a.length;i++)a[i]=(a[i]-s)*gain
    return a
  }
  function box(a,r,vertical){
    if(!r)return a
    const b=new Float32Array(a.length)
    const step=vertical?n:1,mask=n-1
    for(let j=0;j<n;j++){
      const off=vertical?j:j*n
      let q=0
      for(let k=-r;k<=r;k++)q+=a[off+(k&mask)*step]
      for(let i=0;i<n;i++){
        b[off+i*step]=q
        q+=a[off+((i+r+1)&mask)*step]-a[off+((i-r)&mask)*step]
      }
    }
    return b
  }
  const band=(x,y)=>{
    let a=base
    for(let k=0;k<2;k++)a=box(box(a,x,false),y,true)
    return scale(a)
  }
  const fine=shared?shared.fine:drawn?band(4,0):band(1,1)
  const body=shared?shared.body:drawn?band(13,1):band(2,2)
  const broad=shared?shared.broad:drawn?band(51,2):band(6,6)
  const low=shared?shared.low:drawn?band(92,5):band(17,17)
  if(!drawn&&!shared)commonBands={base,fine,body,broad,low}
  const fibres=kind==='fibre'?band(1,5):null
  const h=new Float32Array(n*n)
  for(let i=0;i<h.length;i++){
    const t=fine[i]*.42+body[i]*.52+broad[i]*.35+low[i]*.23
    if(kind==='wrinkle'){
      // Partially coalesced rivulets. Bound the height of the peaks;
      // valleys retain the small, round-edged pits of the base coat.
      const a=body[i]*.65+low[i]*.25+broad[i]*.59
      const b=broad[i]*.69+fine[i]*.37
      const vein=1/(1+6.3*a*a)
      h[i]=.53*t+.186*base[i]+.94*vein-.133*b*b
    }else if(fibres){
      h[i]=fine[i]*.44+fibres[i]*.798+body[i]*.31+low[i]*.192
    }else if(kind==='cloth'){
      // A weak cross grain under the folded outer skin.
      const u=i%512,v=i>>9
      const wave=(u+.74*broad[i])*Math.PI*.25
      const weft=(v+.881*low[i])*Math.PI*.25
      h[i]=.63*t+.233*Math.sin(wave)*Math.sin(weft)+.357*base[i]-.108*t*t
    }else h[i]=drawn?t:t-.055*t*t+.188*base[i]
  }
  scale(h)
  const x=new Float32Array(n*n),y=new Float32Array(n*n)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const k=j*n+i
    x[k]=h[j*n+(i+1&511)]-h[j*n+(i-1&511)]
    y[k]=h[(k+n)&(n*n-1)]-h[(k-n)&(n*n-1)]
  }
  scale(x);scale(y)
  const samples=new Uint8ClampedArray(n*n*4)
  for(let i=0;i<h.length;i++){
    const a=x[i]*(drawn?.128:1),b=y[i]*(fibres?.62:1),j=i*4
    samples[j]=128+33*a
    samples[j+1]=128+33*b
    samples[j+2]=128+32*h[i]
    samples[j+3]=15*(a*a+b*b)
  }
  const t=new T.DataTexture(new Uint8Array(samples.buffer),n,n,T.RGBAFormat,T.UnsignedByteType)
  t.name=kind+' · slope moments'
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter
  t.magFilter=T.LinearFilter;t.anisotropy=4
  t.needsUpdate=true
  cache.set(kind,t)
  if(cache.has('satin')&&cache.has('wrinkle')&&cache.has('fibre')&&cache.has('cloth'))commonBands=null
  return t
}


// Scale of the microstructure field, rms slope, roughness scatter,
// and (for oriented finishes) along/across GGX aspect parameter.
const surfaces={
  chrome: [10.78,.0056,.0064],
  grain:  [16.64,.0172,.0164],
  cast:   [16.86,.0467,.0321],
  contact:[13.22,.0121,.0133],
  etched: [10.13,.0108,.0123],
  brushed:[32.47,.0307,.0268,.587],
  turned: [13.54,.0178,.0152,.618],
  groove: [8.68,.0097,.0109,.514],
  blade: [7.41,.0083,.021,.812],
  frost: [17.4,.041,.032],
  polishedEnamel:[11.8,.0058,.0091],
  enamel:[19.71,.0146,.0197],
  wrinkle:[21.43,.16,.052,0,'wrinkle'],
  pleats:[17.42,.096,.064,0,'cloth'],
  paper:[13.36,.038,.029,0,'fibre'],
  emulsion:[9.95,.0096,.0119]
}
export const surfaceMode=mode=>Object.hasOwn(surfaces,mode)
// The shader text for these finishes is identical. Their different
// physical values live on each material's c3Finish and c3Surface uniforms.
const planar=new Set(['chrome','grain','cast','contact','etched','enamel','frost'])
export const surfaceProgram=mode=>planar.has(mode)?'planar':mode

const plane=`
  // Normal-weighted projections on the original stock. Derive sampling
  // footprints before choosing a chart, so fillets never see spurious
  // gradients from a neighbour's choice of axes.
  vec3 f2=localN*localN;
  vec3 weights=f2*f2;
  weights=normalize(weights*weights);
  vec3 tilt=vec3(0.);
  float grain=0.,varC3=0.;
  vec4 v;
  if(weights.x>.001){
    v=facetC3(c3Point.zy+vec2(5.4,2.3),dx.zy,dy.zy);
    tilt.zy+=weights.x*v.xy;grain+=weights.x*v.z;varC3+=weights.x*weights.x*v.w;
  }
  if(weights.y>.001){
    v=facetC3(c3Point.xz+vec2(1.3,-8.01),dx.xz,dy.xz);
    tilt.xz+=weights.y*v.xy;grain+=weights.y*v.z;varC3+=weights.y*weights.y*v.w;
  }
  if(weights.z>.001){
    v=facetC3(c3Point.xy,dx.xy,dy.xy);
    tilt.xy+=weights.z*v.xy;grain+=weights.z*v.z;varC3+=weights.z*weights.z*v.w;
  }
`
const straight=`
  vec4 ct=facetC3(c3Point.xy,dx.xy,dy.xy);
  vec3 tilt=vec3(ct.xy,0.);
  float grain=ct.z,varC3=ct.w;
`
const lathe=`
  float r=length(c3Point.xy);
  vec2 dir=c3Point.xy/max(.00001,r);
  vec2 tangent=vec2(-dir.y,dir.x);
  vec2 position=vec2(dot(c3Point.xy,vec2(.53,.27)),r);
  vec2 radialX=vec2(dot(dx.xy,tangent),dot(dx.xy,dir));
  vec2 radialY=vec2(dot(dy.xy,tangent),dot(dy.xy,dir));
  vec4 disk=facetC3(position,radialX,radialY);
  vec4 edge=facetC3(vec2(position.x,c3Point.z),vec2(radialX.x,dx.z),vec2(radialY.x,dy.z));
  // A radial pass across the face and an axial pass down the barrel.
  // Blend across the shoulder. Never flatten a cylindrical cut at r=const.
  vec2 a=normalize(vec2(abs(localN.z),length(localN.xy)));
  vec4 ct=disk*a.x+edge*a.y;
  vec3 tilt=vec3(ct.x*tangent+dir*(disk.y*a.x),edge.y*a.y);
  float grain=ct.z,varC3=dot(a*a,vec2(disk.w,edge.w));
`
const surface=`
  uniform sampler2D c3Surface;
  uniform vec3 c3Finish;
  vec4 facetC3(vec2 p,vec2 dx,vec2 dy){
    // The normal spread on wrinkle enamel is large even within a
    // single pixel. Combine four half-width footprints before taking
    // the second central moment of their slopes.
    #ifdef C3_STIPPLE
    vec2 u=p/c3Finish.x;
    vec2 a=.5*dx/c3Finish.x,b=.5*dy/c3Finish.x;
    vec2 t=.5*(a+b),h=.5*(a-b);
    vec4 m=.25*(textureGrad(c3Surface,u+t,a,b)+textureGrad(c3Surface,u-t,a,b)
                +textureGrad(c3Surface,u+h,a,b)+textureGrad(c3Surface,u-h,a,b));
    #else
    vec4 m=textureGrad(c3Surface,p/c3Finish.x,dx/c3Finish.x,dy/c3Finish.x);
    #endif
    vec2 s=(255.*m.rg-128.)/33.;
    return vec4(s,(255.*m.b-128.)/32.,max(0.,17.*m.a-dot(s,s)));
  }
`
export function applyFinish(shader,mode){
  const [width,slope,rough,aspect,seed]=surfaces[mode]
  const radial=mode==='turned'||mode==='groove'
  if(aspect)directionalCut(shader,radial,aspect)
  const sheet=mode==='paper'||mode==='pleats'||mode==='emulsion'
  if(mode==='groove'){
    shader.vertexShader='attribute float c3Polish; centroid varying float c3Land;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nc3Land=c3Polish;')
    shader.fragmentShader='centroid varying float c3Land;\n'+shader.fragmentShader
  }
  if(['wrinkle','pleats','groove','polishedEnamel'].includes(mode)){
    const body=T.ShaderChunk.lights_physical_fragment.replace('material.roughness += geometryRoughness;',`
      float w=pow2(pow2(material.roughness));
      material.roughness=sqrt(sqrt(w+${mode==='polishedEnamel'?'.0128':mode==='groove'?'.0075':mode==='wrinkle'?'.1':'.44'}*pow2(min(.89,geometryRoughness))));`)
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_physical_fragment>',body)
  }
  shader.uniforms.c3Surface={value:field(seed||(aspect?'cut':'satin'))}
  shader.uniforms.c3Finish={value:new T.Vector3(width,slope,rough)}
  shader.fragmentShader=(mode==='wrinkle'?'#define C3_STIPPLE\nuniform mat3 normalMatrix;\n':'')+surface+shader.fragmentShader
    .replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      vec3 localN=normalize(c3Face);
      vec3 dx=dFdx(c3Point),dy=dFdy(c3Point);
      ${radial?lathe:aspect||sheet?straight:plane}
      float base=clamp(roughnessFactor+c3Finish.z*grain,.08,.9);
      ${mode==='groove'?'base=mix(.525,base,c3Land);':''}
      ${mode==='blade'?'base=mix(.78,base,smoothstep(.67,.985,abs(localN.z)));':''}
      ${mode==='wrinkle'||mode==='pleats'?'base=clamp(roughnessFactor-c3Finish.z*grain,.153,.794);':''}
      float m2=varC3*c3Finish.y*c3Finish.y;
      roughnessFactor=sqrt(sqrt(base*base*base*base+${aspect?'.84':mode==='wrinkle'?'.78':mode==='pleats'?'1.06':'1.56'}*m2));
    `)
    .replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      #ifdef C3_STIPPLE
      normal=normalize(normalMatrix*localN)*faceDirection;
      vec3 along=tilt-localN*dot(localN,tilt);
      vec3 local=(normalMatrix*along)/max(.00001,length(normalMatrix*localN));
      normal=normalize(normal-c3Finish.y*local);
      #else
      vec3 du=dFdx(-vViewPosition),dv=dFdy(-vViewPosition);
      vec3 across=cross(dv,normal),along=cross(normal,du);
      float detC3=dot(du,across);
      vec3 local=across*dot(tilt,dx)+along*dot(tilt,dy);
      normal=normalize(normal-c3Finish.y*local*sign(detC3)/max(1.e-8,abs(detC3)));
      #endif
    `)
}

