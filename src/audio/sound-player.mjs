import bankURL from '../../assets/audio/camera-foley.mp3'
import {cues} from './cues.mjs'
import {cueFor,pawlIndex} from './mechanical-sound.mjs'

// A single same-origin, gapless sound bank. Use Web Audio for low latency,
// smooth hand-off and the crank. No autoplay and no microphone permission.
export function createMechanism(toggle){
  const AC=window.AudioContext||window.webkitAudioContext
  // Sound is opt-in for this visit only. Old saved settings never start audio.
  let context,buffer,pending,muted=true,serial=0,lastFocus=-Infinity,nextTooth=0
  const voices=new Set()
  function fetchSounds(){
    if(!AC||muted||buffer||pending)return
    pending=fetch(bankURL,{priority:'low'}).then(r=>{
      if(!r.ok)throw Error()
      return r.arrayBuffer()
    }).then(bytes=>{
      const dc=context||new OfflineAudioContext(1,1,44100)
      return dc.decodeAudioData(bytes)
    }).then(data=>{buffer=data}).catch(()=>{}).finally(()=>{pending=null})
  }
  function enable(){
    if(!AC||muted||document.hidden)return
    try{
      if(!context||context.state==='closed')context=new AC({latencyHint:'interactive'})
      if(context.state!=='running')context.resume().catch(()=>{})
      fetchSounds()
    }catch{}
  }
  function stop(){
    serial++
    nextTooth=0
    for(const {gain,source,at} of voices){
      try{
        const t=context.currentTime
        if(at>t){source.stop(t);continue}
        const volume=gain.gain.value
        gain.gain.cancelScheduledValues(t)
        gain.gain.setValueAtTime(volume,t)
        gain.gain.linearRampToValueAtTime(0,t+.008)
        source.stop(t+.009)
      }catch{}
    }
    voices.clear()
  }
  function play(at,offset,length,level,fade=false){
    const gain=context.createGain(),source=context.createBufferSource()
    source.buffer=buffer
    source.connect(gain).connect(context.destination)
    gain.gain.value=level
    if(fade){
      gain.gain.setValueAtTime(0,at)
      gain.gain.linearRampToValueAtTime(level,at+.004)
    }
    const voice={source,gain,at}
    source.onended=()=>{
      voices.delete(voice)
      source.disconnect()
      gain.disconnect()
    }
    source.start(at,offset,length)
    voices.add(voice)
  }
  function emit(name,skip=0,level=1){
    if(!cues[name]||document.hidden||muted||!context)return
    if(!buffer){
      // An action before the first decode may wait briefly. Never replay
      // stale events when a tab returns or a connection is slow.
      const id=++serial,at=performance.now()
      fetchSounds()
      pending?.then(()=>{
        if(buffer&&serial===id&&performance.now()-at<140)emit(name,skip,level)
      })
      return
    }
    stop()
    try{
      const [offset,length]=cues[name]
      play(context.currentTime,offset+skip,length-skip,level,skip>0)
    }catch{stop()}
  }
  function sound(action,s){
    const name=cueFor(action,s)
    if(!name||muted||!context)return
    const now=performance.now()
    if(name==='focus'){
      if(now-lastFocus<238)return
      lastFocus=now
    }
    if(action==='advance'&&s.crankDrag>0){
      // Match the remaining animation time. When the hand reaches the
      // stop, only the appropriate forward or return catch should sound.
      const length={tail:2.45,wind:.75,reverse:.59}[name]||0
      const skip=s.crankDrag*length
      if(skip>=length-.04)return name==='reverse'?emit('reverse',.544):emit('detent')
      return emit(name,skip)
    }
    emit(name)
  }
  sound.drag=(from,to,radians,reverse)=>{
    if(!buffer||!context||muted||document.hidden||to>=.999)return
    const a=pawlIndex(from,radians),b=pawlIndex(to,radians)
    if(b<=a)return
    // Eight isolated strikes per direction. The original pitch and the
    // short ring of each strike survive even a very slow drag. On a late
    // pointer event, play at most three strikes within 19 ms of the hand.
    const [base,span]=cues.gear,step=span/16,now=context.currentTime
    let at=Math.max(nextTooth,now)
    for(let i=Math.max(a,b-3);i<b&&at<=now+.019;i++){
      const slot=(reverse?8:0)+(i*5)%8
      try{play(at,base+slot*step,step,reverse?.88:1)}catch{break}
      at+=.009
      nextTooth=at
    }
  }
  // Let an already struck tooth decay naturally, cancel queued contacts.
  function brake(){
    if(!nextTooth)return
    nextTooth=0
    for(const {source,at} of voices)if(at>context.currentTime){
      try{source.stop()}catch{}
    }
  }
  sound.stop=stop
  if(toggle){
    const paint=()=>toggle.setAttribute('aria-pressed',String(!muted))
    toggle.hidden=!AC
    paint()
    toggle.onclick=()=>{
      muted=!muted
      paint()
      if(muted)stop()
      else{enable();emit('aperture')}
    }
  }
  if(AC){
    for(const type of ['pointerdown','touchend','keydown','click'])
      document.addEventListener(type,enable,{capture:true,passive:true})
    for(const type of ['pointerup','pointercancel'])window.addEventListener(type,brake,true)
    document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
    window.addEventListener('pagehide',stop)
  }
  return sound
}
