// The die is completely geometric. This field resolves the finer tooth
// within each ridge. Its heights are shared by WebGL and glTF export.
import * as T from 'three'

let slopes
export function paintLeatherGrain(ctx,w,h){
  let n=1409
  const next=()=>((n=n*48271%2147483647)/2147483647-.5)
  const profile=new Float32Array(w*h)
  function layer(size,amplitude){
    const src=Float32Array.from({length:size*size},next)
    const f=x=>x*x*(3-2*x)
    for(let y=0;y<h;y++){
      const j=y*size/h,J=Math.floor(j),v=f(j-J),a=J*size,b=((J+1)%size)*size
      for(let x=0;x<w;x++){
        const i=x*size/w,I=Math.floor(i),N=(I+1)%size,u=f(i-I)
        const p=src[a+I]+u*(src[a+N]-src[a+I])
        const q=src[b+I]+u*(src[b+N]-src[b+I])
        profile[y*w+x]+=(p+(q-p)*v)*amplitude
      }
    }
  }
  layer(19,.23);layer(56,.38);layer(133,.57);layer(248,.62);layer(w,.306)
  // Scattered shallow pores, with a burnished perimeter. Evaluate the
  // profile in material space, never in camera coordinates.
  for(let k=0;k<3800;k++){
    const px=(.5+next())*w,py=(.5+next())*h
    const a=1.04+next()*.81,b=1.14+next()*.872,shear=next()*.57
    const depth=.874+.538*next()
    for(let j=Math.floor(py)-3;j<=Math.ceil(py)+3;j++)for(let i=Math.floor(px)-3;i<=Math.ceil(px)+3;i++){
      const x=(i-px+shear*(j-py))/a,y=(j-py)/b
      const t=x*x+y*y
      const ix=(j+h)%h*w+(i+w)%w
      profile[ix]+=depth*(.24*Math.exp(-.32*t)-1.31*Math.exp(-1.17*t))
    }
  }
  const im=ctx.createImageData(w,h)
  const d=new Uint8ClampedArray(w*h*4)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const p=j*w+i,k=p*4
    im.data[k]=im.data[k+1]=im.data[k+2]=141+profile[p]*69
    im.data[k+3]=255
    const a=2.92*(profile[j*w+(i+1)%w]-profile[j*w+(i-1+w)%w])
    const b=2.92*(profile[(j+1)%h*w+i]-profile[(j-1+h)%h*w+i])
    d[k]=128+29*a;d[k+1]=128-29*b
    d[k+2]=im.data[k];d[k+3]=13*(a*a+b*b)
  }
  ctx.putImageData(im,0,0)
  slopes=new T.DataTexture(new Uint8Array(d.buffer),w,h,T.RGBAFormat,T.UnsignedByteType)
  slopes.name='Hide · fibre slopes'
  slopes.wrapS=slopes.wrapT=T.RepeatWrapping
  slopes.flipY=true
  slopes.generateMipmaps=true;slopes.minFilter=T.LinearMipmapLinearFilter
  slopes.anisotropy=4
  slopes.needsUpdate=true
}

export function pressFinish(mat,w,h){
  // Polished high points and more diffuse valleys. c3Crest is a
  // millimetre-derived vertex attribute made before bending or rolling.
  // Thin triangles often cover just part of a multisampled pixel.
  // Blend towards its covered samples for the crest and normal, keeping
  // the pixel-centre attribute for the continuous spatial derivatives.
  mat.customProgramCacheKey=()=> 'pressed-hide-1'
  mat.onBeforeCompile=s=>{
    s.uniforms.c3Pores={value:slopes}
    s.uniforms.c3Size={value:new T.Vector2(w,h)}
    s.vertexShader='attribute float c3Crest; varying vec3 c3Die; centroid varying vec4 c3Sample; uniform vec2 c3Size;\n'+s.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nc3Die=vec3(uv*c3Size,c3Crest);')
    s.vertexShader=s.vertexShader.replace('#include <normal_vertex>','#include <normal_vertex>\nc3Sample=vec4(vNormal,c3Crest);')
    // Base Three geometry roughness is a linear offset. Combine
    // independent microfacet slopes in variance space on deep relief.
    const brdf=T.ShaderChunk.lights_physical_fragment.replace(
      'material.roughness += geometryRoughness;',`
      float broadening=.025*geometryRoughness*geometryRoughness+.025*min(.26,disk)+fineVariance;
      material.roughness=sqrt(sqrt(pow2(pow2(material.roughness))+broadening));`)
    s.fragmentShader='uniform sampler2D c3Pores; varying vec3 c3Die; centroid varying vec4 c3Sample;\n'+s.fragmentShader
      .replace('#include <roughnessmap_fragment>',`
        vec4 detail=texture2D(c3Pores,c3Die.xy/vec2(14.43,14.03));
        vec2 stepX=dFdx(c3Die.xy),stepY=dFdy(c3Die.xy);
        float disk=dot(stepX,stepX)+dot(stepY,stepY);
        float weight=.786*smoothstep(.002,.055,disk);
        float crest=smoothstep(.12,.89,mix(c3Die.z,c3Sample.w,weight));
        vec2 slopes=(detail.rg*255.-128.)/29.;
        float grade=mix(.033,.021,crest);
        float fineVariance=1.36*grade*grade*max(0.,19.6154*detail.a-dot(slopes,slopes));
        float roughnessFactor=mix(.474,.248,crest)+.136*(detail.b-.55);
      `)
      .replace('#include <normal_fragment_maps>',`
        normal=normalize(mix(normal,c3Sample.xyz,weight));
        vec3 pu=dFdx(-vViewPosition),pv=dFdy(-vViewPosition);
        vec3 dU=cross(pv,normal),dV=cross(normal,pu);
        float delta=dot(pu,dU);
        vec3 dv=dU*dot(slopes,stepX)+dV*dot(slopes,stepY);
        normal=normalize(normal-dv*grade*sign(delta)/max(1.e-8,abs(delta)));
      `)
      .replace('#include <lights_physical_fragment>',brdf)
  }
  return mat
}

