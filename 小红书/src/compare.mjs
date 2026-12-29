import {t} from './words.mjs'

// This is a momentary switch. Losing a finger, window focus or a page
// must always restore the plate, including while zoomed in.
export function compareButton(button,show,frame=null){
  let owner=null
  function switchTo(id){
    if(id===owner)return
    owner=id
    const held=owner!==null
    button.style.width=held?button.offsetWidth+'px':''
    button.setAttribute('aria-pressed',String(held))
    button.textContent=t(held?'original':'compare')
    show(held)
  }
  const release=()=>switchTo(null)
  button.setAttribute('aria-pressed','false')
  button.oncontextmenu=e=>e.preventDefault()
  if('PointerEvent' in window){
    const press=e=>{
      if(e.button!==0||owner!==null||button.hidden)return
      e.preventDefault()
      try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}
      switchTo(e.pointerId)
    }
    button.onpointerdown=press
    // While reviewing, a hold anywhere in the gate must also use the
    // latched input, never the next video frame behind it.
    frame?.addEventListener('pointerdown',press)
    const up=e=>{if(e.pointerId===owner)release()}
    button.onlostpointercapture=up
    frame?.addEventListener('lostpointercapture',up)
    window.addEventListener('pointerup',up,true)
    window.addEventListener('pointercancel',up,true)
  }else{
    button.ontouchstart=e=>{e.preventDefault();switchTo('touch')}
    button.ontouchend=button.ontouchcancel=release
  }
  button.onkeydown=e=>{
    if(e.code==='Space'||e.key==='Enter'){
      e.preventDefault()
      if(!e.repeat&&owner===null)switchTo('key')
    }
  }
  button.onkeyup=()=>{if(owner==='key')release()}
  button.onblur=release
  window.addEventListener('blur',release)
  window.addEventListener('pagehide',release)
  document.addEventListener('visibilitychange',release)
  return release
}
