// Map the pointer's motion to the projected tangent of the actual control.
// Changing camera side, camera zoom or ring no longer reverses the gesture.
import * as T from 'three'
import {speedPitch,irisPitch,syncAngle,silverDial,irisPosition,irisIndex} from '../camera/lens/barrel-controls.mjs'
const axis=new T.Vector3(0,0,1)
export function barrelDrag(hit,part,mm,pair,camera,{width,height},stop=2){
  if(!hit||!['speed','aperture','cock','mx'].includes(part))return null
  const p=pair.worldToLocal(hit.clone())
  p.y+=16
  // Glass and its retaining collars share the aperture click action.
  // At the centre of the glass there is no useful radius to drag.
  const radius=Math.hypot(p.x,p.y)
  if(radius<2)return null
  const project=t=>{
    const v=p.clone().applyAxisAngle(axis,t)
    v.y-=16
    v.applyMatrix4(pair.matrixWorld).project(camera)
    return new T.Vector2(v.x*width/2,-v.y*height/2)
  }
  const sync=mm===80?syncAngle:silverDial.sync
  const step=part==='speed'?(mm===80?speedPitch:silverDial.speed):
    part==='aperture'?(mm===80?-irisPitch:-silverDial.pitch):part==='mx'?sync.X-sync.M:mm===80?-.895:-silverDial.stroke
  // The cocking lever has a long stroke and a definite end. Use its
  // projected chord. A drum is rolled tangentially underneath the finger.
  const v=part==='cock'?project(step).sub(project(0)):
    project(.0005).sub(project(-.0005)).multiplyScalar(step*1000)
  const span=v.length()
  if(span<.3)return null
  const size=Math.max(span,part==='cock'?24:part==='mx'?13:9)
  v.multiplyScalar(1/(span*size))
  const cursor=Math.abs(v.y)>2*Math.abs(v.x)?'ns-resize':
    Math.abs(v.x)>2*Math.abs(v.y)?'ew-resize':v.x*v.y>0?'nwse-resize':'nesw-resize'
  return {cursor,delta:(dx,dy)=>{
    const interval=dx*v.x+dy*v.y
    return mm===105&&part==='aperture'?irisIndex(irisPosition(stop)+interval*silverDial.pitch)-stop:interval
  }}
}

// Keyboard users can operate the same two collars at the top of the
// close-up. Reuse the physical order, including the end stops.
export function exposureControl(key,name,values,current,adjust){
  const row=document.createElement('div')
  row.className='exposure-dial'
  row.setAttribute('role','group')
  row.setAttribute('aria-label',name)
  const text=document.createElement('output')
  text.textContent=key==='aperture'?'ƒ/'+current:current==='B'?'B':current===1?'1 s':'1/'+current
  const arrow=sign=>{
    const b=document.createElement('button')
    b.dataset.option=key+(sign<0?'Down':'Up')
    b.disabled=values[values.indexOf(current)+sign]==null
    b.title=key==='aperture'?(sign<0?'开大光圈':'收小光圈'):(sign<0?'减慢快门':'加快快门')
    b.setAttribute('aria-label',b.title)
    b.innerHTML='<svg aria-hidden="true"><use href="#i-left"/></svg>'
    b.onclick=()=>{
      const focused=document.activeElement===b
      adjust(key,sign)
      if(focused){
        const next=document.querySelector('[data-option="'+b.dataset.option+'"]')
        const target=next?.disabled?next.parentElement.querySelector('button:enabled'):next
        target?.focus({preventScroll:true})
      }
    }
    return b
  }
  row.append(arrow(-1),text,arrow(1))
  return row
}
