import {surface,dimensions} from './film.mjs'

const halt=stream=>{
  if(stream)for(const track of stream.getTracks())track.stop()
}
const cameraError=e=>({
  NotAllowedError:'denied',SecurityError:'denied',PermissionDeniedError:'denied',
  NotFoundError:'absent',DevicesNotFoundError:'absent',OverconstrainedError:'absent',
  NotReadableError:'busy',TrackStartError:'busy',AbortError:'busy',TimeoutError:'timeout'
})[e?.name]||'unavailable'

// At 30 fps, WebKit can deliver two consecutive callbacks 50 and 16 ms
// apart. Carry over up to one display tick of lateness instead of dropping
// the second image. Keep the slower thermal fallback and exposures separate.
export function nextFrameTime(now,previous,interval){
  if(!interval||interval>33)return now+interval
  return Math.max(previous+interval,now+interval-17)
}

export function camera(video,events){
  let stream,track,facing='environment',ticket=0,firstTimer,live=false
  let rvfc=0,raf=0,step=0,quietTimer,freezeTimer,lastTime=-1,stamp=0,sequence=0
  let usingVideoCallback=false
  video.muted=true
  video.defaultMuted=true
  video.playsInline=true
  video.setAttribute('webkit-playsinline','true')
  const usable=()=>live&&track&&track.readyState==='live'&&!track.muted&&
    !video.paused&&video.readyState>=2&&video.videoWidth>0&&video.videoHeight>0
  function cancel(){
    if(rvfc&&typeof video.cancelVideoFrameCallback==='function')video.cancelVideoFrameCallback(rvfc)
    if(raf)cancelAnimationFrame(raf)
    rvfc=raf=0
    clearTimeout(firstTimer);clearTimeout(quietTimer);clearTimeout(freezeTimer)
  }
  function stop(){
    ++ticket
    cancel()
    live=false
    if(track)track.onended=track.onmute=track.onunmute=null
    video.onerror=null
    video.onloadeddata=video.onplaying=video.onresize=null
    halt(stream)
    stream=track=null
    video.pause()
    video.srcObject=null
  }
  function fail(err,id){
    if(id!==ticket)return
    stop()
    events.fail(err)
  }
  function request(id){
    if(id!==ticket||!stream||document.hidden||rvfc||raf)return
    if(usingVideoCallback){
      try{
        rvfc=video.requestVideoFrameCallback((now,info)=>{
          if(id!==ticket)return
          rvfc=0
          process(id,now,info?.mediaTime)
        })
        return
      }catch{usingVideoCallback=false}
    }
    raf=requestAnimationFrame(now=>{
      if(id!==ticket)return
      raf=0
      process(id,now,video.currentTime)
    })
  }
  function process(id,now,mediaTime){
    if(id!==ticket||!stream||document.hidden)return
    if(!video.paused&&video.readyState>=2&&video.videoWidth&&video.videoHeight&&!track.muted){
      const changed=usingVideoCallback||typeof mediaTime!=='number'||mediaTime!==lastTime
      if(changed||!live){
        // WebKit can return mediaTime=0 on *every* MediaStream frame
        // even as the image and video.currentTime advance. A presented
        // frame callback is itself the notification of a fresh image.
        lastTime=mediaTime;stamp=performance.now();sequence++
        if(!live){
          clearTimeout(firstTimer)
          live=true
          events.ready(facing)
        }
        if(now>=step){
          step=nextFrameTime(now,step,events.interval())
          events.frame(now)
        }
      }
    }
    request(id)
  }
  async function start(want='environment'){
    stop()
    const id=ticket
    events.wait()
    const devices=navigator.mediaDevices
    if(!devices||typeof devices.getUserMedia!=='function')return fail('unavailable',id)
    firstTimer=setTimeout(()=>fail('timeout',id),18000)
    let candidate
    try{
      // Ask for an actual user-visible lens, never audio. Ideals allow
      // devices with a single camera and smaller video modes to negotiate.
      const modes=[
        {facingMode:{ideal:want},width:{ideal:1920},height:{ideal:1440},frameRate:{ideal:30,max:30}},
        {facingMode:want},true
      ]
      for(const mode of modes){
        try{
          candidate=await devices.getUserMedia({audio:false,video:mode})
          break
        }catch(error){
          if(id!==ticket)return
          if(mode===true||!['OverconstrainedError','ConstraintNotSatisfiedError','TypeError','NotFoundError'].includes(error.name))throw error
        }
      }
      // A permission prompt may resolve after cancellation, tab switch or
      // a second lens request. Never attach that orphaned camera.
      if(id!==ticket||document.hidden){halt(candidate);if(id===ticket)fail('paused',id);return}
      stream=candidate
      track=stream.getVideoTracks()[0]
      if(!track||track.readyState!=='live')return fail('absent',id)
      let settings={}
      try{settings=track.getSettings?.()||{}}catch{}
      facing=settings.facingMode||want
      track.onended=()=>fail('paused',id)
      track.onmute=()=>{clearTimeout(quietTimer);quietTimer=setTimeout(()=>fail('paused',id),1900)}
      track.onunmute=()=>{clearTimeout(quietTimer);request(id)}
      video.onerror=()=>fail('unavailable',id)
      usingVideoCallback=typeof video.requestVideoFrameCallback==='function'
      step=0;lastTime=-1;stamp=performance.now()
      video.onplaying=video.onloadeddata=video.onresize=()=>request(id)
      video.srcObject=stream
      await video.play()
      if(id!==ticket)return
      request(id)
      const monitor=()=>{
        if(id!==ticket)return
        if(live&&performance.now()-stamp>3000)return fail('paused',id)
        freezeTimer=setTimeout(monitor,1000)
      }
      monitor()
    }catch(error){
      if(candidate&&candidate!==stream)halt(candidate)
      fail(cameraError(error),id)
    }
  }
  return {start,stop,get facing(){return facing},
    get fresh(){return usable()&&performance.now()-stamp<900},
    get frameId(){return sequence},
    get active(){return live}}
}

// Decode only the file that was selected. Reduce large stills once, revoke
// the URL on every exit, and retain a raster instead of the original file.
export async function decodeStill(file,limit=2688){
  if(!file||file.size===0||file.size>60*1024*1024)throw Error('fileSize')
  if(file.type&&(!file.type.startsWith('image/')||file.type.includes('svg')))throw Error('imageOnly')
  const image=new Image()
  const url=URL.createObjectURL(file)
  try{
    await new Promise((resolve,reject)=>{
      image.onload=resolve
      image.onerror=()=>reject(Error('decode'))
      image.src=url
    })
    const [w,h]=dimensions(image)
    if(Math.min(w,h)<64)throw Error('fileSize')
    const k=Math.min(1,limit/Math.max(w,h),Math.sqrt(4900000/(w*h)))
    const g=surface(1,false)
    g.canvas.width=Math.max(1,Math.round(w*k))
    g.canvas.height=Math.max(1,Math.round(h*k))
    g.imageSmoothingQuality='high'
    g.drawImage(image,0,0,g.canvas.width,g.canvas.height)
    return g.canvas
  }finally{image.removeAttribute('src');URL.revokeObjectURL(url)}
}
