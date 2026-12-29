import {cueFor} from '../../src/audio/mechanical-sound.mjs'

// Local media only. Keep one inline player so an iOS WebView can reuse
// the user's gesture and interrupt the preceding action without overlap.
export function createMechanism(button){
  const node=document.createElement('audio')
  node.preload='none'
  node.setAttribute('playsinline','')
  node.setAttribute('webkit-playsinline','')
  let enabled=false
  // A note renderer may serialise the SVG without its external stylesheet.
  // Keep a single mark so the cross and sound waves cannot appear together.
  const mark=button.querySelector('[data-waves]'),muted=mark.getAttribute('d')
  button.setAttribute('aria-pressed','false')
  function stop(){node.pause()}
  function sound(action,state){
    if(!enabled||document.hidden||!action)return
    const cue=cueFor(action,state)
    if(!cue)return
    try{
      stop()
      const src='./audio/'+cue+'.mp3'
      if(node.getAttribute('src')!==src)node.src=src
      else node.currentTime=0
      node.play()?.catch(()=>{})
    }catch{} // Platform silent mode must never interrupt a roll.
  }
  button.onclick=()=>{
    enabled=!enabled
    button.setAttribute('aria-pressed',String(enabled))
    mark.setAttribute('d',enabled?mark.dataset.waves:muted)
    if(enabled)sound('aperture',{})
    else stop()
  }
  addEventListener('pagehide',stop)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
  sound.stop=stop
  return sound
}
