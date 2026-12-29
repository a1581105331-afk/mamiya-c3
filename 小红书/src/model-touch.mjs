import {partMap} from './part-map.mjs'

export function modelTouch(renderer,camera,model,hooks){
  const canvas=renderer.domElement,map=partMap(renderer,model,hooks.state)
  const contacts=new Map()
  let start=null,gap=0
  function distance(){
    const [a,b]=contacts.values()
    return b?Math.max(2,Math.hypot(a.x-b.x,a.y-b.y)):0
  }
  function clear(){
    contacts.clear()
    start=null;gap=0
  }
  function down(e){
    const touch=e.pointerType==='touch'||e.pointerType==='pen'
    if(!hooks.live()||!touch&&e.button!==0)return
    const {pointerId:id,clientX:x,clientY:y}=e
    contacts.set(id,{x,y})
    start=null
    if(contacts.size===1){
      const b=canvas.getBoundingClientRect()
      if(b.width&&b.height){
        const point={x:x-b.left,y:y-b.top,w:b.width,h:b.height}
        map.capture(camera,point)
        start={x,y,time:e.timeStamp,canTap:hooks.canTap(),locked:hooks.locked(),touch,point}
      }
    }
    gap=distance()
    try{canvas.setPointerCapture(id)}catch{}
  }
  const within=(e,p)=>Math.hypot(p.x-e.clientX,p.y-e.clientY)<=(p.touch?12:5)
  function move(e){
    const old=contacts.get(e.pointerId)
    if(!old)return
    const x=e.clientX,y=e.clientY
    contacts.set(e.pointerId,{x,y})
    if(contacts.size>1){
      const next=distance()
      hooks.zoom(next/gap)
      gap=next
    }else{
      if(start&&within(e,start))return
      const from=start||old
      start=null
      hooks.orbit(x-from.x,y-from.y)
    }
  }
  function up(e){
    if(!contacts.delete(e.pointerId))return
    const tap=start
    start=null;gap=distance()
    if(!tap?.canTap||e.type!=='pointerup'||!within(e,tap)||
       e.timeStamp-tap.time>500||!hooks.live()||!hooks.canTap())return
    if(tap.locked||hooks.locked())return hooks.busy()
    const action=map.pick(tap.point,tap.touch,hooks.target?.())
    hooks.tap(action)
  }
  if('PointerEvent' in window){
    canvas.onpointerdown=down
    canvas.onpointermove=move
    canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=up
  }else{
    for(const [name,fn] of [['touchstart',down],['touchmove',move],['touchend',up],['touchcancel',clear]]){
      canvas.addEventListener(name,e=>{
        if(e.cancelable)e.preventDefault()
        for(const v of Array.from(e.changedTouches))fn({
          type:name==='touchend'?'pointerup':name,pointerType:'touch',pointerId:v.identifier,
          timeStamp:e.timeStamp,clientX:v.clientX,clientY:v.clientY
        })
      },{passive:false})
    }
  }
  // Prime the small shader during the last frame pass, ahead of input.
  clear.warm=()=>{
    const w=canvas.clientWidth,h=canvas.clientHeight,point={w,h,x:w/2,y:h/2}
    if(w&&h){map.capture(camera,point);map.pick(point,false,null,true)}
  }
  clear.dispose=map.dispose
  return clear
}
