import * as T from 'three'
import {polished} from '../optics/optical-solid.mjs'
import {fitDepth} from '../render/depth-range.mjs'
import {feed,roll} from '../camera/transport/stock.mjs'
import {exitCone} from '../optics/optical-profile.mjs'
import {farBellows} from '../camera/bellows.mjs'
import {farCasting,castSwitch} from '../materials/cast-surface.mjs'
import {workingEnamel} from '../materials/crinkle.mjs'
import {workingHide,hideLevel} from '../materials/hide-relief.mjs'

// Keep the actual assembly intact for picking and metric inspection.
// Cull only while rendering, and keep the refraction layer accessible
// behind the glass. The open back and exploded poses reveal the interior.
export function visibleSurfaces(stage){
  const find=s=>stage.getObjectByName(s)
  const door=find('Hinged 120 back')?.parent
  const start=door?.position.z,pair=find('Twin lens unit'),home=pair?.position.clone()
  // A hidden ancestor is how the unit and transport inspections isolate
  // an assembly. Never assume a closed cover is still in the picture.
  function shown(o){
    for(let p=o;p;p=p.parent)if(!p.visible)return false
    return Boolean(o)
  }
  const rear=[],through=[],shutters=[],banks=[]
  const kept=new Set(),gate=find('Exposure gate and light well')
  const pressure=find('120 film pressure plate'),web=find('120 backing paper')
  const gateLight={value:1}
  const layers=new Set()
  web?.traverse(o=>{
    if(!o.isMesh||layers.has(o.material)||!['120 backing paper','120 · unexposed film','120 · film joint'].includes(o.name))return
    const mat=o.material,key=mat.customProgramCacheKey(),apply=mat.onBeforeCompile
    layers.add(mat)
    mat.customProgramCacheKey=()=>key+'-light-well'
    mat.onBeforeCompile=function(s,r){
      apply.call(this,s,r)
      s.uniforms.gateLight=gateLight
      s.fragmentShader='uniform float gateLight;\n'+s.fragmentShader.replace('#include <opaque_fragment>',
        'outgoingLight*=gateLight;\n#include <opaque_fragment>')
    }
  })
  for(const root of [gate,pressure,web])root?.traverse(o=>{if(o.isMesh)kept.add(o)})
  const hidden=[],caps=[],panels=[],inside=[],insideHood=[]
  const v=new T.Vector3(),eye=new T.Vector3(),front=new T.Vector3()
  const hood=find('hood-front'),seat=hood?.parent.position.clone()
  for(const o of [find('120 film gate and spool chambers'),find('120 film pressure plate')]){
    o?.traverse(p=>{if(p.isMesh&&p.name!=='14 · Lower sill')inside.push(p)})
  }
  for(const o of [find('Finder loupe'),find('Ground glass'),find('Frosted screen substrate')]){
    o?.traverse(p=>{if(p.isMesh)insideHood.push(p)})
  }
  const backFacing=new Set(['Embossed side leather','Back leather panel','Focusing wheel leather',
    'Outer finder covering','Sports finder covering','Tripod bush surround','Crank hub hide'])
  stage.traverse(o=>{
    if(o.name==='Leaf shutter · five sectors')shutters.push(o)
    if(o.userData.toFilm)banks.push(o)
    if(!o.isMesh)return
    for(let p=o.parent;p&&p!==pair;p=p.parent){
      if(/^(Rear (taking|viewing) cell|Taking · rear cell)$/.test(p.name)){
        if(!o.userData.opticalGlass)rear.push(o)
        break
      }
      if(/^(Diaphragm · five iris blades|Leaf shutter · five sectors|Taking · centre cell)$/.test(p.name)){
        if(!o.userData.opticalGlass)through.push(o)
        break
      }
    }
    const {clearRadius,surfaces,viewingPort,takingPort,entrySide}=o.userData
    if((viewingPort||takingPort)&&entrySide&&surfaces&&surfaces.some(([x,y])=>x!==y)){
      caps.push({o,full:o.geometry,working:polished(clearRadius,...surfaces,entrySide)})
    }
    const coarse=farCasting(o.geometry)||farBellows(o.geometry)
    if(!coarse&&!o.geometry.attributes.color?.normalized)return
    const working=coarse||workingHide(o.geometry)||workingEnamel(o.geometry)
    if(!working)return
    panels.push({o,coarse,full:o.geometry,working,distant:workingHide(o.geometry,true)||working,curved:o.name==='Back leather panel',oneSide:backFacing.has(o.name)})
  })
  function suppress(o){
    if(o.layers.isEnabled(0)){o.layers.disable(0);hidden.push(o)}
  }
  let changed=false
  return {
    sealed:false,
    trim(camera,h,motion){
      stage.updateMatrixWorld()
      fitDepth(camera,stage)
      const shut=shown(door)&&Math.abs(door.rotation.x)<1e-6&&Math.abs(door.position.z-start)<1e-5
      this.sealed=shut&&!stage.userData.opticalBench&&shown(pair)&&pair.position.distanceToSquared(home)<1e-12
      // Once the lens board moves the raised film shield and the
      // concentric light traps can be seen from the front, even with
      // a closed back.
      // Through an open shutter the film (or the leader before frame
      // one) has to be present in the AO/depth pass too. Culling it
      // while drawing its colour misprojects the ruby window from behind.
      const open=shutters.some(o=>shown(o)&&o.userData.openingRadius>0)
      gateLight.value=1
      if(open&&this.sealed&&shown(web)){
        const direction=front.setFromMatrixColumn(pair.matrixWorld,2).normalize()
        eye.setFromMatrixPosition(camera.matrixWorld).sub(v.setFromMatrixPosition(pair.matrixWorld))
        // Viewed through the lens, the film is lit only through the exit
        // pupil. The paper side seen in the back window is unaffected.
        if(eye.dot(direction)>0){
          v.set(0,feed.centre,roll.paper+roll.film-feed.surface).applyMatrix4(web.matrixWorld)
          const distance=-pair.worldToLocal(v).z
          gateLight.value=exitCone(banks.filter(shown).map(o=>o.userData),distance)
        }
      }
      if(this.sealed)for(const o of inside)if(!open||!kept.has(o))suppress(o)
      if(this.sealed&&!open)for(const o of rear)suppress(o)
      if(hood&&hood.parent.position.distanceToSquared(seat)<1e-9&&Math.abs(hood.rotation.x+Math.PI/2)<1e-5)for(const o of insideHood)suppress(o)
      eye.setFromMatrixPosition(camera.matrixWorld)
      const focal=Math.abs(h*camera.projectionMatrix.elements[5]/2)
      // Only the entrance shell is rasterised. The exact spherical
      // intersections, normals and both ray derivatives are solved in
      // the fragment shader. Keep the original meshes at inspection
      // scale and whenever the lens is disassembled.
      if(motion&&!camera.isOrthographicCamera&&!stage.userData.opticalBench)for(const {o,working} of caps){
        v.setFromMatrixPosition(o.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
        if(focal/Math.max(1,-v.z-36)<6.8){changed=true;o.geometry=working}
      }
      for(const panel of panels){
        const {o,oneSide,curved}=panel
        v.setFromMatrixPosition(o.matrixWorld)
        const distance=Math.max(1,-v.applyMatrix4(camera.matrixWorldInverse).z)
        if(oneSide){
          front.setFromMatrixColumn(o.matrixWorld,2).normalize()
          v.setFromMatrixPosition(o.matrixWorld).sub(eye).normalize()
          if(front.dot(v)>.34&&(!curved||front.setFromMatrixColumn(o.matrixWorld,1).dot(v)<-.12)){suppress(o);continue}
        }
        // A given patch of hide must not change its specular shape when
        // an orbit comes to rest. Select by projected size alone.
        if(camera.isOrthographicCamera)continue
        const density=focal/distance
        const level=panel.coarse?(density>=(o.geometry.userData.enamel?castSwitch:6.7)?'full':'working'):o.geometry.attributes.c3Crest?hideLevel(density):
          (!motion||density>=8.55?'full':density<6.25?'distant':'working')
        if(level!=='full'){changed=true;o.geometry=panel[level]}
      }
    },
    throughGlass(){
      // These dark parts remain in the ambient and light occlusion passes.
      // Otherwise the distant film gate would show through the shutter.
      if(!stage.userData.opticalBench)for(const o of through)suppress(o)
    },
    restore(){
      for(const o of hidden)o.layers.enable(0)
      hidden.length=0
      if(changed){
        for(const {o,full} of panels)o.geometry=full
        for(const {o,full} of caps)o.geometry=full
      }
      changed=false
    }
  }
}
