// This entry is requested only from the 3D body or guide. It has no
// reference to the phone's video element or the user's photographs.
import * as T from 'three'
import {buildModelStages,studio,windTime} from '../../src/camera/model.mjs'
import {filmTimes} from '../../src/camera/transport/film.mjs'
import {parkedStandard} from '../../src/camera/dimensions.mjs'
import {contactShadows} from '../../src/render/contact-shadows.mjs'
import {makeAccessories} from '../../src/camera/accessories.mjs'
import {modelTouch} from './model-touch.mjs'
const PI=Math.PI, clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const poses={
 body:[.3686,.0909],hood:[-.37,.65],ground:[PI,1.525],crank:[-1.49,.12],
 rear:[PI,.035],glass:[.24,.09],cock:[.54,.08],release:[-1.12,.095],
 wheel:[1.06,.14],lock:[1.41,.12],side:[1.48,.05],mount:[.48,.14],exposure:[1.19,.16]
}
export async function attach(port,picture,hooks){
  const c=document.createElement('canvas')
  const gl=c.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'})
  if(!gl)throw Error('WebGL2 unavailable')
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,canvas:c,context:gl})
  let shaderFailed=false,contextEpoch=0
  renderer.debug.onShaderError=()=>{shaderFailed=true}
  function checkGPU(){
    if(shaderFailed||gl.isContextLost())throw Error('Graphics pipeline unavailable')
  }
  const scene=new T.Scene()
  const cam=new T.PerspectiveCamera(15,1,20,4000)
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=.97
  studio(renderer,scene)
  const gg=document.createElement('canvas')
  gg.width=gg.height=640
  const ctx=gg.getContext('2d',{alpha:false})
  function ground(){
    if(!picture.naturalWidth)return
    ctx.setTransform(-1,0,0,1,640,0)
    ctx.drawImage(picture,0,0,640,640)
    ctx.fillStyle='#111a2250'
    for(const y of [70,142])ctx.fillRect(0,y,640,1)
  }
  ground()
  let model,renderLit,accessories
  try{
    const assembly=buildModelStages(gg)
    let part=assembly.next(),bodyParts=0,lensParts=0
    while(!part.done){
      if(part.value==='body')await hooks.stage(1,++bodyParts/6)
      else await hooks.stage(2,lensParts++/6)
      part=assembly.next()
    }
    model=part.value
    accessories=makeAccessories(model.body,model.panel,model.cableSocket,model.flashSocket)
    scene.add(model.body)
    await hooks.stage(3)
    model.settle(hooks.state())
    renderLit=contactShadows(renderer,scene,true)
    await renderLit.warm(cam,async(done,total)=>{
      checkGPU()
      await hooks.stage(3,total?done/total:0,total?'materials':'lighting')
    })
    await hooks.stage(4)
    checkGPU()
  }catch(error){
    renderer.dispose()
    throw error
  }
  port.appendChild(c)
  let mode='body',guide=false,state,w=0,h=0,live=true,lost=false,done=false
  let yaw=0,pitch=0,zoom=1,rig,raf=0,last=0,seq=0,needsShadow=true,failTimer
  let previousView='',recoveries=0
  // A render call enqueues GPU work. Poll a fence without blocking the UI
  // and leave the poster in place until there is a presentable frame.
  let visible=false,presenting=0,fence=null,painting=false,dirty=false,reseed=false
  function clearFence(){
    cancelAnimationFrame(presenting);presenting=0
    if(fence&&!gl.isContextLost())gl.deleteSync(fence)
    fence=null
  }
  function present(moving){
    if(visible||presenting||lost||done||gl.isContextLost())return
    if(gl.fenceSync){
      fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
      gl.flush()
    }
    function review(){
      if(lost||done||!live||gl.isContextLost())return clearFence()
      const status=fence?gl.clientWaitSync(fence,0,0):gl.ALREADY_SIGNALED
      if(status===gl.WAIT_FAILED){clearFence();hooks.fail();return}
      if(status===gl.TIMEOUT_EXPIRED){
        presenting=requestAnimationFrame(review);return
      }
      clearFence()
      visible=true;hooks.draw()
      if(moving&&!reduced.matches)request()
    }
    presenting=requestAnimationFrame(review)
  }
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  function request(){
    if(painting){dirty=true;return}
    if(live&&!lost&&!document.hidden&&!done&&!raf&&state)raf=requestAnimationFrame(draw)
  }
  if(!picture.naturalWidth)picture.addEventListener('load',()=>{
    ground();model.gg.needsUpdate=true;request()
  },{once:true})
  function resize(){
    if(lost||done)return
    if(painting){dirty=true;return}
    const a=port.clientWidth,b=port.clientHeight
    if(!a||!b||w===a&&h===b)return
    clearTouch()
    w=a;h=b
    renderer.setDrawingBufferSize(w,h,Math.min(devicePixelRatio||1,1.85,Math.sqrt(900000/(w*h))))
    request()
  }
  function cancel(){clearFence();cancelAnimationFrame(raf);raf=0;last=0;clearTouch()}
  // Only the first frame yields between passes. In normal interaction the
  // prepass and colour pass are submitted together as a single frame.
  async function paint(stamp,moving){
    const titles=['rendering','shadows','glassPass','reflections','composite']
    const epoch=contextEpoch
    painting=true;dirty=false
    try{
      await renderLit.first(cam,stamp,moving,async part=>{
        checkGPU()
        await hooks.stage(4,part/titles.length,titles[part])
        if(done||lost||epoch!==contextEpoch)throw Error('frame interrupted')
      })
      checkGPU()
      if(!dirty&&live&&!done){clearTouch.warm();present(moving)}
    }catch{if(!lost&&!done&&epoch===contextEpoch&&!gl.isContextLost())hooks.fail()}
    finally{
      painting=false
      if(!done&&!lost&&dirty){
        if(reseed){model.settle(state);reseed=false}
        resize();request()
      }
    }
  }
  function draw(now){
    raf=0
    if(!live||lost||document.hidden||done||!state||!w||!h||gl.isContextLost())return
    try{
      const dt=reduced.matches?4:Math.min(.072,Math.max(.008,(now-last)/1000))
      last=now
      const moving=model.update(state,now+(reduced.matches?6000:0),dt)
      const open=clamp(1+(model.body.getObjectByName('hood-front')?.rotation.x??-PI/2)/(PI/2),0,1)
      const ext=model.panel.position.z-parkedStandard
      const changing=accessories.sync({cable:state.cable,flash:state.flash,extension:ext,dt,
        press:-model.release.position.y/5.2,pulse:reduced.matches||state.mx!=='X'?0:model.pulse})
      const busy=moving||changing
      // Match the note-safe still exactly until the first interaction.
      // The drawing buffer stays full sized when easing into the live pose.
      const framing=port.hasAttribute('data-cover')?port.querySelector('#stillFrame')?.clientHeight||h:h
      const frame=(height,width)=>Math.max(height,width*framing/w)
      let x=0,y=8.7+open*31,z=2+ext*.43,span=frame(199+open*73+ext*.35,166+ext*.9)
      if(mode==='glass'){y=9;z=43+ext;span=frame(164,125)}
      if(mode==='ground'){y=88;z=-2;span=frame(116,126)}
      if(mode==='hood'){y=44+open*32;z=0;span=frame(155+open*27,161)}
      if(mode==='crank'){y=5;z=-2;span=frame(195,160)}
      if(mode==='exposure'||mode==='cock'||mode==='release'){y=-2;z=40+ext;span=frame(113,112)}
      if(mode==='mount'){y=10;z=52;span=frame(168,175)}
      if(mode==='mount'&&state.catchOpen){x=-7;y=10;z=55;span=frame(175,190)}
      if(mode==='mount'&&state.detached){x=-4;y=22;z=80;span=frame(173,223)}
      if(mode==='body'&&state.detached){x=8;y=12+open*22;z=46;span=frame(232+open*54,267)}
      if(mode==='lock'){x=32;y=26;z=3;span=frame(112,131)}
      if(mode==='side'||mode==='wheel'){y=-8;span=frame(169,181+ext)}
      if(mode==='body'&&(state.cable||state.flash)){
        x=state.cable===state.flash?0:state.flash?23:-23
        span=frame(222+open*61+ext*.35,(state.cable&&state.flash?273:225)+ext*.9)
      }
      if(state.doorOpen){
        y=-4;z=-38;span=frame(179,164)
        if(state.filmStep===3){x=-16;span=frame(181,202)}
      }
      span/=zoom
      const target=new T.Vector3(x,y,z)
      if(!rig)rig={target:target.clone(),yaw,pitch,span,framing}
      const f=1-Math.exp(-dt*12)
      const diff=()=>Math.atan2(Math.sin(yaw-rig.yaw),Math.cos(yaw-rig.yaw))
      rig.target.lerp(target,f);rig.span+=f*(span-rig.span)
      rig.framing+=f*(framing-rig.framing)
      rig.yaw+=diff()*f;rig.pitch+=(pitch-rig.pitch)*f
      const travelling=Math.abs(framing-rig.framing)>.12||Math.abs(span-rig.span)>.02||Math.abs(diff())+Math.abs(pitch-rig.pitch)>.0008||rig.target.distanceToSquared(target)>.0001
      if(!travelling){rig.target.copy(target);rig.yaw=yaw;rig.pitch=pitch;rig.span=span;rig.framing=framing}
      const a=rig.yaw,b=rig.pitch
      cam.position.set(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)).multiplyScalar(rig.span/(2*Math.tan(cam.fov*PI/360))).add(rig.target)
      cam.aspect=w/h;cam.lookAt(rig.target)
      if(rig.framing<h)cam.setViewOffset(w,rig.framing,0,0,w,h)
      else if(cam.view?.enabled)cam.clearViewOffset()
      else cam.updateProjectionMatrix()
      scene.userData.contactShadow.visible=!state.doorOpen
      // Use the same strip lights on both lenses for the cover and the live pose.
      scene.userData.illuminate(guide?0:2,-.445)
      renderer.shadowMap.needsUpdate=busy||needsShadow
      needsShadow=busy
      const stamp=busy?null:'body-'+seq
      if(!visible&&!presenting){
        paint(stamp,travelling||busy)
        return
      }
      renderLit(cam,stamp,travelling||busy)
      checkGPU()
      if(travelling||busy&&!reduced.matches)request()
    }catch{if(!gl.isContextLost())hooks.fail()}
  }
  const clearTouch=modelTouch(renderer,cam,model,{
    state:hooks.state,
    live:()=>live&&visible&&!lost&&!done,
    canTap:hooks.canTap,tap:hooks.tap,target:hooks.target,locked:hooks.locked,busy:hooks.busy,
    orbit(dx,dy){
      hooks.engage()
      yaw-=dx*.011
      pitch=clamp(pitch+dy*.011,-1.52,1.548)
      request()
    },
    zoom(factor){
      hooks.engage()
      zoom=clamp(zoom*factor,.64,2.8)
      request()
    }
  })
  c.addEventListener('wheel',e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.002),.64,2.8);request()},{passive:false})
  function armRestore(){
    clearTimeout(failTimer)
    if(lost&&live&&!document.hidden)failTimer=setTimeout(hooks.fail,4400)
  }
  c.addEventListener('webglcontextlost',e=>{
    if(done)return
    e.preventDefault();contextEpoch++;lost=true;visible=false;cancel();hooks.suspended()
    if(++recoveries>2)return hooks.fail()
    armRestore()
  })
  c.addEventListener('webglcontextrestored',()=>{
    if(done)return
    clearTimeout(failTimer);lost=false;shaderFailed=false;needsShadow=true;seq++;w=h=0
    if(painting)reseed=true
    else if(state)model.settle(state)
    resize();request()
  })
  return {
    set(s,view,isGuide,reset){
      state=s;mode=view;guide=isGuide
      if(reset){
        clearTouch()
        if(!visible||port.hasAttribute('data-cover'))rig=null
        if(painting)reseed=true
        else model.settle(state)
        seq++;needsShadow=true
      }
      if(view!==previousView||reset){
        ;[yaw,pitch]=poses[view]||poses.body
        zoom=1;previousView=view
      }
      if(view==='mount'&&s.detached)yaw=-.53
      if(view==='hood'&&s.hood)pitch=.47
      resize();request()
    },
    react(action){
      if(!action)return 0
      if(action==='lift')yaw=state.detached?-.55:.39
      if(action==='swap')yaw=.34
      if(reduced.matches){
        // A lesson already sets the next pose from its own step callback.
        // Direct controls have no step change to schedule that redraw.
        if(guide)return 0
        model.settle(state)
        needsShadow=true;seq++;request()
        return 0
      }
      model.react(action,state,true)
      needsShadow=true;seq++;request()
      if(action==='fire'||action==='trip')return Math.max(420,1000/state.speed+45)
      return filmTimes[action]??(action==='advance'?windTime(state):
        ({swap:1440,hood:820,magnifier:440,door:1100,latch:1100,lift:840,
          toggleFlash:1000,toggleCable:980,mx:240,multi:230,redWindow:290})[action]||620)
    },
    suspend(){live=false;cancel();clearTimeout(failTimer)},
    refit(){last=performance.now();request()},
    resume(){live=true;last=0;armRestore();resize();request()},
    resize,
    dispose(){
      done=true;cancel();clearTimeout(failTimer);clearTouch.dispose()
      c.remove()
      scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose?.()})
      renderer.dispose()
    }
  }
}
