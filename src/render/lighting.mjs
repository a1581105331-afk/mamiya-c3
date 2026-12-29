import * as T from 'three'
import {fabricCoordinates} from './fold-light.mjs'
import {applyFinish,surfaceMode,surfaceProgram} from '../materials/metal-field.mjs'
import {makeGround} from './ground.mjs'
import {RectAreaLightUniformsLib} from 'three/addons/lights/RectAreaLightUniformsLib.js'

// The bright edge of each scrim fades into black flags. Shaped reflections
// run along the machined bevels with no dependence on the orbit camera.
function softbox(environment,x,y,z,w,h,intensity,color,roll,feather=0.045) {
  const material=new T.ShaderMaterial({
    uniforms:{radiance:{value:new T.Color(color).multiplyScalar(intensity)},feather:{value:feather}},
    vertexShader:`varying vec2 st;
    void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 st;uniform vec3 radiance;uniform float feather;
    void main(){
      float falloff=mix(.015,1.,pow(1.-st.x,2.05));
      float fade=smoothstep(0.,feather,st.x)*smoothstep(0.,feather,1.-st.x);
      float end=smoothstep(0.,.14,st.y)*smoothstep(0.,.09,1.-st.y);
      gl_FragColor=vec4(radiance*fade*end*falloff*(.61+.39*st.y),1.);
    }`,
    blending:T.AdditiveBlending,transparent:true,depthTest:false,depthWrite:false,toneMapped:false
  })
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),material)
  mesh.position.set(x,y,z)
  mesh.lookAt(0,0,0)
  mesh.rotateZ(roll)
  environment.add(mesh)
}

function reflectionField(renderer){
  const env=new T.Scene()
  env.background=new T.Color(0x101116)
  // Cool strip behind the left edge, silver kicker on the right, wide overhead silk.
  const cool=0xd7e5ff,white=0xfafcff,warm=0xffe9d1
  softbox(env,-4,1,-4,3.25,6.5,19,cool,-.46)
  softbox(env,-5,2,-1,1.18,8,36,white,-.15)
  softbox(env,5,1,-3,2.5,8,24,white,.11)
  softbox(env,4,.2,-5,.7,7,32,warm,-.09)
  softbox(env,0,5,-3,5,9,14,white,1.68)
  softbox(env,-1,6,2,6,9,7,white,-1.54)
  // Off-axis strips and a dimmer bounce in front of the lens panel.
  softbox(env,-4.2,2,3,4.5,8,10,white,-.36)
  softbox(env,3.4,1.7,4.5,2.1,8,5.3,warm,.26)
  softbox(env,3,4,3,3.8,6,6,white,-.1)
  softbox(env,-.15,.2,6,4,6,.57,white,-.3)
  softbox(env,-3,-4,2,4,6,1.5,cool,1.45)
  softbox(env,3,-4,-2,3,6,2.8,white,1.87)
  softbox(env,1,0,-5,4.8,7,1.1,white,.15)
  // Two low horizontal strips parallel to the wheel shaft. Their
  // reflection slides down the concave cuts, not across their ends.
  softbox(env,-2.72,2.35,4.58,5.6,.528,25.4,0xffefdd,-.37,.16)
  softbox(env,2.41,-3.27,3.62,5.4,.85,15.7,0xe5ecff,.291,.139)
  const gen=new T.PMREMGenerator(renderer)
  const field=gen.fromScene(env,0,.1,40,{size:256}).texture
  env.children.forEach(m=>{m.geometry.dispose();m.material.dispose()})
  gen.dispose()
  return field
}

export function studio(renderer,scene){
  scene.environment=reflectionField(renderer)
  scene.environmentIntensity=.31
  // GPU render targets lose their contents on suspend. Bake the same
  // studio again without adding duplicate lamps or touching the camera.
  renderer.domElement.addEventListener('webglcontextrestored',()=>{
    scene.environment=reflectionField(renderer)
    scene.userData.shadowKey=null
    renderer.shadowMap.needsUpdate=true
  })
  RectAreaLightUniformsLib.init()
  function strip(x,y,z,w,h,power,tint,tilt){
    const light=new T.RectAreaLight(tint,power,w,h)
    light.position.set(x,y,z)
    light.lookAt(0,10,19)
    light.rotateZ(tilt)
    scene.add(light)
    return light
  }
  // Keep the far strip behind the focus scale. A broad card here returns
  // straight into the cold shoe, clips the dial and floods the black hide.
  const edge=strip(-200,160,-137,70,245,10,0xe2eaff,-.45)
  const soft=strip(-90,181,80,89,96,2.1,0xfff6e8,-.19)
  const rim=strip(102,140,-211,34,231,8.14,0xfff9f5,.19)
  const floorFill=strip(-36,-190,78,187,102,1.27,0xdde9ff,.04)
  const bounce=strip(-124,60,138,88,227,3.45,0xffecde,-.325)
  const returnCard=strip(95,107,169,115,224,2.64,0xeff5ff,.381)
  // A long strip, offset from the filter normal. A broad key centred in
  // the glass would obscure the displaced reflections from the inner cells.
  const sweep=strip(-33,104,244,6.48,95,38,0xfff3e5,-.838)
  const key=new T.DirectionalLight(0xfff6e9,.87)
  key.position.set(-212,153,144)
  scene.add(key)
  if(renderer.shadowMap.enabled){
    key.castShadow=true
    Object.assign(key.shadow.camera,{left:-134,right:134,bottom:-129,top:165,near:152,far:690})
    key.shadow.camera.updateProjectionMatrix()
    key.shadow.mapSize.set(2048,2048)
    key.shadow.radius=5.
    key.shadow.bias=-.00015
    key.shadow.normalBias=.12
  }
  const ground=makeGround(renderer,scene)
  scene.userData.contactShadow=ground.plane
  scene.userData.updateGround=ground.update
  scene.userData.tableReflection=ground.reflect
  const shadow=ground.plane.material
  // One environment bake per scene. Move physical strip lights, avoiding
  // environment and shadow-map allocations on each frame of the sweep.
  const lamps=[edge,soft,rim,floorFill,bounce,returnCard,sweep,key]
  const home=lamps.map(l=>({position:l.position.clone(),orientation:l.quaternion.clone(),color:l.color.clone(),w:l.width,h:l.height}))
  let close=false
  function fitCloseLights(flag){
    if(close===flag)return
    close=flag
    if(flag){
      // In the optical bench the camera can see through both ends of
      // the loose cells. Add a backlight and rake the two blade banks.
      putCard(edge,-21,52,-128,72,169,0xc4dbff,-.51)
      putCard(floorFill,10,-120,167,135,66,0xfffaff,.02)
      putCard(bounce,-115,39,67,63,158,0xf6faff,-.37)
      putCard(returnCard,123,-42,82,26,163,0xffedcf,.41)
      key.position.set(-184,142,212)
    }else lamps.forEach((l,i)=>{
      const s=home[i]
      l.position.copy(s.position);l.quaternion.copy(s.orientation);l.color.copy(s.color)
      if(l.isRectAreaLight){l.width=s.w;l.height=s.h}
    })
  }
  const setups=[
    [10,3.68,8.14,1.27,5.23,4.46,38,.87,.218,1.08,1.13],
    [6.4,3.65,6.5,2.73,2.86,2.38,21.5,1.44,.433,1.025,.68],
    [12.8,1.98,13.3,1.02,1.73,1.48,13.1,.81,.162,1.01,1.1]
  ]
  const closeSetups=[
    [6.77,2.12,6.6,6.3,5.74,4.8,5.25,1.21,.31,1.13,1],
    [5.93,2.58,5.31,5.13,4.74,4.12,4.89,1.43,.416,1.12,1],
    [6.68,1.89,7.34,4.7,4.22,4.27,8.03,1.13,.285,1.09,1]
  ]
  let back
  const backCard=new T.Vector3(-12,49,-154)
  // In the dark set, the large silk lives above the filter's direct
  // reflection. A warm narrow fill separates the glass edges, with a
  // cooler return on the opposite shoulder. Use separate poses for the
  // white sweep and optical bench, including when switching mid-orbit.
  const silk=new T.Vector3(62,163,232)
  const darkKey=[
    [bounce,-159,68,183,54,237,0xffeedb,-.477],
    [returnCard,147,44,184,73,204,0xe5eeff,.148]
  ]
  const putCard=(l,x,y,z,w,h,tint,a)=>{
    l.position.set(x,y,z);l.width=w;l.height=h;l.color.setHex(tint)
    l.lookAt(0,10,19);l.rotateZ(a)
  }
  scene.userData.illuminate=(mode,phase)=>{
    fitCloseLights(!!scene.userData.opticalBench)
    const settings=(close?closeSetups:setups)[mode]
    lamps.forEach((light,i)=>light.intensity=settings[i])
    scene.environmentIntensity=settings[8]
    renderer.toneMappingExposure=settings[9]
    shadow.uniforms.density.value=settings[10]
    const portrait=!close&&mode===0
    const frontCard=portrait?silk:home[1].position
    const roll=portrait?.804:-.19
    soft.width=portrait?184:mode===1?190:mode===2?53:89
    soft.height=portrait?217:mode===1?222:96
    soft.color.copy(home[1].color)
    if(portrait){
      soft.color.setHex(0xfaf6f0)
      for(const options of darkKey)putCard(...options)
    }else if(!close)for(const index of [4,5]){
      const c=home[index],l=lamps[index]
      l.position.copy(c.position);l.quaternion.copy(c.orientation)
      l.color.copy(c.color);l.width=c.w;l.height=c.h
    }
    // Take the small overhead softbox around the body as the back opens.
    // The radiance seen by the rear glass and by the spring comes from
    // this same rectangular source. Do not move it for cutaways.
    back??=scene.getObjectByName('Hinged 120 back')?.parent
    const reach=close||!back?.visible?0:T.MathUtils.smoothstep(back.rotation.x,.084,2.247)
    if(reach>0){
      const lerp=(a,b)=>a+(b-a)*reach
      soft.position.lerpVectors(frontCard,backCard,reach)
      soft.position.setLength(lerp(frontCard.length(),backCard.length()))
      soft.lookAt(0,lerp(10,0),lerp(19,-18))
      soft.rotateZ(lerp(roll,.21))
      soft.width=lerp(soft.width,mode===1?91:52)
      soft.height=lerp(soft.height,mode===1?138:95)
      soft.intensity=lerp(soft.intensity,mode===1?3.58:mode===2?5.61:4.69)
    }else{
      soft.position.copy(frontCard)
      soft.lookAt(0,10,19)
      soft.rotateZ(roll)
    }
    sweep.width=mode===2?(close?53:31):mode===1?10.14:6.48
    sweep.height=mode===2?227:mode===1?121:95
    if(mode===2){
      sweep.position.set(phase*208,79+phase*32,106+103*Math.cos(phase*1.53))
      sweep.lookAt(0,10,19)
      sweep.rotateZ(-.41+.32*phase)
    }else if(close){
      sweep.width=102;sweep.height=215
      sweep.position.set(-61,78,135)
      sweep.lookAt(0,10,19)
      sweep.rotateZ(-.57)
    }else{
      sweep.position.copy(home[6].position)
      sweep.quaternion.copy(home[6].orientation)
    }
  }
}


// One sampling convention for all finishes. Flexible materials use
// coordinates on the developed blank, rigid parts their machining axes.
export function millFinish(material,mode){
  if(!surfaceMode(mode))throw Error('Unknown surface finish '+mode)
  material.userData.finish=mode
  material.customProgramCacheKey=()=> 'surface-'+surfaceProgram(mode)
  material.onBeforeCompile=s=>{
    const stock=mode==='paper'||mode==='emulsion'
    const vars='varying vec3 c3Point;centroid varying vec3 c3Face;\n'
    s.vertexShader=vars+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n'+(stock?'c3Point=vec3(uv,0.);c3Face=vec3(0.,0.,1.);':'c3Point=position;c3Face=normal;'))
    s.fragmentShader=vars+s.fragmentShader
    if(mode==='pleats')fabricCoordinates(s,material.foldSupport)
    applyFinish(s,mode)
  }
  return material
}
