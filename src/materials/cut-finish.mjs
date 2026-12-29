import * as T from 'three'

// A lathe or a draw plate leaves a preferred direction. Keep the tool
// attached to the original workpiece, never to its UV islands or the eye.
// The narrow axis of the slope distribution follows the tool path.
export function directionalCut(shader,turned,ratio){
  shader.uniforms.c3Ratio={value:ratio}
  shader.vertexShader='varying vec3 c3ToolDirection;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    c3ToolDirection=mat3(modelViewMatrix)*${turned?'vec3(-position.y,position.x,0.)':'vec3(1.,0.,0.)'};
  `)
  const begin=`
    #define C3_CUT
    varying vec3 c3ToolDirection;
    uniform float c3Ratio;
    vec3 c3Along,c3Across;
    float c3Aspect;
    // Reduce anisotropy smoothly at a pole and on unresolvable bevels.
    void c3Frame(vec3 N,float rough){
      vec3 t=c3ToolDirection-dot(c3ToolDirection,N)*N;
      float q=dot(t,t);
      c3Along=q>.000001?t*inversesqrt(q):normalize(cross(N,abs(N.z)<.88?vec3(0,0,1):vec3(0,1,0)));
      c3Across=cross(N,c3Along);
      c3Aspect=mix(1.,max(c3Ratio,rough*rough),smoothstep(.00007,.032,q));
    }
  `
  // Convolve the narrower PMREM lobe across the grooves. Integrate the
  // residual slope variance instead of displacing the highlight centre.
  const maps=T.ShaderChunk.lights_fragment_maps.replace(
    'radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );',`
      float c3Width=material.roughness*sqrt(c3Aspect);
      vec3 u=c3Across*(.68*material.roughness*material.roughness*sqrt(1./(c3Aspect*c3Aspect)-c3Aspect*c3Aspect));
      radiance+=.5*getIBLRadiance(geometryViewDir,geometryNormal,c3Width)
            +.25*(getIBLRadiance(geometryViewDir,normalize(geometryNormal+u),c3Width)
                 +getIBLRadiance(geometryViewDir,normalize(geometryNormal-u),c3Width));`)
  shader.fragmentShader=begin+shader.fragmentShader
    .replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nc3Frame(normal,material.roughness);')
    .replace('#include <lights_fragment_maps>',maps)
}

// The key light uses the full anisotropic Smith GGX equations from
// Three. alphaAlong * alphaAcross = roughness^4. Leave native materials
// alone, including the optics and light-well specular models.
export function machinedGGX(source){
  const head=source.indexOf('vec3 BRDF_GGX(')
  const start=source.indexOf('#ifdef USE_ANISOTROPY',head)
  const end=source.indexOf('#else',start)
  if(head<0||start<0||end<0)throw Error('Directional GGX block not found')
  const native=source.slice(start+'#ifdef USE_ANISOTROPY'.length,end)
  const cut=native.replaceAll('material.anisotropyT','c3Along').replaceAll('material.anisotropyB','c3Across')
    .replaceAll('material.alphaT, alpha,','c3Aspect * alpha, alpha / c3Aspect,')
  return source.slice(0,start).replaceAll('#ifdef USE_ANISOTROPY','#if defined(USE_ANISOTROPY) || defined(C3_CUT)')+
    '#ifdef C3_CUT\n'+cut+'\n#elif defined(USE_ANISOTROPY)\n'+native+source.slice(end)
}

// Project the two microfacet slopes into reflected directions. If T
// follows a groove, the differential of reflect(-V,N) wrt slope T is
// 2 * (dot(N,V)*T + dot(T,V)*N). Stretch about the mirror ray in this
// oblique basis, before integrating the area light. The central ray and
// determinant are invariant. Fade at grazing incidence where the inverse
// becomes singular and the tangent-plane approximation breaks down.
export const orientLTC=`
 #ifdef C3_CUT
   float cosine=max(0.,dot(V,N));
   float ratio=mix(1.,c3Aspect,smoothstep(.09,.37,cosine));
   vec3 ray=reflect(-V,N);
   float x=dot(V,c3Along),y=dot(V,c3Across);
   mat3 warp=outerProduct(cosine*c3Along+x*N,c3Along+x*ray)*(1./ratio-1.)
             +outerProduct(cosine*c3Across+y*N,c3Across+y*ray)*(ratio-1.);
   c3Anvil=c3Anvil*(mat3(1.)+warp*(1./max(.09,cosine)));
 #endif
`

