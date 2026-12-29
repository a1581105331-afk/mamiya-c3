// The image plane of the viewing objective is virtual. Unfold the 45°
// mirror and test the finite apertures on each side of the reflection.
import * as T from 'three'
import {screenLighting} from '../render/finder-light.mjs'
import {glassHeight,mirrorBed,parkedStandard} from '../camera/dimensions.mjs'
const fixed=x=>x.toFixed(5)
const {offset,halfLength,halfWidth,rail,lip,clip,clipAt,clipHalf}=mirrorBed
function shown(o){
  for(let p=o;p;p=p.parent)if(!p.visible)return false
  return Boolean(o)
}
export function viewingPlane(renderer,scene){
  const find=name=>scene.getObjectByName(name)
  const mirror=find('45 degree folding mirror')
  const glass=find('Ground glass'),top=find('hood-front')
  const unit=find('Twin lens unit'),seat=unit?.position.clone()
  const v=new T.Vector3(),g=new T.Vector3()
  const image={value:glass?.material.map},room={value:null}
  const irradiance=top&&glass&&scene.environment?.image?screenLighting(renderer,scene,glass):null
  const path={value:new T.Vector4(0,0,0,0)}
  return {
    assign(u){
      u.c3Finder=path
      u.c3Scene=image
      u.c3Room=room
    },
    connect(){
      if(irradiance){
        irradiance.attach(glass,false)
        const loupe=find('Waist-level focusing magnifier')
        if(loupe)irradiance.attach(loupe,true)
      }
    },
    prepare(lens,observer){
      path.value.w=0
      if(!shown(glass))return
      const clear=irradiance?.update()??0
      room.value=clear?irradiance.field.texture:null
      if(irradiance)irradiance.expose(observer,clear,unit?unit.parent.position.z+48:80)
      if(!lens||!shown(mirror)||!unit||seat.distanceToSquared(unit.position)>.00001)return
      v.set(0,-offset,.043).applyMatrix4(mirror.matrixWorld)
      g.setFromMatrixPosition(glass.matrixWorld)
      lens.worldToLocal(v)
      lens.worldToLocal(g)
      if(Math.abs(v.x)+Math.abs(v.y)+Math.abs(g.z-v.z)>.001||g.y<1)return
      path.value.set(g.y,g.z,g.z-g.y,1+clear)
    }
  }
}

export const finderPath=`
#if defined(C3_VIEW_PATH) && defined(C3_LENS_BUFFER)
uniform vec4 c3Finder;
uniform sampler2D c3Scene,c3Room;
float clearFrameC3(vec2 uv,float r){
  vec2 q=abs(uv);
  return r-max(q.x,q.y);
}
float frameCornerC3(vec2 uv,float w,float r){
  vec2 q=abs(uv)-w+r;
  return r-length(max(q,0.))-min(max(q.x,q.y),0.);
}
float c3ToFinder(vec3 p,vec3 d,float footprint,out vec2 image){
  vec2 slope=d.xy/d.z;
  image=p.xy+slope*(c3Finder.z-p.z);
  float t=(c3Finder.x-image.y)/max(.0001,1.+slope.y);
  vec2 glass=image+slope*t;
  // Local Y along the mirror is sqrt(2) times its height in the body.
  vec2 m=vec2(glass.x,1.41421356*glass.y-${fixed(offset)});
  float gap=min(${fixed(halfWidth)}-abs(m.x),${fixed(halfLength)}-abs(m.y));
  if(t<0.||gap< -2.)return 0.;
  // X,Y on a parallel plane one mm above the silvered surface for
  // each of the incident and departing segments, in the mirror frame.
  vec2 stepIn=vec2(1.41421356*slope.x,slope.y-1.)/(1.+slope.y);
  // The two sides of the reflected ray depart the same point along
  // opposite tangents, with positive height on either side.
  vec2 extent=abs(stepIn);
  gap=min(gap,${fixed(rail)}-abs(m.x)-extent.x*${fixed(lip)});
  float pad=${fixed(clip)}-abs(m.x)-extent.x*${fixed(lip+.25)};
  float shortEnd=abs(abs(m.y)-${fixed(clipAt)})-${fixed(clipHalf)}-extent.y*${fixed(lip+.25)};
  gap=min(gap,max(pad,shortEnd));
  // Knife edges inside the upper chamber. Their four entries flare
  // away from the lens. The radial aperture of the cells precedes them.
  for(int j=0;j<4;j++){
    float z=${fixed(48+parkedStandard-10.89-1.52)}-float(j)*2.55;
    float r=19.844+float(j)*.19;
    gap=min(gap,clearFrameC3(image+slope*z,r));
    gap=min(gap,clearFrameC3(image+slope*(z+(j==0?1.54:1.04)),r));
  }
  // A square shim, a bevelled well and the shoulders directly beneath
  // the screen. For extreme rays only stops AFTER the reflection matter.
  gap=min(gap,frameCornerC3(image+slope*min(t,${fixed(glassHeight-68.118)}),26.,1.82));
  gap=min(gap,frameCornerC3(image+slope*min(t,1.565),26.165,1.56));
  float edge=footprint*max(1.,-c3Finder.z/74.);
  return smoothstep(-edge,edge,gap);
}
vec3 c3ScreenLight(vec2 image){
  vec2 uv=clamp(.5-image/54.,0.,1.);
  vec3 diffuse=textureLod(c3Scene,uv,6.).rgb;
  vec3 room=c3Finder.w>1.?textureLod(c3Room,uv,0.).rgb*(c3Finder.w-1.):vec3(0.);
  // A small amount of the focused image scatters backwards. Light
  // entering from above is diffuse after the matt face. Reflectance
  // and scattering are estimates, common to both removable lens sets.
  return vec3(.90,.902,.887)*(.006*diffuse+.53*room);
}
#endif
`
