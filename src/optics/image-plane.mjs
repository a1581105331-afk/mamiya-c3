import {renderRadiance} from '../render/linear-pass.mjs'
import * as T from 'three'
import {feed,roll} from '../camera/transport/stock.mjs'
import {rearHem} from '../camera/bellows.mjs'
import {parkedStandard} from '../camera/dimensions.mjs'

// One world-space receiving plane, viewed from the lens. Only the light
// sensitive stock, its backing and the actual back lie on this layer.
// Sampling this small target after refraction avoids intersecting a
// second projected silhouette of the barrel or the diaphragm.
const filmLayer=11
const span=roll.frameLength+.54
const emulsion=feed.surface-roll.paper-roll.film
const seat=47.2+parkedStandard-13.76
const z=x=>(x+emulsion).toFixed(4)
export function imagePlane(renderer,scene,make,cavityView){
  const gate=scene.getObjectByName('Exposure gate and light well')
  const carrier=scene.getObjectByName('120 · measuring shaft')
  const plate=scene.getObjectByName('120 film pressure plate')
  const web=scene.getObjectByName('120 backing paper')
  const file=make(0),centre=new T.Vector3(),v=new T.Vector3(),sc=new T.Vector3()
  const eye=new T.OrthographicCamera(-span/2,span/2,span/2,-span/2,.02,9.37)
  eye.layers.set(filmLayer)
  const mouths=[],negative={value:new T.Vector4(0,0,0,0)},meter={value:45}
  const pair=scene.getObjectByName('Twin lens unit'),origin=pair?.position.clone()
  const frame={value:file.texture}
  scene.traverse(o=>{
    if(o.isLight)o.layers.enable(filmLayer)
    if(o.name==='Leaf shutter · five sectors')mouths.push(o)
  })
  for(const root of [web,plate,scene.getObjectByName('Flocked back lining')])
    root?.traverse(o=>{if(o.isMesh&&!o.userData.opticalGlass)o.layers.enable(filmLayer)})
  function shown(o){
    for(let p=o;p;p=p.parent)if(!p.visible)return false
    return Boolean(o)
  }
  return {
    assign(u){
      u.c3Negative=negative
      u.c3Stock=frame
      u.c3MeterY=meter
    },
    prepare(lens,sealed,motion){
      negative.value.w=0
      if(!lens||!shown(gate)||!pair||pair.position.distanceToSquared(origin)>.00001)return
      centre.set(0,0,emulsion).applyMatrix4(gate.matrixWorld)
      v.copy(centre)
      lens.worldToLocal(v)
      if(Math.abs(v.x)>.01||Math.abs(v.y)>.01||v.z>-50)return
      negative.value.set(v.x,v.y,v.z,-1)
      meter.value=carrier?carrier.position.y-feed.centre:45
      if(lens.userData.entrySide!==1||!mouths.some(m=>shown(m)&&m.userData.openingRadius>0))return
      if(!sealed&&!shown(web))return
      const size=motion?164:316
      if(file.width!==size)file.setSize(size,size)
      lens.matrixWorld.decompose(eye.position,eye.quaternion,sc)
      eye.position.copy(centre).add(v.set(0,0,2.73).applyQuaternion(eye.quaternion))
      eye.updateMatrixWorld()
      negative.value.w=1
      const old=scene.background
      try{
        // The ambient-occlusion texture belongs to the observer only.
        // The light at the negative is already limited by the exit pupil.
        cavityView.set(-1,-1,0,0)
        scene.background=null
        renderer.setRenderTarget(file)
        renderRadiance(renderer,scene,eye)
      }finally{scene.background=old}
    }
  }
}

export const filmPath=`
#if defined(C3_LEAF_PATH) && defined(C3_LENS_BUFFER)
uniform sampler2D c3Stock;
uniform vec4 c3Negative;
uniform float c3MeterY;

float c3BoxLimit(vec2 hit,vec2 halfSize){
  vec2 margin=halfSize-abs(hit);
  return min(margin.x,margin.y);
}
// Distance is measured from the emulsion toward the subject. The
// principal aperture, housing, shield, then the fixed and moving
// ends of the pleats clip the same ray, including on extension.
float c3TransportRay(vec3 p,vec3 ray,float width,out vec2 image){
  vec2 slope=ray.xy/ray.z;
  image=p.xy-c3Negative.xy+slope*(c3Negative.z-p.z);
  float aperture=c3BoxLimit(image+slope*${z(.03)},vec2(${(roll.frameLength/2).toFixed(1)}));
  aperture=min(aperture,c3BoxLimit(image+slope*${z(.912)},vec2(28.)));
  // Polished rails lie closer to the emulsion than the front of the
  // rectangular mask. Use the support of each rolled corner projected
  // along this ray. The small chrome wear lip sits above the rail.
  float rx=sqrt(1.+slope.x*slope.x)-1.;
  float ry=sqrt(1.+slope.y*slope.y)-1.;
  aperture=min(aperture,28.020-abs(image.x+${z(-.352)}*slope.x)-.183*rx);
  aperture=min(aperture,28.058-abs(image.x+${z(-.497)}*slope.x)-.068*rx);
  aperture=min(aperture,28.014-abs(image.y+${z(-.035)}*slope.y)-.18*ry);
  float distanceToGuide=c3MeterY-(image.y+${z(10.698)}*slope.y);
  aperture=min(aperture,distanceToGuide*inversesqrt(1.+slope.y*slope.y)-1.361);
  aperture=min(aperture,c3BoxLimit(image+slope*${z(28.28)},vec2(26.36,26.43)));
  aperture=min(aperture,c3BoxLimit(image+slope*${z(seat-1.73)},vec2(19.8,19.79)));
  aperture=min(aperture,c3BoxLimit(image+slope*${z(seat+.34)},vec2(19.96,20.01)));
  aperture=min(aperture,24.56+image.y+min(${z(11.18)}*slope.y,${z(61.58)}*slope.y));
  vec2 pleat=image+slope*${z(47.2+rearHem)};
  aperture=min(aperture,19.53+pleat.y);
  float feather=max(width,1.23*width*(-c3Negative.z)/80.);
  return smoothstep(-feather,feather,aperture);
}
vec4 c3Receive(vec2 negative){
  vec2 uv=.5+negative/${span.toFixed(2)};
  return texture2D(c3Stock,clamp(uv,0.,1.));
}
#endif
`

